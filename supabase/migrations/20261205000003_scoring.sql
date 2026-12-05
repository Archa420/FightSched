-- Scoring rules. Ten-point must (checked on the table), judges must be assigned, no score past a
-- stoppage, and a decision is always computed from the cards: nobody types totals or the winner.

/** "m:ss" → seconds. */
create function private.clock_seconds(t text) returns int
language sql immutable set search_path = '' as $$
  select split_part(t, ':', 1)::int * 60 + split_part(t, ':', 2)::int
$$;

/** Round length as a clock, e.g. 3 → "3:00", 1.5 → "1:30". */
create function private.round_clock(minutes numeric) returns text
language sql immutable set search_path = '' as $$
  select (floor(minutes * 60) / 60)::int || ':' || lpad(((minutes * 60)::int % 60)::text, 2, '0')
$$;

/* ---------- scorecards ---------- */

create function private.check_scorecard() returns trigger
language plpgsql set search_path = '' as $$
declare
  b public.bouts;
  r public.results;
begin
  select * into b from public.bouts where id = new.bout_id;
  if new.round > b.rounds then
    raise exception 'Šajā cīņā ir tikai % raundi', b.rounds using errcode = '23514';
  end if;
  if not exists (select 1 from public.judge_assignments
                 where bout_id = new.bout_id and official_id = new.official_id) then
    raise exception 'Tiesnesis nav piesaistīts šai cīņai' using errcode = '23514';
  end if;
  select * into r from public.results where bout_id = new.bout_id;
  if found then
    if r.method is distinct from 'DEC' and new.round >= r.round then
      raise exception 'Cīņa beidzās % raundā: šo raundu un vēlākos nevērtē', r.round
        using errcode = '23514';
    end if;
    if r.method = 'DEC' and auth.uid() is not null then
      raise exception 'Lēmums jau apstiprināts: vispirms atceliet rezultātu' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger check_scorecard before insert or update on public.scorecards
  for each row execute function private.check_scorecard();

/* ---------- results ---------- */

create function private.check_result() returns trigger
language plpgsql set search_path = '' as $$
declare b public.bouts;
begin
  select * into b from public.bouts where id = new.bout_id;
  if new.round > b.rounds then
    raise exception 'Šajā cīņā ir tikai % raundi', b.rounds using errcode = '23514';
  end if;
  if private.clock_seconds(new.time) > b.round_minutes * 60 then
    raise exception 'Laiks % ir garāks par raundu (%)', new.time, private.round_clock(b.round_minutes)
      using errcode = '23514';
  end if;
  if new.method = 'DEC' then
    if new.round <> b.rounds then
      raise exception 'Lēmums ir pēc pēdējā raunda' using errcode = '23514';
    end if;
    -- App users get a decision only through finish_by_decision().
    if auth.uid() is not null and current_setting('app.decision', true) is distinct from 'on' then
      raise exception 'Lēmumu aprēķina no tiesnešu kartēm' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger check_result before insert or update on public.results
  for each row execute function private.check_result();

/** A stoppage ends the scoring: cards from that round on are removed. The bout is finished. */
create function private.after_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.bouts set status = 'scheduled'
    where id = old.bout_id and status = 'finished';
    return old;
  end if;
  if new.method is distinct from 'DEC' then
    delete from public.scorecards where bout_id = new.bout_id and round >= new.round;
  end if;
  update public.bouts
     set status = 'finished', current_round = null, round_started_at = null
   where id = new.bout_id and status <> 'finished';
  return new;
end $$;
create trigger after_result after insert or update or delete on public.results
  for each row execute function private.after_result();

/* ---------- decisions ---------- */

/**
 * The decision the cards give: each judge's totals in seat order (red-blue), the card count
 * per corner, and whether every assigned judge has scored every round.
 * All judges for one corner → "Vienbalsīgs lēmums"; any other win → "Dalīts lēmums";
 * even → "Neizšķirts". Same rule as the approved prototype's demo data.
 */
create function public.decision_of(p_bout uuid)
returns table (winner public.winner, detail text, complete boolean, judges int)
language sql stable set search_path = '' as $$
  with b as (select rounds from public.bouts where id = p_bout),
  t as (
    select ja.seat,
           count(s.round)::int as n,
           coalesce(sum(s.red), 0)::int as r,
           coalesce(sum(s.blue), 0)::int as bl
    from public.judge_assignments ja
    left join public.scorecards s on s.bout_id = ja.bout_id and s.official_id = ja.official_id
    where ja.bout_id = p_bout
    group by ja.seat
  ),
  c as (
    select count(*) filter (where r > bl)::int as red_cards,
           count(*) filter (where bl > r)::int as blue_cards,
           count(*)::int as judges,
           coalesce(bool_and(n = (select rounds from b)), false) as complete,
           string_agg(r || '-' || bl, ', ' order by seat) as totals
    from t
  )
  select
    (case when red_cards > blue_cards then 'red'
          when blue_cards > red_cards then 'blue'
          else 'draw' end)::public.winner,
    case when red_cards = blue_cards then 'Neizšķirts'
         when greatest(red_cards, blue_cards) = judges then 'Vienbalsīgs lēmums'
         else 'Dalīts lēmums' end || ' (' || coalesce(totals, '') || ')',
    complete and judges > 0,
    judges
  from c
$$;

/** Finish a bout on the judges' cards. Moderators and the event's editors may call it. */
create function public.finish_by_decision(p_bout uuid) returns public.results
language plpgsql security definer set search_path = '' as $$
declare
  b public.bouts;
  d record;
  res public.results;
begin
  select * into b from public.bouts where id = p_bout for update;
  if not found then
    raise exception 'Cīņa nav atrasta' using errcode = 'P0002';
  end if;
  if auth.uid() is not null and not private.can_moderate_event(b.event_id) then
    raise exception 'Nav tiesību ievadīt šīs cīņas rezultātu' using errcode = '42501';
  end if;
  select * into d from public.decision_of(p_bout);
  if not d.complete then
    raise exception 'Ne visi tiesneši ir novērtējuši visus % raundus', b.rounds using errcode = '23514';
  end if;

  perform set_config('app.decision', 'on', true);
  insert into public.results (bout_id, winner, method, detail, round, time)
  values (p_bout, d.winner, 'DEC', d.detail, b.rounds, private.round_clock(b.round_minutes))
  on conflict (bout_id) do update
    set winner = excluded.winner, method = excluded.method, detail = excluded.detail,
        round = excluded.round, time = excluded.time, decided_by = auth.uid()
  returning * into res;
  perform set_config('app.decision', 'off', true);
  return res;
end $$;

revoke execute on function public.finish_by_decision(uuid) from anon, public;
grant execute on function public.finish_by_decision(uuid) to authenticated;
