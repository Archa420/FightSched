-- Cīņu kalendārs: extensions, enums and tables.
-- Records, win %, streaks and club stats are never stored: see the views migration.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists citext with schema extensions;

-- Helpers that must not be reachable through the API.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

/* ---------- enums ---------- */

create type public.sport as enum ('mma', 'boks', 'kik');
create type public.event_type as enum ('fight_night', 'tournament');
create type public.event_status as enum ('draft', 'published', 'live', 'finished', 'cancelled');
create type public.approval as enum ('pending', 'approved', 'rejected');
create type public.app_role as enum ('admin', 'organizer', 'coach', 'moderator');
create type public.corner as enum ('red', 'blue');
create type public.winner as enum ('red', 'blue', 'draw', 'nc');
create type public.method as enum ('KO', 'SUB', 'DEC', 'DQ');
create type public.stage as enum ('R32', 'R16', 'QF', 'SF', 'F');
create type public.gender as enum ('M', 'S');
create type public.stance as enum ('ortodoksala', 'kreisa', 'abpuseja');
create type public.bout_status as enum ('scheduled', 'live', 'finished', 'cancelled');
create type public.reg_status as enum ('pending', 'accepted', 'declined', 'withdrawn');
create type public.org_kind as enum ('federation', 'promoter');

/* ---------- shared helpers ---------- */

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

/** unaccent() is only STABLE; this wrapper pins the dictionary so it can feed a generated column. */
create function private.unaccent_i(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, t)
$$;

/* ---------- organizations, clubs, people ---------- */

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (length(trim(name)) > 0),
  kind public.org_kind not null default 'promoter',
  country char(2) not null default 'LV',
  logo_path text,
  website text,
  status public.approval not null default 'pending',
  is_demo boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (length(trim(name)) > 0),
  city text,
  country char(2) not null default 'LV',
  -- The responsible organization: it approves the club's new fighters.
  organization_id uuid references public.organizations on delete set null,
  logo_path text,
  status public.approval not null default 'pending',
  is_demo boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clubs_organization_idx on public.clubs (organization_id);
