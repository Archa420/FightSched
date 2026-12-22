-- Coaches, federations and registrations.
--
-- * A coach signs up, names their federation, and that federation's admin (an organizer of an
--   organization of kind 'federation') approves the account.
-- * A coach owns the fighters they add (fighters.coach_user_id) and sees only those.
-- * A coach registers a fighter for an event, optionally for one corner of one bout. The event's
--   federation accepts or declines; an accepted fighter becomes public and fills the corner.
-- * Federation admins are never self-registered: the admin invites them by email.
-- * Age is never stored. Shown age and the age-group check (by birth year) live in one place each.

create type public.fighter_level as enum ('amateur', 'pro');

/* ---------- age: the only place it is computed ---------- */

/** The calendar date in Riga for a moment in time. */
create function private.riga_date(t timestamptz) returns date
language sql stable parallel safe set search_path = '' as $$
  select (t at time zone 'Europe/Riga')::date
$$;

/** Age in whole years on a given day. Mirrors ageOn() in lib/domain/lv.ts. */
create function private.age_on(birth date, on_date date) returns int
language sql immutable parallel safe set search_path = '' as $$
  select extract(year from age(on_date, birth))::int
$$;

/**
 * Sport age, used for age groups: the year of the event minus the year of birth, so a fighter
 * moves up on 1 January. Mirrors sportAge() in lib/domain/lv.ts.
 */
create function private.sport_age(birth date, on_date date) returns int
language sql immutable parallel safe set search_path = '' as $$
  select extract(year from on_date)::int - extract(year from birth)::int
$$;

