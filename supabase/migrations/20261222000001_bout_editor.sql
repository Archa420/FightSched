-- The organizer's card builder for fight nights: a bout, its corners and its judges are saved
-- together, bouts are reordered in one transaction, and a bout that is live or over can't be
-- changed or deleted. Row level security on the tables still applies to direct API calls; these
-- functions check the same rule (can_edit_event) and answer in Latvian.

alter table public.bouts
  add column weight_class_id uuid references public.weight_classes on delete set null;
create index bouts_weight_class_idx on public.bouts (weight_class_id);

/* ---------- warnings for a corner (never blocking) ---------- */

create function private.corner_issues(p_event uuid, p_bout uuid, p_fighter uuid, p_weight_class uuid)
returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare
  msgs text[] := '{}';
  f public.fighters;
  e public.events;
  wc_name text; wc_limit numeric; wc_gender public.gender;
  ag_name text; ag_min int; ag_max int;
  sa int;
  other int;
begin
  if p_fighter is null then return msgs; end if;
  select * into f from public.fighters where id = p_fighter;
  select * into e from public.events where id = p_event;
  if f.id is null or e.id is null then return msgs; end if;

  if f.sport <> e.sport then
    msgs := msgs || 'Cīkstoņa sporta veids neatbilst pasākumam'::text;
  end if;
  select b.position + 1 into other from public.bouts b
    join public.bout_corners c on c.bout_id = b.id
   where b.event_id = p_event and c.fighter_id = p_fighter
     and b.id is distinct from p_bout and b.status <> 'cancelled'
   order by b.position limit 1;
  if other is not null then
    msgs := msgs || format('Cīkstonis jau ir %s. cīņā šajā pasākumā', other);
  end if;

  if p_weight_class is not null then
    select name, limit_kg, gender into wc_name, wc_limit, wc_gender
    from public.weight_classes where id = p_weight_class;
    if wc_gender is not null and wc_gender <> f.gender then
      msgs := msgs || format('Kategorija „%s” paredzēta citam dzimumam', wc_name);
    end if;
    if f.weight_kg is null then
      msgs := msgs || 'Nav norādīts cīkstoņa svars'::text;
    elsif wc_limit is not null and f.weight_kg > wc_limit then
      msgs := msgs || format('Svars %s kg pārsniedz limitu %s kg', private.fmt_kg(f.weight_kg), private.fmt_kg(wc_limit));
    end if;
  end if;

  select name, min_age, max_age into ag_name, ag_min, ag_max
  from public.age_groups where id = e.age_group_id;
  if ag_name is not null and f.birth_date is not null then
    sa := private.sport_age(f.birth_date, private.riga_date(e.starts_at));
    if (ag_min is not null and sa < ag_min) or (ag_max is not null and sa > ag_max) then
      msgs := msgs || format('Sporta vecums %s neatbilst grupai „%s”', sa, ag_name);
    end if;
  end if;
  return msgs;
end $$;

/** Warnings for putting a fighter in a corner: shown before saving, never blocking. */
create function public.bout_corner_check(
  p_event uuid, p_bout uuid, p_fighter uuid, p_weight_class uuid
) returns text[]
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_edit_event(p_event) then
    raise exception 'Nav tiesību labot šo pasākumu' using errcode = '42501';
  end if;
  return private.corner_issues(p_event, p_bout, p_fighter, p_weight_class);
end $$;

/* ---------- save one bout: fields, corners, judges ---------- */

