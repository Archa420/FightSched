-- Panel support and the public list of participants.
--
-- * Slugs for the events and federations the panel creates.
-- * fighter_birth_dates(): birth dates for the people allowed to see them, so the panel computes
--   age in one place (ageOn in lib/domain/lv.ts) and never stores it.
-- * Accepting a registration also approves the fighter's new club: the public pages only show
--   fighters of approved clubs.
-- * public_snapshot() lists each event's accepted participants (registrations without a bout),
--   and only when there are some, so the demo snapshot is unchanged.

/* ---------- slugs ---------- */

create function private.named_slug_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(new.slug, '') = '' then
    new.slug := private.unique_slug(tg_relid::regclass, new.name, tg_argv[0]);
  end if;
  return new;
end $$;
create trigger slug_defaults before insert on public.events
  for each row execute function private.named_slug_defaults('pasakums');
create trigger slug_defaults before insert on public.organizations
  for each row execute function private.named_slug_defaults('organizacija');

/* ---------- birth dates for the panel ---------- */

/** Birth dates of the given fighters that the caller may see; others are left out. */
create function public.fighter_birth_dates(ids uuid[])
returns table (id uuid, birth_date date)
language sql stable security definer set search_path = '' as $$
  select f.id, f.birth_date from public.fighters f
  where f.id = any (ids) and private.can_view_fighter(f.id)
$$;
revoke execute on function public.fighter_birth_dates(uuid[]) from anon, public;
grant execute on function public.fighter_birth_dates(uuid[]) to authenticated;

/* ---------- accepting also approves the club ---------- */

create or replace function public.decide_registration(p_id uuid, p_accept boolean, p_reason text default null)
returns public.registrations
language plpgsql security definer set search_path = '' as $$
declare r public.registrations;
begin
  select * into r from public.registrations where id = p_id for update;
  if r.id is null or not private.can_edit_event(r.event_id) then
    raise exception 'Pieteikums nav atrasts' using errcode = 'P0002';
  end if;
  if r.status <> 'pending' then
    raise exception 'Pieteikums jau ir izlemts' using errcode = '22023';
  end if;
  if not p_accept and coalesce(trim(p_reason), '') = '' then
    raise exception 'Norādiet noraidījuma iemeslu' using errcode = '22023';
  end if;

  update public.registrations
     set status = case when p_accept then 'accepted' else 'declined' end::public.reg_status,
         reason = nullif(trim(p_reason), '')
   where id = p_id
  returning * into r;

  if p_accept then
    -- The public pages show fighters of approved clubs only. Set as the definer: the event's
    -- federation vouches for the fighter, whichever federation the club belongs to.
    perform set_config('app.vouch_club', 'on', true);
    update public.clubs c set status = 'approved'
      from public.fighters f
     where f.id = r.fighter_id and c.id = f.club_id and c.status = 'pending';
    perform set_config('app.vouch_club', 'off', true);
    update public.fighters set status = 'approved' where id = r.fighter_id and status = 'pending';
    if r.bout_id is not null then
      update public.bout_corners
         set fighter_id = r.fighter_id, slot_label = null
       where bout_id = r.bout_id and corner = r.corner
         and fighter_id is null and entrant_name is null and source_bout_id is null;
      if not found then
        if exists (select 1 from public.bout_corners where bout_id = r.bout_id and corner = r.corner) then
          raise exception 'Šis cīņas stūris jau ir aizņemts' using errcode = '23505';
        end if;
        insert into public.bout_corners (bout_id, corner, fighter_id) values (r.bout_id, r.corner, r.fighter_id);
      end if;
    end if;
  end if;
  return r;
end $$;

/**
 * guard_status, plus: decide_registration may approve a club while accepting its fighter.
 * The flag is set inside that security definer function only; a client cannot set it through
 * the API, and it is transaction-local.
 */
create or replace function private.guard_status() returns trigger
language plpgsql set search_path = '' as $$
declare
  keep text[] := array['status', 'decided_by', 'decided_at', 'reason', 'updated_at'];
begin
  if auth.uid() is null or private.is_admin() then return new; end if;
  if tg_table_name = 'clubs' and tg_op = 'UPDATE' and current_setting('app.vouch_club', true) = 'on'
     and (to_jsonb(new) - keep) is not distinct from (to_jsonb(old) - keep) then
    return new;
  end if;
  -- An invite, accepted by its confirmed email, gives an approved role.
  -- Nested: PL/pgSQL would read new.user_id even on clubs, which have none.
  if tg_table_name = 'memberships' then
    if new.status = 'approved' and private.has_open_invite(new.user_id, new.role, new.organization_id) then
      return new;
    end if;
  end if;
  if tg_op = 'INSERT' then
    -- Organizers may add approved clubs to their own organization.
    if tg_table_name = 'clubs' then
      if new.organization_id = any (private.org_ids('organizer')) then return new; end if;
    end if;
    new.status := 'pending';
    return new;
  end if;
  if tg_table_name = 'memberships' then
    if old.role = 'coach' and old.organization_id = any (private.org_ids('organizer')) then
      if (to_jsonb(new) - keep) is distinct from (to_jsonb(old) - keep) then
        raise exception 'Federācija var mainīt tikai trenera statusu' using errcode = '42501';
      end if;
      return new;
    end if;
  end if;
  if tg_table_name = 'clubs' then
    if old.organization_id = any (private.org_ids('organizer'))
       and new.organization_id is not distinct from old.organization_id then
      return new;
    end if;
  end if;
  if new.status is distinct from old.status then
    raise exception 'Statusu var mainīt tikai administrators' using errcode = '42501';
  end if;
  return new;