create or replace function private.fighter_age(fid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select private.age_on(birth_date, private.riga_date(now())) from public.fighters where id = fid
$$;

/* ---------- slugs for rows coaches create ---------- */

create function private.slugify(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select trim(both '-' from regexp_replace(lower(private.unaccent_i(coalesce(t, ''))), '[^a-z0-9]+', '-', 'g'))
$$;

/** A slug not yet used in the table. Security definer: the caller may not see every row. */
create function private.unique_slug(tbl regclass, name text, fallback text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  base text := coalesce(nullif(private.slugify(name), ''), fallback);
  s text := base;
  taken boolean;
begin
  loop
    execute format('select exists (select 1 from %s where slug = $1)', tbl) into taken using s;
    exit when not taken;
    s := base || '-' || substr(md5(random()::text), 1, 4);
  end loop;
  return s;
end $$;

/* ---------- roles: coaches belong to a federation ---------- */

alter table public.memberships drop constraint memberships_scope;
alter table public.memberships add constraint memberships_scope check (
  case role
    when 'admin' then organization_id is null and club_id is null
    when 'organizer' then organization_id is not null and club_id is null
    when 'moderator' then organization_id is not null and club_id is null
    -- The federation that approves the coach. A club is optional.
    when 'coach' then organization_id is not null
  end
);

create function private.is_coach() returns boolean
language sql stable security definer set search_path = '' as $$
  select cardinality(private.org_ids('coach')) > 0
$$;

/** Is there an open invite for this user, role and organization? Only confirmed emails count. */
create function private.has_open_invite(uid uuid, r public.app_role, org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.invites i
    join auth.users u on lower(u.email) = lower(i.email::text)
    where u.id = uid and u.email_confirmed_at is not null
      and i.role = r and i.organization_id = org
      and i.used_at is null and i.expires_at > now()
  )
$$;

/* ---------- reference data: weight classes ---------- */

-- Common limits. Editable data: the admin can add or change classes.
insert into public.weight_classes (sport, name, limit_kg, gender, sort) values
  ('mma', 'Salmu', 52.2, 'S', 10),
  ('mma', 'Mušas', 56.7, null, 20),
  ('mma', 'Gaiļa', 61.2, null, 30),
  ('mma', 'Spalvas', 65.8, null, 40),
  ('mma', 'Vieglā', 70.3, 'M', 50),
  ('mma', 'Pusvidējā', 77.1, 'M', 60),
  ('mma', 'Vidējā', 83.9, 'M', 70),
  ('mma', 'Pussmagā', 93.0, 'M', 80),
  ('mma', 'Smagā', 120.2, 'M', 90),
  ('boks', '50 kg', 50, 'S', 10),
  ('boks', '51 kg', 51, 'M', 11),
  ('boks', '54 kg', 54, 'S', 20),
  ('boks', '57 kg', 57, null, 30),
  ('boks', '60 kg', 60, 'S', 40),
  ('boks', '63,5 kg', 63.5, 'M', 41),
  ('boks', '66 kg', 66, 'S', 50),
  ('boks', '71 kg', 71, 'M', 51),
  ('boks', '75 kg', 75, 'S', 60),
  ('boks', '+75 kg', null, 'S', 61),
  ('boks', '80 kg', 80, 'M', 70),
  ('boks', '92 kg', 92, 'M', 80),
  ('boks', '+92 kg', null, 'M', 90),
  ('kik', '48 kg', 48, 'S', 10),
  ('kik', '52 kg', 52, 'S', 20),
  ('kik', '56 kg', 56, 'S', 30),
  ('kik', '57 kg', 57, 'M', 31),
  ('kik', '60 kg', 60, null, 40),
  ('kik', '63,5 kg', 63.5, 'M', 50),
  ('kik', '65 kg', 65, 'S', 51),
  ('kik', '67 kg', 67, 'M', 60),
  ('kik', '70 kg', 70, 'S', 61),
  ('kik', '+70 kg', null, 'S', 62),
  ('kik', '71 kg', 71, 'M', 70),
  ('kik', '75 kg', 75, 'M', 80),
  ('kik', '81 kg', 81, 'M', 90),
  ('kik', '86 kg', 86, 'M', 100),
  ('kik', '91 kg', 91, 'M', 110),
  ('kik', '+91 kg', null, 'M', 120)
on conflict do nothing;

/* ---------- fighters: owner, weight, level, several weight classes ---------- */

alter table public.fighters
  add column first_name text,
  add column last_name text,
  add column weight_kg numeric(5, 1) check (weight_kg between 20 and 250),
  add column level public.fighter_level not null default 'amateur';

create index fighters_coach_user_idx on public.fighters (coach_user_id);

grant select (first_name, last_name, weight_kg, level) on public.fighters to anon, authenticated;

create table public.fighter_weight_classes (
  fighter_id uuid not null references public.fighters on delete cascade,
  weight_class_id uuid not null references public.weight_classes on delete cascade,
  primary key (fighter_id, weight_class_id)
);
create index fighter_weight_classes_class_idx on public.fighter_weight_classes (weight_class_id);

/**
 * A weight class must be of the fighter's sport. Security definer: it must see the fighter even
 * when the caller can't, so row level security (not this check) answers someone else's insert.
 */
create function private.check_fighter_weight_class() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.fighters f join public.weight_classes wc on wc.sport = f.sport
    where f.id = new.fighter_id and wc.id = new.weight_class_id
  ) then
    raise exception 'Svara kategorija neatbilst cīkstoņa sporta veidam' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger check_fighter_weight_class before insert or update on public.fighter_weight_classes
  for each row execute function private.check_fighter_weight_class();

/** Full name from first and last name, and a slug when none is given. */
create function private.fighter_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  if nullif(trim(new.first_name), '') is not null and nullif(trim(new.last_name), '') is not null then
    new.first_name := trim(new.first_name);
    new.last_name := trim(new.last_name);
    new.full_name := new.first_name || ' ' || new.last_name;
  end if;
  if tg_op = 'INSERT' and coalesce(new.slug, '') = '' then
    new.slug := private.unique_slug('public.fighters', new.full_name, 'cikstonis');
  end if;
  return new;
end $$;
-- Named so it fires before guard_fighter (triggers fire in name order).
create trigger fighter_defaults before insert or update on public.fighters
  for each row execute function private.fighter_defaults();

create function private.club_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(new.slug, '') = '' then
    new.slug := private.unique_slug('public.clubs', new.name, 'klubs');
  end if;
  return new;
end $$;
create trigger club_defaults before insert on public.clubs
  for each row execute function private.club_defaults();

/* ---------- events: allowed weight classes and an age group ---------- */

alter table public.events
  add column age_group_id uuid references public.age_groups on delete set null;
create index events_age_group_idx on public.events (age_group_id);

-- Empty means every weight class of the sport is allowed.
create table public.event_weight_classes (
  event_id uuid not null references public.events on delete cascade,
  weight_class_id uuid not null references public.weight_classes on delete cascade,
  primary key (event_id, weight_class_id)
);
create index event_weight_classes_class_idx on public.event_weight_classes (weight_class_id);

/* ---------- registrations: owner, weight class, bout and corner, reason, warnings ---------- */

alter table public.registrations
  alter column club_id drop not null,
  add column coach_user_id uuid references auth.users on delete set null,
  add column weight_class_id uuid references public.weight_classes on delete restrict,
  add column bout_id uuid references public.bouts on delete cascade,
  add column corner public.corner,
  add column reason text,
  add column warnings text[] not null default '{}',
  add constraint registrations_bout_corner check ((bout_id is null) = (corner is null));

create index registrations_coach_idx on public.registrations (coach_user_id);
create index registrations_bout_idx on public.registrations (bout_id);
create index registrations_weight_class_idx on public.registrations (weight_class_id);
-- Several coaches may apply for one open corner; only one can be accepted.
create unique index registrations_corner_accepted on public.registrations (bout_id, corner)
  where status = 'accepted';

/* ---------- who may see and manage a fighter ---------- */

/** Admin, the fighter's coach, whoever created it, or an organizer of the club's organization. */
create or replace function private.can_manage_fighter(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.fighters f left join public.clubs c on c.id = f.club_id
    where f.id = fid and (
      f.coach_user_id = auth.uid()
      or f.created_by = auth.uid()
      or c.organization_id = any (private.org_ids('organizer'))
    )
  )
$$;

/** Managers, plus the federations whose events the fighter is registered for (read only). */
create function private.can_view_fighter(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_manage_fighter(fid) or exists (
    select 1 from public.registrations r
    where r.fighter_id = fid and private.can_edit_event(r.event_id)
  )
$$;

create or replace function public.fighter_birth_date(fid uuid) returns date
language sql stable security definer set search_path = '' as $$
  select birth_date from public.fighters where id = fid and private.can_view_fighter(fid)
$$;

/* ---------- registration checks: one function, used by the trigger and the form ---------- */

create function private.fmt_kg(n numeric) returns text
language sql immutable set search_path = '' as $$
  select replace(trim_scale(n)::text, '.', ',')
$$;

/**
 * Everything wrong with a registration. Blocking issues stop it; the rest are warnings that are
 * saved with it so the federation sees them too.
 */
create function private.registration_issues(
  p_fighter uuid, p_event uuid, p_weight_class uuid, p_division uuid, p_bout uuid, p_corner public.corner
) returns table (blocking boolean, message text)
language plpgsql stable security definer set search_path = '' as $$
declare
  f_sport public.sport; f_gender public.gender; f_birth date; f_weight numeric;
  e_sport public.sport; e_type public.event_type; e_status public.event_status;
  e_starts timestamptz; e_age_group uuid;
  wc_name text; wc_limit numeric; wc_gender public.gender;
  d_age_group uuid; d_limit numeric; d_gender public.gender; d_label text;
  ag_name text; ag_min int; ag_max int;
  b_event uuid; b_status public.bout_status;
  lim numeric; sa int;
begin
  select sport, gender, birth_date, weight_kg into f_sport, f_gender, f_birth, f_weight
  from public.fighters where id = p_fighter;
  select sport, type, status, starts_at, age_group_id into e_sport, e_type, e_status, e_starts, e_age_group
  from public.events where id = p_event;
  if f_sport is null or e_sport is null then
    return query select true, 'Cīkstonis vai pasākums nav atrasts';
    return;
  end if;

  if e_status <> 'published' or e_starts <= now() then
    return query select true, 'Pieteikšanās šim pasākumam ir slēgta';
  end if;
  if f_sport <> e_sport then
    return query select true, 'Cīkstoņa sporta veids neatbilst pasākumam';
  end if;

  -- Weight class
  if p_weight_class is null then
    return query select true, 'Izvēlieties svara kategoriju';
  else
    select name, limit_kg, gender into wc_name, wc_limit, wc_gender
    from public.weight_classes where id = p_weight_class;
    if not exists (select 1 from public.fighter_weight_classes
                   where fighter_id = p_fighter and weight_class_id = p_weight_class) then
      return query select true, format('Cīkstonis necīnās kategorijā „%s”', wc_name);
    end if;
    if exists (select 1 from public.event_weight_classes where event_id = p_event)
       and not exists (select 1 from public.event_weight_classes
                       where event_id = p_event and weight_class_id = p_weight_class) then
      return query select false, format('Kategorija „%s” šajā pasākumā nav paredzēta', wc_name);
    end if;
    if wc_gender is not null and wc_gender <> f_gender then
      return query select false, format('Kategorija „%s” paredzēta citam dzimumam', wc_name);
    end if;
  end if;

  -- Tournament division
  if p_division is not null then
    if not exists (select 1 from public.event_divisions where event_id = p_event and division_id = p_division) then
      return query select true, 'Divīzija nav pievienota šim pasākumam';
    else
      select age_group_id, limit_kg, gender, weight_label into d_age_group, d_limit, d_gender, d_label
      from public.divisions where id = p_division;
      if d_gender <> f_gender then
        return query select false, format('Divīzija „%s” paredzēta citam dzimumam', d_label);
      end if;
    end if;
  elsif e_type = 'tournament' and exists (select 1 from public.event_divisions where event_id = p_event) then
    return query select false, 'Turnīram nav izvēlēta divīzija';
  end if;

  -- Age group, by birth year: the division's, else the event's
  select name, min_age, max_age into ag_name, ag_min, ag_max
  from public.age_groups where id = coalesce(d_age_group, e_age_group);
  if ag_name is not null then
    sa := private.sport_age(f_birth, private.riga_date(e_starts));
    if ag_min is not null and sa < ag_min then
      return query select false, format('Sporta vecums %s, bet grupā „%s” jābūt vismaz %s', sa, ag_name, ag_min);
    end if;
    if ag_max is not null and sa > ag_max then
      return query select false, format('Sporta vecums %s, bet grupā „%s” ne vairāk kā %s', sa, ag_name, ag_max);
    end if;
  end if;

  -- Weight against the limit
  lim := coalesce(d_limit, wc_limit);
  if f_weight is null then
    return query select false, 'Nav norādīts cīkstoņa svars';
  elsif lim is not null and f_weight > lim then
    return query select false, format('Svars %s kg pārsniedz limitu %s kg', private.fmt_kg(f_weight), private.fmt_kg(lim));
  end if;

  -- One corner of one bout
  if p_bout is not null then
    select event_id, status into b_event, b_status from public.bouts where id = p_bout;
    if b_event is distinct from p_event then
      return query select true, 'Cīņa nav no šī pasākuma';
    elsif b_status <> 'scheduled' then
      return query select true, 'Šī cīņa vairs nepieņem pieteikumus';
    elsif p_corner is null then
      return query select true, 'Izvēlieties stūri';
    elsif exists (
      select 1 from public.bout_corners
      where bout_id = p_bout and corner = p_corner
        and (fighter_id is not null or entrant_name is not null or source_bout_id is not null)
    ) then
      return query select true, 'Šis cīņas stūris jau ir aizņemts';
    elsif exists (select 1 from public.bout_corners where bout_id = p_bout and fighter_id = p_fighter) then
      return query select true, 'Cīkstonis jau ir šajā cīņā';
    end if;
  end if;
end $$;

/** For the registration form: { "blocking": [...], "warnings": [...] }. */
create function public.registration_check(
  p_fighter uuid, p_event uuid, p_weight_class uuid default null, p_division uuid default null,
  p_bout uuid default null, p_corner public.corner default null
) returns jsonb
language plpgsql stable set search_path = '' as $$
declare out jsonb;
begin
  if not (private.can_manage_fighter(p_fighter) or private.can_edit_event(p_event)) then
    raise exception 'Nav piekļuves šim cīkstonim' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'blocking', coalesce(jsonb_agg(message) filter (where blocking), '[]'::jsonb),
    'warnings', coalesce(jsonb_agg(message) filter (where not blocking), '[]'::jsonb)
  ) into out
  from private.registration_issues(p_fighter, p_event, p_weight_class, p_division, p_bout, p_corner);
  return out;
end $$;

/** A new registration: owner, club, status and warnings are set here, never by the client. */
create function private.prepare_registration() returns trigger
language plpgsql set search_path = '' as $$
declare
  is_editor boolean := auth.uid() is null or private.can_edit_event(new.event_id);
  first_block text;
begin
  if not is_editor then
    -- Before any check: say nothing about someone else's fighter.
    if not exists (select 1 from public.fighters where id = new.fighter_id and coach_user_id = auth.uid()) then
      raise exception 'Var pieteikt tikai savus cīkstoņus' using errcode = '42501';
    end if;
    new.coach_user_id := auth.uid();
    new.status := 'pending';
    new.reason := null;
    new.decided_by := null;
    new.decided_at := null;
  end if;
  if new.club_id is null then
    select club_id into new.club_id from public.fighters where id = new.fighter_id;
  end if;
  select message into first_block
  from private.registration_issues(new.fighter_id, new.event_id, new.weight_class_id,
                                   new.division_id, new.bout_id, new.corner)
  where blocking limit 1;
  if first_block is not null and not is_editor then
    raise exception '%', first_block using errcode = '23514';
  end if;
  new.warnings := coalesce((
    select array_agg(message)
    from private.registration_issues(new.fighter_id, new.event_id, new.weight_class_id,
                                     new.division_id, new.bout_id, new.corner)
    where not blocking
  ), '{}');
  return new;
end $$;
create trigger prepare_registration before insert on public.registrations
  for each row execute function private.prepare_registration();

/** A coach can only withdraw a pending registration or edit its note; editors decide it. */
create or replace function private.guard_registration() returns trigger
language plpgsql set search_path = '' as $$
declare
  keep text[] := array['status', 'note', 'updated_at'];
begin
  if auth.uid() is null or private.can_edit_event(new.event_id) then
    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      new.decided_by := auth.uid();
      new.decided_at := now();
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - keep) is distinct from (to_jsonb(old) - keep)
       or (new.status is distinct from old.status and not (old.status = 'pending' and new.status = 'withdrawn')) then
      raise exception 'Treneris var tikai atsaukt pieteikumu' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

/* ---------- guards: coaches own fighters; federations approve their coaches and clubs ---------- */

/**
 * Status changes. The admin may do anything. A federation admin decides the coaches and clubs of
 * their own federation, and may change nothing else on those rows. Everything else that is new
 * starts pending.
 */
create or replace function private.guard_status() returns trigger
language plpgsql set search_path = '' as $$
declare
  keep text[] := array['status', 'decided_by', 'decided_at', 'reason', 'updated_at'];
begin
  if auth.uid() is null or private.is_admin() then return new; end if;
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

/**
 * Fighters. A coach's new fighter is theirs, starts pending (not public) and has no record yet:
 * the record comes from bouts in this database. An organizer's or the admin's is approved at
 * once. The status changes when the club's organization approves it, or when an event's
 * federation accepts a registration of it.
 */
create or replace function private.guard_fighter() returns trigger
language plpgsql set search_path = '' as $$
declare
  staff boolean;
begin
  if auth.uid() is null then return new; end if;
  staff := private.is_admin() or private.is_organizer();
  if tg_op = 'INSERT' then
    if staff then
      new.status := coalesce(nullif(new.status, 'pending'), 'approved');
    else
      new.status := 'pending';
      new.coach_user_id := auth.uid();
      new.prior_w := 0; new.prior_l := 0; new.prior_d := 0;
      new.prior_ko := 0; new.prior_sub := 0; new.prior_dec := 0;
      new.approved_by := null; new.approved_at := null;
      if coalesce(trim(new.coach_name), '') = '' then
        select nullif(trim(full_name), '') into new.coach_name from public.profiles where id = auth.uid();
      end if;
    end if;
  else
    if new.coach_user_id is distinct from old.coach_user_id and not private.is_admin() then
      raise exception 'Cīkstoņa treneri var mainīt tikai administrators' using errcode = '42501';
    end if;
    if not staff and (new.prior_w, new.prior_l, new.prior_d, new.prior_ko, new.prior_sub, new.prior_dec)
                     is distinct from (old.prior_w, old.prior_l, old.prior_d, old.prior_ko, old.prior_sub, old.prior_dec) then
      raise exception 'Rekords tiek aprēķināts no cīņām' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and not (
      private.can_approve_for_club(new.club_id)
      or exists (select 1 from public.registrations r
                 where r.fighter_id = new.id and r.status = 'accepted' and private.can_edit_event(r.event_id))
    ) then
      raise exception 'Cīkstoni apstiprina federācija' using errcode = '42501';
    end if;
  end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;
  return new;
end $$;

/* ---------- row level security ---------- */

alter table public.fighter_weight_classes enable row level security;
alter table public.event_weight_classes enable row level security;
revoke insert, update, delete, truncate on public.fighter_weight_classes, public.event_weight_classes from anon;

-- clubs: a coach adds a club (pending) to their own federation and sees what they added;
-- a federation sees the clubs of fighters registered for its events.
create policy "coach inserts into own federation" on public.clubs for insert to authenticated
  with check (organization_id = any ((select private.org_ids('coach'))::uuid[]));
create policy "creator, or registered at own events" on public.clubs for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (select 1 from public.registrations r where r.club_id = clubs.id)
  );

