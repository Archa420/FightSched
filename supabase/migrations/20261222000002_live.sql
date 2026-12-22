-- Live: the moderator (or the event's federation) runs the bouts and enters the judges' cards.
-- Every step is one RPC and one transaction. The public pages get a signal on a private
-- Realtime channel (listen only), then read the public state; the signal carries no scores.

/* ---------- moderators: invited per event ---------- */

alter table public.invites
  add column event_id uuid references public.events on delete cascade,
  add constraint invites_event_role check (event_id is null or role = 'moderator');
create index invites_event_idx on public.invites (event_id);

/** An invite for an event must belong to that event's organization. */
create function private.check_invite_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.event_id is not null and not exists (
    select 1 from public.events where id = new.event_id and organization_id = new.organization_id
  ) then
    raise exception 'Pasākums nav šīs organizācijas' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger check_invite_event before insert or update on public.invites
  for each row execute function private.check_invite_event();

/** Invites become roles; a moderator invite also puts the person on its event's staff. */
create or replace function private.claim_invites_for(uid uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int := 0; i record;
begin
  for i in
    select inv.id, inv.role, inv.organization_id, inv.event_id
    from public.invites inv join auth.users u on lower(u.email) = lower(inv.email::text)
    where u.id = uid and u.email_confirmed_at is not null
      and inv.used_at is null and inv.expires_at > now()
  loop
    insert into public.memberships (user_id, role, organization_id, status, decided_at)
    values (uid, i.role, i.organization_id, 'approved', now())
    on conflict on constraint memberships_unique
      do update set status = 'approved', decided_at = now(), reason = null;
    if i.event_id is not null then
      insert into public.event_staff (event_id, user_id) values (i.event_id, uid)
      on conflict do nothing;
    end if;
    update public.invites set used_at = now() where id = i.id;
    n := n + 1;
  end loop;
  return n;
end $$;

/**
 * The event's federation invites a moderator by email. Someone who already has a confirmed
 * account gets the role at once; anyone else when they sign up with that email.
 */
create function public.invite_moderator(p_event uuid, p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  e public.events;
  uid uuid;
  mail text := lower(trim(p_email));
begin
  select * into e from public.events where id = p_event;
  if not found then
    raise exception 'Pasākums nav atrasts' using errcode = 'P0002';
  end if;
  if not private.can_edit_event(p_event) then
    raise exception 'Nav tiesību ielūgt moderatorus šim pasākumam' using errcode = '42501';
  end if;
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Ievadiet derīgu e-pastu' using errcode = '22023';
  end if;
  insert into public.invites (email, role, organization_id, event_id)
  values (mail, 'moderator', e.organization_id, p_event);
  select id into uid from auth.users where lower(email) = mail and email_confirmed_at is not null;
  if uid is not null then
    perform private.claim_invites_for(uid);
    return 'added';
  end if;
  return 'invited';
end $$;

/** Takes a moderator off the event's staff. */
create function public.remove_moderator(p_event uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_edit_event(p_event) then
    raise exception 'Nav tiesību mainīt šī pasākuma moderatorus' using errcode = '42501';
  end if;
  delete from public.event_staff where event_id = p_event and user_id = p_user;
  delete from public.invites where event_id = p_event and used_at is null
    and lower(email::text) = (select lower(email) from auth.users where id = p_user);
end $$;

/** The event's moderators and open invites, for its federation. */
create function public.event_moderators(p_event uuid)
returns table (user_id uuid, email text, name text, pending boolean)
language sql stable security definer set search_path = '' as $$
  select s.user_id, u.email::text, p.full_name, false
  from public.event_staff s
  join auth.users u on u.id = s.user_id
  left join public.profiles p on p.id = s.user_id
  where s.event_id = p_event and private.can_edit_event(p_event)
  union all
  select null, i.email::text, null, true
  from public.invites i
  where i.event_id = p_event and i.used_at is null and i.expires_at > now()
    and private.can_edit_event(p_event)
$$;

/* ---------- running a bout ---------- */

/** The bout, locked, after the moderator check. */
create function private.live_bout(p_bout uuid) returns public.bouts
language plpgsql security definer set search_path = '' as $$
declare b public.bouts;
begin
  select * into b from public.bouts where id = p_bout for update;
  if not found then
    raise exception 'Cīņa nav atrasta' using errcode = 'P0002';
  end if;
  if not private.can_moderate_event(b.event_id) then
    raise exception 'Nav tiesību vadīt šī pasākuma cīņas' using errcode = '42501';
  end if;
  return b;
end $$;

create function public.start_bout(p_bout uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b public.bouts := private.live_bout(p_bout);
  st public.event_status;
begin
  select status into st from public.events where id = b.event_id for update;
  if st = 'draft' then
    raise exception 'Vispirms publicējiet pasākumu' using errcode = '23514';
  elsif st in ('finished', 'cancelled') then
    raise exception 'Pasākums ir noslēdzies vai atcelts' using errcode = '23514';
  end if;
  if b.status <> 'scheduled' then
    raise exception 'Šī cīņa jau ir sākta vai beigusies' using errcode = '23514';
  end if;
  if (select count(*) from public.bout_corners
      where bout_id = p_bout and (fighter_id is not null or entrant_name is not null)) < 2 then
    raise exception 'Abiem stūriem jābūt aizpildītiem' using errcode = '23514';
  end if;
  if exists (select 1 from public.bouts where event_id = b.event_id and status = 'live') then
    raise exception 'Pasākumā jau notiek cīņa: vispirms ievadiet tās rezultātu' using errcode = '23505';
  end if;
  update public.bouts
     set status = 'live', current_round = null, round_started_at = null, clock_paused_ms = 0
   where id = p_bout;
  update public.events set status = 'live' where id = b.event_id and status = 'published';
end $$;

create function public.start_round(p_bout uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  b public.bouts := private.live_bout(p_bout);
  nxt int := coalesce(b.current_round, 0) + 1;
begin
  if b.status <> 'live' then
    raise exception 'Cīņa nenotiek' using errcode = '23514';
  end if;
  if b.round_started_at is not null then
    raise exception 'Raunds jau notiek' using errcode = '23514';
  end if;
  if nxt > b.rounds then
    raise exception 'Visi % raundi jau aizvadīti: ievadiet rezultātu', b.rounds using errcode = '23514';
  end if;
  update public.bouts
     set current_round = nxt, round_started_at = now(), clock_paused_ms = 0
   where id = p_bout;
  return nxt;
end $$;

create function public.end_round(p_bout uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare b public.bouts := private.live_bout(p_bout);
begin
  if b.status <> 'live' or b.round_started_at is null then
    raise exception 'Raunds nenotiek' using errcode = '23514';
  end if;
  -- The clock stops at the round's length.
  update public.bouts
     set clock_paused_ms = least(
           b.clock_paused_ms + (extract(epoch from now() - b.round_started_at) * 1000)::int,
           (b.round_minutes * 60000)::int),
         round_started_at = null
   where id = p_bout;
  return b.current_round;
end $$;

/**
 * Every assigned judge's score for one round, at once: [{official_id, red, blue}, …].
 * Sending the same round again replaces it (no duplicates). Rounds still to come are refused,
 * and nothing changes once the bout has a result.
 */
create function public.submit_round_cards(p_bout uuid, p_round int, p_cards jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  b public.bouts := private.live_bout(p_bout);
  given uuid[];
  assigned uuid[];
  n int;
begin
  if exists (select 1 from public.results where bout_id = p_bout) then
    raise exception 'Rezultāts jau ievadīts: vispirms atceliet to' using errcode = '23514';
  end if;
  if b.status <> 'live' then
    raise exception 'Cīņa nenotiek' using errcode = '23514';
  end if;
  if p_round > b.rounds then
    raise exception 'Šajā cīņā ir tikai % raundi', b.rounds using errcode = '23514';
  end if;
  if p_round < 1 or p_round > coalesce(b.current_round, 0)
     or (p_round = b.current_round and b.round_started_at is not null) then
    raise exception '%. raundu vēl nevar vērtēt', p_round using errcode = '23514';
  end if;
  if jsonb_typeof(p_cards) <> 'array' then
    raise exception 'Nav punktu' using errcode = '22023';
  end if;

  select coalesce(array_agg((c ->> 'official_id')::uuid order by (c ->> 'official_id')::uuid::text), '{}')
    into given from jsonb_array_elements(p_cards) c;
  select coalesce(array_agg(official_id order by official_id::text), '{}')
    into assigned from public.judge_assignments where bout_id = p_bout;
  if exists (select 1 from unnest(given) g where g <> all (assigned)) then
    raise exception 'Tiesnesis nav piesaistīts šai cīņai' using errcode = '23514';
  end if;
  if cardinality(assigned) = 0 or given is distinct from assigned then
    raise exception 'Jānorāda visu piesaistīto tiesnešu punkti' using errcode = '23514';
  end if;

  insert into public.scorecards (bout_id, official_id, round, red, blue)
  select p_bout, (c ->> 'official_id')::uuid, p_round, (c ->> 'red')::int, (c ->> 'blue')::int
  from jsonb_array_elements(p_cards) c
  on conflict (bout_id, official_id, round) do update
    set red = excluded.red, blue = excluded.blue, entered_by = auth.uid(), entered_at = now();
  get diagnostics n = row_count;
  return n;
end $$;

/**
 * Ends a bout without the cards: KO/TKO, submission, disqualification, or no contest. A decision
 * on points comes only from finish_by_decision(). Cards from the stoppage round on are removed by
 * the results trigger.
 */
create function public.finish_bout(
  p_bout uuid, p_winner public.winner, p_method public.method, p_round int, p_time text, p_detail text
) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bouts := private.live_bout(p_bout);
begin
  if b.status <> 'live' then
    raise exception 'Cīņa nenotiek' using errcode = '23514';
  end if;
  if exists (select 1 from public.results where bout_id = p_bout) then
    raise exception 'Rezultāts jau ievadīts' using errcode = '23514';
  end if;
  if p_method = 'DEC' then
    raise exception 'Lēmumu pēc punktiem aprēķina no tiesnešu kartītēm' using errcode = '42501';
  end if;
  if p_winner = 'draw' then
    raise exception 'Neizšķirtu nosaka tikai tiesnešu kartītes' using errcode = '23514';
  end if;
  if p_winner = 'nc' and p_method is not null then
    raise exception 'Cīņai bez rezultāta nav metodes' using errcode = '23514';
  end if;
  if p_winner in ('red', 'blue') and p_method is null then
    raise exception 'Norādiet, kā cīņa beidzās' using errcode = '23514';
  end if;
  if p_round is null or p_round < 1 or p_round > greatest(coalesce(b.current_round, 1), 1) then
    raise exception 'Raunds % vēl nav sākts', p_round using errcode = '23514';
  end if;
  if p_time !~ '^\d{1,2}:[0-5]\d$' then
    raise exception 'Laiku ievadiet kā m:ss, piemēram 2:31' using errcode = '22023';
  end if;
  insert into public.results (bout_id, winner, method, detail, round, time)
  values (p_bout, p_winner, p_method, coalesce(trim(p_detail), ''), p_round, p_time);
end $$;

/**
 * Takes back a wrong result: the bout is live again in the round it ended, with the clock paused.
 * Cards the stoppage removed do not come back.
 */
create function public.reopen_bout(p_bout uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b public.bouts := private.live_bout(p_bout);
  r public.results;
begin
  select * into r from public.results where bout_id = p_bout;
  if not found then
    raise exception 'Cīņai nav rezultāta' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.bouts where event_id = b.event_id and status = 'live' and id <> p_bout) then
    raise exception 'Pasākumā notiek cita cīņa: vispirms ievadiet tās rezultātu' using errcode = '23505';
  end if;
  delete from public.results where bout_id = p_bout;
  update public.bouts
     set status = 'live', current_round = r.round, round_started_at = null,
         clock_paused_ms = private.clock_seconds(r.time) * 1000
   where id = p_bout;
  update public.events set status = 'live' where id = b.event_id and status = 'finished';
end $$;

/** Closes the event once no bout is live. */
create function public.finish_event(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_moderate_event(p_event) then
    raise exception 'Nav tiesību vadīt šo pasākumu' using errcode = '42501';
  end if;
  perform 1 from public.events where id = p_event for update;
  if exists (select 1 from public.bouts where event_id = p_event and status = 'live') then
    raise exception 'Vēl notiek cīņa: vispirms ievadiet tās rezultātu' using errcode = '23514';
  end if;
  update public.events set status = 'finished' where id = p_event and status in ('published', 'live');
end $$;

/* ---------- the public live state, for /api/live/[slug] ---------- */

/**
 * What a public page needs to know that something changed: a version, and each bout's state and
 * result. Null for an event that is not public. No birth dates, no staff.
 */
create function public.live_state(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', md5(concat_ws('|',
      e.status, e.updated_at,
      (select string_agg(concat_ws(':', b.id, b.status, b.current_round, b.round_started_at, b.clock_paused_ms,
                                   b.position, b.updated_at), ',' order by b.position)
       from public.bouts b where b.event_id = e.id),
      (select string_agg(concat_ws(':', r.bout_id, r.updated_at), ',' order by r.bout_id)
       from public.results r join public.bouts b on b.id = r.bout_id where b.event_id = e.id),
      (select concat(count(*), ':', max(s.entered_at))
       from public.scorecards s join public.bouts b on b.id = s.bout_id where b.event_id = e.id))),
    'live', e.status = 'live',
    'bouts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', b.position, 'status', b.status, 'round', b.current_round,
        'running', b.round_started_at is not null,
        'result', (select jsonb_build_object('winner', r.winner, 'method', r.method, 'round', r.round, 'time', r.time)
                   from public.results r where r.bout_id = b.id)
      ) order by b.position)
      from public.bouts b where b.event_id = e.id), '[]'::jsonb)
  )
  from public.events e
  where e.slug = p_slug and e.status in ('published', 'live', 'finished')
$$;

/* ---------- Realtime: a signal, never the scores ---------- */

/**
 * Tells the public pages of an event that something changed, on the private topic event:<slug>.
 * A failure here must never stop a score from being saved.
 */
create function private.signal_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  eid uuid;
  s text;
begin
  begin
    if tg_table_name = 'bouts' then
      eid := case when tg_op = 'DELETE' then old.event_id else new.event_id end;
    else
      eid := private.bout_event(case when tg_op = 'DELETE' then old.bout_id else new.bout_id end);
    end if;
    select slug into s from public.events
     where id = eid and status in ('published', 'live', 'finished');
    if s is not null then
      perform realtime.send(jsonb_build_object('at', now()), 'changed', 'event:' || s, true);
    end if;
  exception when others then
    null;
  end;
  return null;
end $$;

create trigger signal_event after insert or update or delete on public.bouts
  for each row execute function private.signal_event();
create trigger signal_event after insert or update or delete on public.results
  for each row execute function private.signal_event();
create trigger signal_event after insert or update or delete on public.scorecards
  for each row execute function private.signal_event();

-- Anyone may listen on event:… topics; nobody may send (there is no insert policy).
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$
      create policy "listen to event topics" on realtime.messages for select to anon, authenticated
        using (realtime.topic() like 'event:%' and extension = 'broadcast')
    $p$;
  end if;
end $$;

/* ---------- grants ---------- */

revoke execute on function
  public.invite_moderator(uuid, text), public.remove_moderator(uuid, uuid), public.event_moderators(uuid),
  public.start_bout(uuid), public.start_round(uuid), public.end_round(uuid),
  public.submit_round_cards(uuid, int, jsonb),
  public.finish_bout(uuid, public.winner, public.method, int, text, text),
  public.reopen_bout(uuid), public.finish_event(uuid)
  from anon, public;
grant execute on function
  public.invite_moderator(uuid, text), public.remove_moderator(uuid, uuid), public.event_moderators(uuid),
  public.start_bout(uuid), public.start_round(uuid), public.end_round(uuid),
  public.submit_round_cards(uuid, int, jsonb),
  public.finish_bout(uuid, public.winner, public.method, int, text, text),
  public.reopen_bout(uuid), public.finish_event(uuid)
  to authenticated;
revoke execute on function public.live_state(text) from public;
grant execute on function public.live_state(text) to anon, authenticated;
