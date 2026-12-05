-- Records, rates, streaks, club stats and rankings: computed, never typed.
-- All views run as the caller (security_invoker), so row level security still decides what shows.

/** Approved fighters, with age instead of birth date. This is what the public site reads. */
create view public.v_fighters_public with (security_invoker = true) as
select
  f.id, f.slug, f.full_name, f.nickname, private.fighter_age(f.id) as age, f.gender, f.country,
  f.club_id, c.slug as club_slug, c.name as club_name, f.sport, f.weight_class_id,
  coalesce(
    nullif(f.weight_label, ''),
    wc.name || coalesce(' (' || replace(trim(trailing '.' from trim(trailing '0' from wc.limit_kg::text)), '.', ',') || ' kg)', '')
  ) as weight,
  f.height_cm, f.reach_cm, f.stance, f.coach_name, f.photo_path,
  f.prior_w, f.prior_l, f.prior_d, f.prior_ko, f.prior_sub, f.prior_dec, f.is_demo
from public.fighters f
join public.clubs c on c.id = f.club_id
left join public.weight_classes wc on wc.id = f.weight_class_id
where f.status = 'approved';

/** Every finished bout of a fighter, from their side. */
create view public.v_fighter_bouts with (security_invoker = true) as
select
  bc.fighter_id, bc.bout_id, bc.corner, b.event_id, e.starts_at, b.position,
  r.winner, r.method,
  case
    when r.winner = 'nc' then null
    when r.winner = 'draw' then 'N'
    when r.winner::text = bc.corner::text then 'U'
    else 'Z'
  end as outcome
from public.bout_corners bc
join public.results r on r.bout_id = bc.bout_id
join public.bouts b on b.id = bc.bout_id
join public.events e on e.id = b.event_id
where bc.fighter_id is not null;

/** Prior record plus results. DQ counts as a win or loss without a method; NC counts as nothing. */
create view public.v_fighter_records with (security_invoker = true) as
with a as (
  select fighter_id,
    count(*) filter (where outcome = 'U')::int as w,
    count(*) filter (where outcome = 'Z')::int as l,
    count(*) filter (where outcome = 'N')::int as d,
    count(*) filter (where outcome = 'U' and method = 'KO')::int as ko,
    count(*) filter (where outcome = 'U' and method = 'SUB')::int as sub,
    count(*) filter (where outcome = 'U' and method = 'DEC')::int as dec
  from public.v_fighter_bouts group by fighter_id
), t as (
  select f.id as fighter_id,
    f.prior_w + coalesce(a.w, 0) as wins,
    f.prior_l + coalesce(a.l, 0) as losses,
    f.prior_d + coalesce(a.d, 0) as draws,
    f.prior_ko + coalesce(a.ko, 0) as ko,
    f.prior_sub + coalesce(a.sub, 0) as sub,
    f.prior_dec + coalesce(a.dec, 0) as dec
  from public.v_fighters_public f left join a on a.fighter_id = f.id
)
select t.*,
  coalesce(round(wins * 100.0 / nullif(wins + losses + draws, 0)), 0)::int as win_pct,
  coalesce(round(ko * 100.0 / nullif(wins, 0)), 0)::int as ko_pct
from t;

/** Current streak: how many of the latest results share the latest outcome (U, Z or N). */
create view public.v_fighter_streaks with (security_invoker = true) as
with o as (
  select fighter_id, outcome,
    row_number() over (partition by fighter_id order by starts_at desc, position) as rn
  from public.v_fighter_bouts where outcome is not null
), g as (
  select o.fighter_id, f.outcome as kind,
    min(o.rn) filter (where o.outcome <> f.outcome) as first_break,
    count(*) as total
  from o join o f on f.fighter_id = o.fighter_id and f.rn = 1
  group by o.fighter_id, f.outcome
)
select fighter_id, kind, coalesce(first_break - 1, total)::int as count from g;

/** A club's numbers are the sums over its public members. */
create view public.v_club_stats with (security_invoker = true) as
select
  c.id as club_id, c.slug, c.name,
  count(f.id)::int as members,
  sum(r.wins)::int as wins, sum(r.losses)::int as losses, sum(r.draws)::int as draws,
  sum(r.ko)::int as ko, sum(r.sub)::int as sub, sum(r.dec)::int as dec,
  coalesce(round(sum(r.wins) * 100.0 / nullif(sum(r.wins + r.losses + r.draws), 0)), 0)::int as win_pct,
  coalesce(round(sum(r.ko) * 100.0 / nullif(sum(r.wins), 0)), 0)::int as ko_pct,
  array_agg(distinct f.country) as countries,
  array_agg(distinct f.coach_name) filter (where f.coach_name is not null) as coaches,
  array_agg(distinct f.sport) as sports
from public.clubs c
join public.v_fighters_public f on f.club_id = c.id
join public.v_fighter_records r on r.fighter_id = f.id
group by c.id, c.slug, c.name;

/** Rankings per sport and weight: at least 5 bouts, by win % then wins. */
create view public.v_rankings with (security_invoker = true) as
select
  f.id as fighter_id, f.slug, f.full_name, f.sport, f.weight, r.wins, r.losses, r.draws, r.win_pct,
  rank() over (partition by f.sport, f.weight order by r.win_pct desc, r.wins desc)::int as rank
from public.v_fighters_public f
join public.v_fighter_records r on r.fighter_id = f.id
where r.wins + r.losses + r.draws >= 5;

/** Each judge's total per bout. */
create view public.v_scorecard_totals with (security_invoker = true) as
select
  ja.bout_id, ja.seat, ja.official_id, o.full_name as judge,
  count(s.round)::int as rounds_scored,
  coalesce(sum(s.red), 0)::int as red,
  coalesce(sum(s.blue), 0)::int as blue
from public.judge_assignments ja
join public.officials o on o.id = ja.official_id
left join public.scorecards s on s.bout_id = ja.bout_id and s.official_id = ja.official_id
group by ja.bout_id, ja.seat, ja.official_id, o.full_name;

/** Each corner resolved to something to show: a fighter, an entrant, an open slot or nothing. */
create view public.v_bout_corners with (security_invoker = true) as
select
  bc.bout_id, bc.corner,
  case
    when bc.fighter_id is not null then 'fighter'
    when bc.entrant_name is not null then 'entrant'
    when bc.slot_label is not null then 'slot'
    else 'empty'
  end as kind,
  bc.fighter_id, f.slug as fighter_slug,
  coalesce(f.full_name, bc.entrant_name, bc.slot_label) as name,
  coalesce(f.country, bc.entrant_country) as country,
  bc.entrant_age,
  case when r.fighter_id is not null then r.wins || '-' || r.losses || '-' || r.draws end as record,
  bc.source_bout_id
from public.bout_corners bc
left join public.v_fighters_public f on f.id = bc.fighter_id
left join public.v_fighter_records r on r.fighter_id = bc.fighter_id;