-- profiles: a federation sees the coaches who register fighters for its events.
create policy "coaches registering at own events" on public.profiles for select to authenticated
  using (exists (select 1 from public.registrations r where r.coach_user_id = profiles.id));

-- memberships: a federation decides its own coaches (guard_status limits it to the status).
create policy "federation decides own coaches" on public.memberships for update to authenticated
  using (role = 'coach' and organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  with check (role = 'coach' and organization_id = any ((select private.org_ids('organizer'))::uuid[]));

-- fighters: coaches see and manage only their own.
drop policy "approved, or ones you manage" on public.fighters;
drop policy "coach into own club, organizer, admin" on public.fighters;
drop policy "who manages it" on public.fighters;
drop policy "admin, or own club while pending" on public.fighters;

create policy "approved, or ones you may see" on public.fighters for select to authenticated
  using (status = 'approved' or private.can_view_fighter(id));
create policy "approved coach, organizer, admin" on public.fighters for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_organizer())
    or (select private.is_coach())
  );
create policy "who manages it" on public.fighters for update to authenticated
  using (private.can_manage_fighter(id))
  with check (
    (select private.is_admin())
    or coach_user_id = (select auth.uid())
    or created_by = (select auth.uid())
    or private.can_approve_for_club(club_id)
  );