/** One corner from the form: a fighter, a guest (name + country) or an open place. */
create function private.save_corner(p_bout uuid, p_event uuid, p_corner public.corner, c jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  fid uuid := nullif(c ->> 'fighter_id', '')::uuid;
  guest text := nullif(trim(c ->> 'entrant_name'), '');
  country text := upper(nullif(trim(c ->> 'entrant_country'), ''));
  old_fid uuid;
begin
  select fighter_id into old_fid from public.bout_corners where bout_id = p_bout and corner = p_corner;

  if fid is not null and not exists (select 1 from public.fighters where id = fid and status = 'approved') then
    raise exception 'Stūrī var likt tikai apstiprinātu cīkstoni' using errcode = '23514';
  end if;

  -- A registration for this corner no longer matches: it stays an event participant, without a bout.
  if old_fid is distinct from fid then
    update public.registrations
       set bout_id = null, corner = null
     where bout_id = p_bout and corner = p_corner and status = 'accepted';
  end if;

  delete from public.bout_corners where bout_id = p_bout and corner = p_corner;
  if fid is not null then
    insert into public.bout_corners (bout_id, corner, fighter_id) values (p_bout, p_corner, fid);
    -- An accepted participant of this event who has no bout yet now has this one.
    update public.registrations
       set bout_id = p_bout, corner = p_corner
     where id = (select id from public.registrations
                  where event_id = p_event and fighter_id = fid and status = 'accepted' and bout_id is null
                  limit 1)
       and not exists (select 1 from public.registrations
                        where bout_id = p_bout and corner = p_corner and status = 'accepted');
  elsif guest is not null then
    insert into public.bout_corners (bout_id, corner, entrant_name, entrant_country)
    values (p_bout, p_corner, guest, coalesce(country, 'LV'));
  end if;
end $$;

/**
 * Saves a bout of a fight night with its corners and judges, all or nothing. p_data:
 * { weight_class_id, weight_label, rounds, round_minutes, title, is_main_event, note,
 *   red: {fighter_id | entrant_name, entrant_country}, blue: {…}, judges: [official_id, …] }
 * Returns the bout id.
 */
create function public.save_bout(p_event uuid, p_bout uuid, p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  e public.events;
  b public.bouts;
  bid uuid := p_bout;
  wc uuid := nullif(p_data ->> 'weight_class_id', '')::uuid;
  wc_name text;
  label text := nullif(trim(p_data ->> 'weight_label'), '');
  red uuid := nullif(p_data #>> '{red,fighter_id}', '')::uuid;
  blue uuid := nullif(p_data #>> '{blue,fighter_id}', '')::uuid;
  judges uuid[];
begin
  select * into e from public.events where id = p_event for update;
  if not found then
    raise exception 'Pasākums nav atrasts' using errcode = 'P0002';
  end if;
  if not private.can_edit_event(p_event) then
    raise exception 'Nav tiesību labot šī pasākuma cīņas' using errcode = '42501';
  end if;
  if e.type <> 'fight_night' then
    raise exception 'Turnīra cīņas veido turnīra tabula' using errcode = '23514';
  end if;
  if red is not null and red = blue then
    raise exception 'Viens cīkstonis nevar būt abos stūros' using errcode = '23514';
  end if;

  if wc is not null then
    select name into wc_name from public.weight_classes where id = wc and sport = e.sport;
    if wc_name is null then
      raise exception 'Svara kategorija neatbilst pasākuma sporta veidam' using errcode = '23514';
    end if;
  end if;

  if bid is not null then
    select * into b from public.bouts where id = bid and event_id = p_event for update;
    if not found then
      raise exception 'Cīņa nav atrasta' using errcode = 'P0002';
    end if;
    if b.status in ('live', 'finished') then
      raise exception 'Cīņu, kas notiek vai ir beigusies, mainīt nevar' using errcode = '23514';
    end if;
    update public.bouts set
      weight_class_id = wc,
      weight_label = coalesce(label, wc_name, ''),
      rounds = (p_data ->> 'rounds')::int,
      round_minutes = (p_data ->> 'round_minutes')::numeric,
      title = nullif(trim(p_data ->> 'title'), ''),
      is_main_event = coalesce((p_data ->> 'is_main_event')::boolean, false),
      note = nullif(trim(p_data ->> 'note'), '')
    where id = bid;
  else
    insert into public.bouts (event_id, position, weight_class_id, weight_label, rounds, round_minutes,
                              title, is_main_event, note)
    values (p_event,
            coalesce((select max(position) + 1 from public.bouts where event_id = p_event), 0),
            wc, coalesce(label, wc_name, ''),
            (p_data ->> 'rounds')::int, (p_data ->> 'round_minutes')::numeric,
            nullif(trim(p_data ->> 'title'), ''),
            coalesce((p_data ->> 'is_main_event')::boolean, false),
            nullif(trim(p_data ->> 'note'), ''))
    returning id into bid;
  end if;

  perform private.save_corner(bid, p_event, 'red', coalesce(p_data -> 'red', '{}'::jsonb));
  perform private.save_corner(bid, p_event, 'blue', coalesce(p_data -> 'blue', '{}'::jsonb));

  -- Judges, by seat. Locked once a card is in.
  select coalesce(array_agg(x::uuid order by o), '{}') into judges
  from jsonb_array_elements_text(coalesce(p_data -> 'judges', '[]'::jsonb)) with ordinality as j(x, o)
  where nullif(x, '') is not null;
  if cardinality(judges) > 3 then
    raise exception 'Cīņā var būt ne vairāk kā 3 tiesneši' using errcode = '23514';
  end if;
  if (select count(distinct j) from unnest(judges) j) <> cardinality(judges) then
    raise exception 'Viens tiesnesis nevar sēdēt divās vietās' using errcode = '23514';
  end if;
  if exists (select 1 from public.scorecards where bout_id = bid) then
    if judges is distinct from (select coalesce(array_agg(official_id order by seat), '{}')
                                from public.judge_assignments where bout_id = bid) then
      raise exception 'Tiesnešus nevar mainīt: viņu kartītes jau ir ievadītas' using errcode = '23514';
    end if;
  else
    delete from public.judge_assignments where bout_id = bid;
    insert into public.judge_assignments (bout_id, seat, official_id)
    select bid, o::int, j from unnest(judges) with ordinality as u(j, o);
  end if;
  return bid;
end $$;

/** The same judges for every bout that has no cards yet, copied from one bout. */
create function public.copy_judges(p_event uuid, p_bout uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not private.can_edit_event(p_event) then
    raise exception 'Nav tiesību labot šī pasākuma cīņas' using errcode = '42501';
  end if;
  if not exists (select 1 from public.judge_assignments ja join public.bouts b on b.id = ja.bout_id
                 where ja.bout_id = p_bout and b.event_id = p_event) then
    raise exception 'Šai cīņai vēl nav tiesnešu' using errcode = '23514';
  end if;
  delete from public.judge_assignments ja using public.bouts b
   where b.id = ja.bout_id and b.event_id = p_event and b.id <> p_bout and b.status = 'scheduled'
     and not exists (select 1 from public.scorecards s where s.bout_id = b.id);
  insert into public.judge_assignments (bout_id, seat, official_id)
  select b.id, ja.seat, ja.official_id
  from public.bouts b cross join public.judge_assignments ja
  where b.event_id = p_event and b.id <> p_bout and b.status = 'scheduled' and ja.bout_id = p_bout
    and not exists (select 1 from public.scorecards s where s.bout_id = b.id)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

/** New order of an event's bouts: p_ids holds every bout of the event, first bout first. */
create function public.reorder_bouts(p_event uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_edit_event(p_event) then
    raise exception 'Nav tiesību labot šī pasākuma cīņas' using errcode = '42501';
  end if;
  perform 1 from public.events where id = p_event for update;
  if (select count(*) from public.bouts where event_id = p_event) <> cardinality(p_ids)
     or exists (select 1 from unnest(p_ids) i
                where not exists (select 1 from public.bouts where id = i and event_id = p_event))
     or (select count(distinct i) from unnest(p_ids) i) <> cardinality(p_ids) then
    raise exception 'Saraksts ir novecojis: pārlādējiet lapu' using errcode = '23514';
  end if;
  set constraints public.bouts_position_unique deferred;
  update public.bouts b set position = u.o - 1
  from unnest(p_ids) with ordinality as u(id, o)
  where b.id = u.id and b.position <> u.o - 1;
  set constraints public.bouts_position_unique immediate;
end $$;

/** Deletes a bout that has not started; its registrations stay as event participants. */
create function public.delete_bout(p_bout uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bouts;
begin
  select * into b from public.bouts where id = p_bout for update;
  if not found then
    raise exception 'Cīņa nav atrasta' using errcode = 'P0002';
  end if;
  if not private.can_edit_event(b.event_id) then
    raise exception 'Nav tiesību labot šī pasākuma cīņas' using errcode = '42501';
  end if;
  if b.status in ('live', 'finished') then
    raise exception 'Cīņu, kas notiek vai ir beigusies, dzēst nevar' using errcode = '23514';
  end if;
  update public.registrations set bout_id = null, corner = null where bout_id = p_bout;
  delete from public.bouts where id = p_bout;
  set constraints public.bouts_position_unique deferred;
  update public.bouts set position = position - 1 where event_id = b.event_id and position > b.position;
  set constraints public.bouts_position_unique immediate;
end $$;

revoke execute on function public.bout_corner_check(uuid, uuid, uuid, uuid), public.save_bout(uuid, uuid, jsonb),
  public.copy_judges(uuid, uuid), public.reorder_bouts(uuid, uuid[]), public.delete_bout(uuid)
  from anon, public;
grant execute on function public.bout_corner_check(uuid, uuid, uuid, uuid), public.save_bout(uuid, uuid, jsonb),
  public.copy_judges(uuid, uuid), public.reorder_bouts(uuid, uuid[]), public.delete_bout(uuid)
  to authenticated;