end $$;

/* ---------- public participants ---------- */

/**
 * Accepted participants of a public event (registrations for the event, not for a bout: those
 * show in the bout). Name, club and weight class only: no age, no birth date. Null when none.
 */
create function private.event_participants(eid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_agg(jsonb_build_object(
    'name', f.full_name,
    'slug', case when f.status = 'approved' then f.slug end,
    'country', f.country,
    'club', c.name,
    'weight', wc.name
  ) order by wc.sort, wc.name, f.full_name)
  from public.registrations r
  join public.fighters f on f.id = r.fighter_id
  left join public.clubs c on c.id = f.club_id
  left join public.weight_classes wc on wc.id = r.weight_class_id
  where r.event_id = eid and r.status = 'accepted' and r.bout_id is null
    and private.event_is_public(eid)
$$;

create or replace function public.public_snapshot() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'fighters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', f.slug, 'name', f.full_name, 'nickname', f.nickname, 'age', f.age,
        'sport', f.sport, 'weight', f.weight, 'clubSlug', f.club_slug, 'clubName', f.club_name,
        'country', f.country, 'height', f.height_cm, 'reach', f.reach_cm, 'stance', f.stance,
        'coach', f.coach_name, 'photo', f.photo_path,
        'prior', jsonb_build_array(f.prior_w, f.prior_l, f.prior_d),
        'priorMethods', jsonb_build_array(f.prior_ko, f.prior_sub, f.prior_dec)
      ) order by x.created_at, x.id)
      from public.v_fighters_public f join public.fighters x on x.id = f.id
    ), '[]'),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', e.slug, 'name', e.name, 'sport', e.sport, 'type', e.type, 'status', e.status,
        'date', to_char(e.starts_at at time zone 'Europe/Riga', 'YYYY-MM-DD'),
        'time', to_char(e.starts_at at time zone 'Europe/Riga', 'HH24:MI'),
        'venue', v.name, 'city', v.city, 'org', o.name,
        'tickets', e.tickets_text, 'image', e.image_path,
        'divisions', (
          select jsonb_agg(jsonb_build_object(
            'code', d.code, 'age', ag.code, 'ageName', ag.name, 'gender', d.gender, 'weight', d.weight_label
          ) order by ed.sort)
          from public.event_divisions ed
          join public.divisions d on d.id = ed.division_id
          join public.age_groups ag on ag.id = d.age_group_id
          where ed.event_id = e.id
        ),
        'bouts', coalesce((
          select jsonb_agg(jsonb_build_object(
            'position', b.position, 'division', d.code, 'stage', b.stage, 'weight', b.weight_label,
            'rounds', b.rounds, 'minutes', b.round_minutes, 'title', b.title, 'note', b.note,
            'schedule', b.schedule_label, 'status', b.status, 'round', b.current_round,
            'clockMs', b.clock_paused_ms, 'roundStartedAt', b.round_started_at,
            'red', (select to_jsonb(c) - 'bout_id' - 'corner' from public.v_bout_corners c
                    where c.bout_id = b.id and c.corner = 'red'),
            'blue', (select to_jsonb(c) - 'bout_id' - 'corner' from public.v_bout_corners c
                     where c.bout_id = b.id and c.corner = 'blue'),
            'judges', coalesce((
              select jsonb_agg(jsonb_build_object(
                'name', o2.full_name,
                'rounds', coalesce((
                  select jsonb_agg(jsonb_build_array(s.red, s.blue) order by s.round)
                  from public.scorecards s
                  where s.bout_id = b.id and s.official_id = ja.official_id
                ), '[]')
              ) order by ja.seat)
              from public.judge_assignments ja join public.officials o2 on o2.id = ja.official_id
              where ja.bout_id = b.id
            ), '[]'),
            'result', (
              select jsonb_build_object('winner', r.winner, 'method', r.method, 'detail', r.detail,
                                        'round', r.round, 'time', r.time)
              from public.results r where r.bout_id = b.id
            )
          ) order by b.position)
          from public.bouts b left join public.divisions d on d.id = b.division_id
          where b.event_id = e.id and b.status <> 'cancelled'
        ), '[]')
      ) || coalesce(
        -- Only when there are any, so events without registrations look exactly as before.
        (select jsonb_build_object('participants', p) from private.event_participants(e.id) p where p is not null),
        '{}'::jsonb
      ) order by e.created_at, e.id)
      from public.events e
      left join public.venues v on v.id = e.venue_id
      join public.organizations o on o.id = e.organization_id
      where e.status in ('published', 'live', 'finished')
    ), '[]')
  )
$$;

grant execute on function public.public_snapshot() to anon, authenticated;