-- Fighters already in a bout can't be deleted (bout_corners restricts it).
create policy "admin, or the fighter's coach" on public.fighters for delete to authenticated
  using ((select private.is_admin()) or coach_user_id = (select auth.uid()));

create policy "who may see the fighter" on public.fighter_weight_classes for select to anon, authenticated
  using (exists (select 1 from public.fighters f where f.id = fighter_id));
create policy "who manages the fighter" on public.fighter_weight_classes for all to authenticated
  using (private.can_manage_fighter(fighter_id))
  with check (private.can_manage_fighter(fighter_id));

create policy "public or staff reads" on public.event_weight_classes for select to anon, authenticated
  using (private.event_is_public(event_id) or private.can_moderate_event(event_id));
create policy "editors write" on public.event_weight_classes for all to authenticated
  using (private.can_edit_event(event_id)) with check (private.can_edit_event(event_id));

-- registrations: a coach sees and makes their own; the event's federation decides.
drop policy "own club, event editors, admin" on public.registrations;
drop policy "coach registers own fighter" on public.registrations;
drop policy "own club or event editors" on public.registrations;

create policy "own, or event editors read" on public.registrations for select to authenticated
  using (coach_user_id = (select auth.uid()) or private.can_edit_event(event_id));
create policy "coach registers own fighter" on public.registrations for insert to authenticated
  with check (
    private.can_edit_event(event_id)
    or (
      coach_user_id = (select auth.uid())
      and (select private.is_coach())
      and status = 'pending'
      and exists (select 1 from public.fighters f
                  where f.id = fighter_id and f.coach_user_id = (select auth.uid()))
      and private.event_is_public(event_id)
    )
  );