create index clubs_name_trgm on public.clubs using gin (name extensions.gin_trgm_ops);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text,
  requested_role public.app_role,
  requested_club_id uuid references public.clubs on delete set null,
  requested_club_name text,
  requested_org_id uuid references public.organizations on delete set null,
  requested_org_name text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per role a user holds. A user can hold several.
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null,
  organization_id uuid references public.organizations on delete cascade,
  club_id uuid references public.clubs on delete cascade,
  status public.approval not null default 'pending',
  decided_by uuid references auth.users on delete set null,
  decided_at timestamptz,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memberships_scope check (
    case role
      when 'admin' then organization_id is null and club_id is null
      when 'organizer' then organization_id is not null and club_id is null
      when 'moderator' then organization_id is not null and club_id is null
      when 'coach' then club_id is not null and organization_id is null
    end
  ),
  constraint memberships_unique unique nulls not distinct (user_id, role, organization_id, club_id)
);
create index memberships_user_idx on public.memberships (user_id, status);
create index memberships_org_idx on public.memberships (organization_id);
create index memberships_club_idx on public.memberships (club_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null,
  role public.app_role not null check (role in ('moderator', 'organizer')),
  organization_id uuid not null references public.organizations on delete cascade,
  invited_by uuid references auth.users on delete set null default auth.uid(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index invites_email_idx on public.invites (email);
create index invites_org_idx on public.invites (organization_id);

/* ---------- reference data: weights, age groups, divisions ---------- */

create table public.weight_classes (
  id uuid primary key default gen_random_uuid(),
  sport public.sport not null,
  name text not null,
  limit_kg numeric(5, 1),
  gender public.gender,
  sort int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weight_classes_unique unique nulls not distinct (sport, name, gender)
);

create table public.age_groups (
  id uuid primary key default gen_random_uuid(),
  sport public.sport not null,
  organization_id uuid references public.organizations on delete cascade,
  code text not null,
  name text not null,
  name_female text,
  min_age int,
  max_age int,
  sort int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint age_groups_unique unique nulls not distinct (organization_id, sport, code),
  check (min_age is null or max_age is null or min_age <= max_age)
);

create table public.divisions (
  id uuid primary key default gen_random_uuid(),
  sport public.sport not null,
  organization_id uuid references public.organizations on delete cascade,
  age_group_id uuid not null references public.age_groups on delete restrict,
  gender public.gender not null,
  -- Short code shown in URLs and pickers, e.g. E-M-60.
  code text not null,
  weight_label text not null,
  limit_kg numeric(5, 1),
  sort int not null default 0,
  active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint divisions_unique unique nulls not distinct (organization_id, sport, age_group_id, gender, weight_label),
  constraint divisions_code_unique unique nulls not distinct (organization_id, sport, code)
);
create index divisions_sport_idx on public.divisions (sport, active);
create index divisions_age_group_idx on public.divisions (age_group_id);

/* ---------- fighters, venues, officials ---------- */

create table public.fighters (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  full_name text not null check (length(trim(full_name)) > 1),
  nickname text,
  -- Personal data: never readable by anon or other clubs (column privileges + public view).
  birth_date date not null check (birth_date > '1900-01-01'),
  gender public.gender not null,
  country char(2) not null default 'LV',
  club_id uuid not null references public.clubs on delete restrict,
  sport public.sport not null,
  weight_class_id uuid references public.weight_classes on delete set null,
  -- Free text shown on the public site when no class fits, e.g. "60 kg, sievietes".
  weight_label text not null default '',
  height_cm int check (height_cm between 100 and 250),
  reach_cm int check (reach_cm between 100 and 260),
  stance public.stance,
  coach_name text,
  coach_user_id uuid references auth.users on delete set null,
  photo_path text,
  -- Record before the bouts in this database.
  prior_w int not null default 0 check (prior_w >= 0),
  prior_l int not null default 0 check (prior_l >= 0),
  prior_d int not null default 0 check (prior_d >= 0),
  prior_ko int not null default 0 check (prior_ko >= 0),
  prior_sub int not null default 0 check (prior_sub >= 0),
  prior_dec int not null default 0 check (prior_dec >= 0),
  status public.approval not null default 'pending',
  approved_by uuid references auth.users on delete set null,
  approved_at timestamptz,
  name_key text generated always as (lower(private.unaccent_i(trim(full_name)))) stored,
  is_demo boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fighters_prior_methods check (prior_ko + prior_sub + prior_dec <= prior_w),
  -- Dedupe: the same person can't be entered twice for one club.
  constraint fighters_dedupe unique (name_key, birth_date, club_id)
);
create index fighters_club_idx on public.fighters (club_id);
create index fighters_status_idx on public.fighters (status);
create index fighters_weight_class_idx on public.fighters (weight_class_id);
create index fighters_name_trgm on public.fighters using gin (name_key extensions.gin_trgm_ops);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text,
  country char(2) not null default 'LV',
  organization_id uuid references public.organizations on delete set null,
  is_demo boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint venues_unique unique (name, city)
);
create index venues_org_idx on public.venues (organization_id);

create table public.officials (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  country char(2) not null default 'LV',
  organization_id uuid references public.organizations on delete set null,
  is_demo boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index officials_org_idx on public.officials (organization_id);
create index officials_name_trgm on public.officials using gin (full_name extensions.gin_trgm_ops);

/* ---------- events and bouts ---------- */

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (length(trim(name)) > 0),
  sport public.sport not null,
  type public.event_type not null,
  starts_at timestamptz not null,
  venue_id uuid references public.venues on delete restrict,
  organization_id uuid not null references public.organizations on delete restrict,
  tickets_text text,
  tickets_url text,
  image_path text,
  description text,
  status public.event_status not null default 'draft',
  published_at timestamptz,
  is_demo boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_status_start_idx on public.events (status, starts_at);
create index events_org_idx on public.events (organization_id);
create index events_venue_idx on public.events (venue_id);

create table public.event_divisions (
  event_id uuid not null references public.events on delete cascade,
  division_id uuid not null references public.divisions on delete restrict,
  sort int not null default 0,
  primary key (event_id, division_id)
);
create index event_divisions_division_idx on public.event_divisions (division_id);

create table public.bouts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  position int not null check (position >= 0),
  division_id uuid references public.divisions on delete restrict,
  stage public.stage,
  bracket_slot int,
  weight_label text not null default '',
  rounds int not null check (rounds between 1 and 12),
  round_minutes numeric(3, 1) not null check (round_minutes > 0),
  title text,
  is_main_event boolean not null default false,
  note text,
  schedule_label text,
  scheduled_at timestamptz,
  status public.bout_status not null default 'scheduled',
  current_round int,
  -- Live clock: running since round_started_at, plus what ran before a pause.
  round_started_at timestamptz,
  clock_paused_ms int not null default 0 check (clock_paused_ms >= 0),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bouts_position_unique unique (event_id, position) deferrable initially immediate,
  constraint bouts_current_round check (current_round is null or current_round between 1 and rounds),
  constraint bouts_stage_needs_division check (stage is null or division_id is not null)
);
create index bouts_division_idx on public.bouts (division_id);
-- Only one bout per event can be live.
create unique index bouts_one_live on public.bouts (event_id) where status = 'live';

create table public.bout_corners (
  bout_id uuid not null references public.bouts on delete cascade,
  corner public.corner not null,
  fighter_id uuid references public.fighters on delete restrict,
  entrant_name text,
  entrant_country char(2),
  entrant_age int check (entrant_age between 4 and 100),
  -- An open bracket slot, e.g. "1. PF uzvarētājs".
  slot_label text,
  -- "Winner of bout X": the bracket fills this corner when X finishes.
  source_bout_id uuid references public.bouts on delete set null,
  primary key (bout_id, corner),
  constraint bout_corners_one_kind check (num_nonnulls(fighter_id, entrant_name, slot_label) <= 1),
  constraint bout_corners_entrant_fields check (
    entrant_name is not null or (entrant_country is null and entrant_age is null)
  )
);
create index bout_corners_fighter_idx on public.bout_corners (fighter_id);
create index bout_corners_source_idx on public.bout_corners (source_bout_id);

create table public.results (
  bout_id uuid primary key references public.bouts on delete cascade,
  winner public.winner not null,
  method public.method,
  detail text not null default '',
  round int not null check (round >= 1),
  time text not null check (time ~ '^\d{1,2}:[0-5]\d$'),
  decided_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint results_method check (
    case winner
      when 'nc' then method is null
      when 'draw' then method is null or method = 'DEC'
      else method is not null
    end
  )
);

create table public.judge_assignments (
  bout_id uuid not null references public.bouts on delete cascade,
  seat int not null check (seat between 1 and 3),
  official_id uuid not null references public.officials on delete restrict,
  primary key (bout_id, seat),
  constraint judge_assignments_unique unique (bout_id, official_id)
);
create index judge_assignments_official_idx on public.judge_assignments (official_id);

-- Ten-point must: the winner of a round gets 10, the loser 9, 8 or 7; an even round is 10-10.
create table public.scorecards (
  bout_id uuid not null references public.bouts on delete cascade,
  official_id uuid not null references public.officials on delete restrict,
  round int not null check (round >= 1),
  red int not null,
  blue int not null,
  entered_by uuid references auth.users on delete set null default auth.uid(),
  entered_at timestamptz not null default now(),
  primary key (bout_id, official_id, round),
  constraint scorecards_must check (greatest(red, blue) = 10 and least(red, blue) between 7 and 10)
);
create index scorecards_official_idx on public.scorecards (official_id);

create table public.event_staff (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null default 'moderator' check (role = 'moderator'),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_staff_user_idx on public.event_staff (user_id);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  division_id uuid references public.divisions on delete restrict,
  fighter_id uuid not null references public.fighters on delete cascade,
  club_id uuid not null references public.clubs on delete cascade,
  registered_by uuid references auth.users on delete set null default auth.uid(),
  status public.reg_status not null default 'pending',
  note text,
  decided_by uuid references auth.users on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index registrations_active_unique on public.registrations (event_id, fighter_id)
  where status in ('pending', 'accepted');
create index registrations_event_idx on public.registrations (event_id, status);
create index registrations_club_idx on public.registrations (club_id);
create index registrations_fighter_idx on public.registrations (fighter_id);
create index registrations_division_idx on public.registrations (division_id);

/* ---------- updated_at triggers ---------- */

do $$
declare t text;
begin
  foreach t in array array[
    'organizations', 'clubs', 'profiles', 'memberships', 'weight_classes', 'age_groups',
    'divisions', 'fighters', 'venues', 'officials', 'events', 'bouts', 'results', 'registrations'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

/* ---------- structural rules ---------- */

-- A tournament bout must belong to a division the event uses.
create function private.bouts_check_division() returns trigger
language plpgsql set search_path = '' as $$
declare t public.event_type;
begin
  select type into t from public.events where id = new.event_id;
  if t = 'tournament' then
    if new.division_id is null then
      raise exception 'Turnīra cīņai jānorāda divīzija' using errcode = '23514';
    end if;
    if not exists (select 1 from public.event_divisions
                   where event_id = new.event_id and division_id = new.division_id) then
      raise exception 'Divīzija nav pievienota šīm sacensībām' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger bouts_check_division before insert or update of division_id, event_id on public.bouts
  for each row execute function private.bouts_check_division();