create policy "own, or event editors update" on public.registrations for update to authenticated
  using (coach_user_id = (select auth.uid()) or private.can_edit_event(event_id))
  with check (coach_user_id = (select auth.uid()) or private.can_edit_event(event_id));

/* ---------- RPCs ---------- */

/** A federation (or the admin) accepts or declines a pending coach. */
create function public.decide_membership(p_id uuid, p_approve boolean, p_reason text default null)
returns public.memberships
language plpgsql set search_path = '' as $$
declare m public.memberships;
begin
  update public.memberships
     set status = case when p_approve then 'approved' else 'rejected' end::public.approval,
         decided_by = auth.uid(), decided_at = now(), reason = nullif(trim(p_reason), '')
   where id = p_id and status = 'pending'
  returning * into m;
  if m.id is null then
    raise exception 'Pieteikums nav atrasts vai jau izlemts' using errcode = 'P0002';
  end if;
  return m;
end $$;

/** A federation (or the admin) accepts or declines a club a coach added. */
create function public.decide_club(p_id uuid, p_approve boolean)
returns public.clubs
language plpgsql set search_path = '' as $$
declare c public.clubs;
begin
  update public.clubs
     set status = case when p_approve then 'approved' else 'rejected' end::public.approval
   where id = p_id and status = 'pending'
  returning * into c;
  if c.id is null then
    raise exception 'Klubs nav atrasts vai jau izlemts' using errcode = 'P0002';
  end if;
  return c;
end $$;

/**
 * The event's federation accepts or declines a registration, in one transaction. Accepting
 * makes the fighter public and, for a bout registration, puts them in the corner.
 */
create function public.decide_registration(p_id uuid, p_accept boolean, p_reason text default null)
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

/** Turns open invites for the user's confirmed email into approved roles. */
create function private.claim_invites_for(uid uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int := 0; i record;
begin
  for i in
    select inv.id, inv.role, inv.organization_id
    from public.invites inv join auth.users u on lower(u.email) = lower(inv.email::text)
    where u.id = uid and u.email_confirmed_at is not null
      and inv.used_at is null and inv.expires_at > now()
  loop
    insert into public.memberships (user_id, role, organization_id, status, decided_at)
    values (uid, i.role, i.organization_id, 'approved', now())
    on conflict on constraint memberships_unique
      do update set status = 'approved', decided_at = now(), reason = null;
    update public.invites set used_at = now() where id = i.id;
    n := n + 1;
  end loop;
  return n;
end $$;

/** Called by the panel after login, for invites sent after the account was made. */
create function public.claim_invites() returns int
language sql security definer set search_path = '' as $$
  select private.claim_invites_for(auth.uid())
$$;

/**
 * A new account: a profile, and if a coach named an approved federation, a pending coach role.
 * Any other role in the metadata is ignored: those come by invite only.
 */
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  org uuid;
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, coalesce(trim(meta ->> 'full_name'), ''), nullif(trim(meta ->> 'phone'), ''))
  on conflict (id) do nothing;

  if meta ->> 'role' = 'coach' and coalesce(meta ->> 'organization_id', '') ~ '^[0-9a-fA-F-]{36}$' then
    org := (meta ->> 'organization_id')::uuid;
    if exists (select 1 from public.organizations
               where id = org and kind = 'federation' and status = 'approved') then
      insert into public.memberships (user_id, role, organization_id, status)
      values (new.id, 'coach', org, 'pending')
      on conflict on constraint memberships_unique do nothing;
      update public.profiles set requested_role = 'coach', requested_org_id = org where id = new.id;
    end if;
  end if;

  perform private.claim_invites_for(new.id);
  return new;
end $$;

create function private.handle_user_confirmed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.claim_invites_for(new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function private.handle_user_confirmed();

/* ---------- grants and audit ---------- */

grant execute on all functions in schema private to anon, authenticated;
revoke execute on function private.handle_new_user(), private.handle_user_confirmed(),
  private.claim_invites_for(uuid) from anon, authenticated, public;

revoke execute on function public.decide_membership(uuid, boolean, text),
  public.decide_club(uuid, boolean),
  public.decide_registration(uuid, boolean, text),
  public.claim_invites(),
  public.registration_check(uuid, uuid, uuid, uuid, uuid, public.corner) from anon, public;
grant execute on function public.decide_membership(uuid, boolean, text),
  public.decide_club(uuid, boolean),
  public.decide_registration(uuid, boolean, text),
  public.claim_invites(),
  public.registration_check(uuid, uuid, uuid, uuid, uuid, public.corner) to authenticated;

create trigger audit after insert or update or delete on public.fighter_weight_classes
  for each row execute function private.audit();
create trigger audit after insert or update or delete on public.event_weight_classes
  for each row execute function private.audit();
