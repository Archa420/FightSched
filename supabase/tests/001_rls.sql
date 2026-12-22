-- Row level security per role. Runs on the seeded demo data inside a transaction that is rolled back.
--   pnpm exec supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

/* ---------- people and the things they own (created as postgres, no auth) ---------- */

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.lv'),
  ('00000000-0000-0000-0000-0000000000c1', 'coach-a@test.lv'),
  ('00000000-0000-0000-0000-0000000000c2', 'coach-b@test.lv'),
  ('00000000-0000-0000-0000-0000000000c9', 'pending@test.lv'),
  ('00000000-0000-0000-0000-0000000000e1', 'org-x@test.lv'),
  ('00000000-0000-0000-0000-0000000000e2', 'org-y@test.lv'),
  ('00000000-0000-0000-0000-0000000000d1', 'mod-x@test.lv');

-- Tērauds MMA belongs to org X (Baltic Fight Night), so org X approves its fighters.
update clubs set organization_id = (select id from organizations where slug = 'baltic-fight-night')
 where slug = 'terauds-mma';

insert into memberships (user_id, role, organization_id, club_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin', null, null, 'approved'),
  -- Coaches belong to the federation that approved them.
  ('00000000-0000-0000-0000-0000000000c1', 'coach', (select id from organizations where slug = 'baltic-fight-night'), null, 'approved'),
  ('00000000-0000-0000-0000-0000000000c2', 'coach', (select id from organizations where slug = 'ziemelu-rings'), null, 'approved'),
  ('00000000-0000-0000-0000-0000000000c9', 'coach', (select id from organizations where slug = 'baltic-fight-night'), null, 'pending'),
  ('00000000-0000-0000-0000-0000000000e1', 'organizer', (select id from organizations where slug = 'baltic-fight-night'), null, 'approved'),
  ('00000000-0000-0000-0000-0000000000e2', 'organizer', (select id from organizations where slug = 'ziemelu-rings'), null, 'approved'),
  ('00000000-0000-0000-0000-0000000000d1', 'moderator', (select id from organizations where slug = 'baltic-fight-night'), null, 'approved');

insert into event_staff (event_id, user_id)
values ((select id from events where slug = 'bfn14'), '00000000-0000-0000-0000-0000000000d1');

insert into events (slug, name, sport, type, starts_at, organization_id, status)
values ('bfn-draft', 'Melnraksts', 'mma', 'fight_night', '2027-03-01 19:00 Europe/Riga',
        (select id from organizations where slug = 'baltic-fight-night'), 'draft');

insert into fighters (slug, full_name, birth_date, gender, club_id, sport, status, coach_user_id)
values ('gaida', 'Gaidošs Cīkstonis', '2001-05-05', 'M', (select id from clubs where slug = 'terauds-mma'), 'mma', 'pending',
        '00000000-0000-0000-0000-0000000000c1');

-- Coach A coaches Ozols, who fights at lightweight. Registrations need an event still open.
update fighters set coach_user_id = '00000000-0000-0000-0000-0000000000c1', weight_kg = 70 where slug = 'ozols';
insert into fighter_weight_classes (fighter_id, weight_class_id)
select f.id, wc.id from fighters f, weight_classes wc
where f.slug = 'ozols' and wc.sport = 'mma' and wc.name = 'Vieglā';
insert into events (slug, name, sport, type, starts_at, organization_id, status)
values ('bfn-nakotne', 'Nākotnes vakars', 'mma', 'fight_night', now() + interval '30 days',
        (select id from organizations where slug = 'baltic-fight-night'), 'published');

/* ---------- anon: the public site ---------- */

set local role anon;
select is((select count(*)::int from events), 9, 'anon: sees the 8 demo events and the open test event, not the draft');
select is((select count(*)::int from v_fighters_public), 16, 'anon: sees the 16 approved fighters, not the pending one');
select throws_ok($$ select birth_date from fighters $$, '42501', null, 'anon: birth_date is not readable');
select is((select count(*)::int from v_fighter_records), 16, 'anon: records are public');
select ok((select age from v_fighters_public where slug = 'ozols') = 28, 'anon: sees age, computed from the birth date');
select throws_ok($$ insert into venues (name, city) values ('X', 'Y') $$, '42501', null, 'anon: cannot write');
select is((select count(*)::int from memberships), 0, 'anon: sees no memberships');
select is((select count(*)::int from registrations), 0, 'anon: sees no registrations');
select is((select count(*)::int from audit_log), 0, 'anon: sees no audit log');
select is((select count(*)::int from scorecards), 720, 'anon: sees the cards of public events');
reset role;

/* ---------- pending coach: nothing until approved ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c9","role":"authenticated"}';
select throws_ok(
  $$ insert into fighters (slug, full_name, birth_date, gender, club_id, sport)
     values ('x1', 'Jauns Cīkstonis', '2000-01-01', 'M', (select id from clubs where slug = 'terauds-mma'), 'mma') $$,
  '42501', null, 'pending coach: cannot add fighters');
select results_eq(
  $$ with u as (update memberships set status = 'approved' where user_id = auth.uid() returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'pending coach: cannot approve themselves');
reset role;

/* ---------- coach A ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select lives_ok(
  $$ insert into fighters (slug, full_name, birth_date, gender, club_id, sport, status)
     values ('jauns-a', 'Jānis Jaunais', '2002-02-02', 'M', (select id from clubs where slug = 'terauds-mma'), 'mma', 'approved') $$,
  'coach: adds a fighter');
select is((select status::text from fighters where slug = 'jauns-a'), 'pending', 'coach: a new fighter waits for approval, whatever was sent');
select is((select coach_user_id from fighters where slug = 'jauns-a'), '00000000-0000-0000-0000-0000000000c1'::uuid, 'coach: the new fighter is theirs');
select throws_ok(
  $$ insert into fighters (slug, full_name, birth_date, gender, club_id, sport)
     values ('dublikats', 'jānis jaunais', '2002-02-02', 'M', (select id from clubs where slug = 'terauds-mma'), 'mma') $$,
  '23505', null, 'coach: the same name + birth date + club is a duplicate (case and accents ignored)');
select lives_ok($$ update fighters set reach_cm = 185 where slug = 'ozols' $$, 'coach: edits own fighter');
select throws_ok($$ update fighters set status = 'approved' where slug = 'jauns-a' $$, '42501', null, 'coach: cannot approve own fighter');
select results_eq(
  $$ with u as (update fighters set reach_cm = 190 where slug = 'vaitkus' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'coach: cannot edit another coach''s fighter');
select ok(fighter_birth_date((select id from fighters where slug = 'ozols')) is not null, 'coach: reads own fighter''s birth date');
select ok(fighter_birth_date((select id from fighters where slug = 'vaitkus')) is null, 'coach: no birth date for other coaches'' fighters');
select ok(exists (select 1 from fighters where slug = 'gaida'), 'coach: sees own pending fighter');
select lives_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id)
     values ((select id from events where slug = 'bfn-nakotne'), (select id from fighters where slug = 'ozols'),
             (select id from weight_classes where sport = 'mma' and name = 'Vieglā')) $$,
  'coach: registers own fighter for a public event');
select throws_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id)
     values ((select id from events where slug = 'bfn-nakotne'), (select id from fighters where slug = 'vaitkus'),
             (select id from weight_classes where sport = 'mma' and name = 'Pusvidējā')) $$,
  '42501', null, 'coach: cannot register another coach''s fighter');
select throws_ok($$ update registrations set status = 'accepted' $$, '42501', null, 'coach: cannot accept own registration');
select is((select count(*)::int from events where slug = 'bfn-draft'), 0, 'coach: does not see drafts');
select is((select count(*)::int from audit_log), 0, 'coach: sees no audit log');
select throws_ok($$ select purge_demo_data() $$, '42501', null, 'coach: cannot purge demo data');
reset role;

/* ---------- coach B: other club's things stay hidden ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
select is((select count(*)::int from fighters where slug in ('gaida', 'jauns-a')), 0, 'other coach: does not see another coach''s pending fighters');
select is((select count(*)::int from registrations), 0, 'other coach: does not see another coach''s registrations');
reset role;

/* ---------- organizer Y: not responsible for Tērauds MMA or Baltic Fight Night ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select is((select count(*)::int from fighters where slug = 'gaida'), 0, 'organizer Y: does not see org X''s pending fighters');
select results_eq(
  $$ with u as (update events set name = 'Uzlauzts' where slug = 'bfn14' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'organizer Y: cannot edit org X''s event');
select is((select count(*)::int from events where slug = 'bfn-draft'), 0, 'organizer Y: does not see org X''s draft');
select is((select count(*)::int from registrations), 0, 'organizer Y: does not see org X''s registrations');
select results_eq(
  $$ with u as (update memberships set status = 'approved' where status = 'pending' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'organizer Y: cannot approve another federation''s coach');
select throws_ok(
  $$ insert into events (slug, name, sport, type, starts_at, organization_id)
     values ('svesh', 'Svešs', 'mma', 'fight_night', now(), (select id from organizations where slug = 'baltic-fight-night')) $$,
  '42501', null, 'organizer Y: cannot create events for org X');
select lives_ok(
  $$ insert into fighters (slug, full_name, birth_date, gender, club_id, sport)
     values ('ent-y', 'Organizatora Dalībnieks', '1999-09-09', 'M', (select id from clubs where slug = 'kaunas-combat'), 'boks') $$,
  'organizer: adds a fighter');
select is((select status::text from fighters where slug = 'ent-y'), 'approved', 'organizer: their fighter is approved at once');
reset role;

/* ---------- organizer X ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select ok(exists (select 1 from events where slug = 'bfn-draft'), 'organizer X: sees own draft');
select lives_ok($$ update fighters set status = 'approved' where slug = 'gaida' $$, 'organizer X: approves a fighter of a club in their organization');
select is((select status::text from fighters where slug = 'gaida'), 'approved', 'organizer X: the approval stuck');
select lives_ok($$ update events set tickets_text = 'no 25 €' where slug = 'bfn14' $$, 'organizer X: edits own event');
select lives_ok($$ update registrations set status = 'accepted' $$, 'organizer X: accepts a registration');
select ok((select decided_by from registrations limit 1) = '00000000-0000-0000-0000-0000000000e1', 'organizer X: the decision records who made it');
select ok((select count(*) from audit_log where event_id = (select id from events where slug = 'bfn14')) > 0, 'organizer X: reads own event''s history');
select lives_ok(
  $$ select decide_membership((select id from memberships where user_id = '00000000-0000-0000-0000-0000000000c9'), true) $$,
  'organizer X: approves a coach of their own federation');
select is((select status::text from memberships where user_id = '00000000-0000-0000-0000-0000000000c9'), 'approved',
  'organizer X: the coach is approved');
select throws_ok(
  $$ update memberships set role = 'organizer', club_id = null where user_id = '00000000-0000-0000-0000-0000000000c1' $$,
  '42501', null, 'organizer X: cannot change anything but a coach''s status');
select results_eq(
  $$ with u as (update memberships set status = 'approved' where role <> 'coach' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'organizer: cannot approve other accounts');
reset role;

/* ---------- moderator of Baltic Fight Night ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select lives_ok(
  $$ insert into scorecards (bout_id, official_id, round, red, blue)
     select b.id, ja.official_id, 1, 10, 9
     from bouts b join events e on e.id = b.event_id join judge_assignments ja on ja.bout_id = b.id
     where e.slug = 'bfn14' and b.position = 0 and ja.seat = 1 $$,
  'moderator: scores a bout of their event');
select throws_ok(
  $$ insert into scorecards (bout_id, official_id, round, red, blue)
     select b.id, ja.official_id, 1, 10, 9
     from bouts b join events e on e.id = b.event_id join judge_assignments ja on ja.bout_id = b.id
     where e.slug = 'zr7' and b.position = 0 and ja.seat = 1 $$,
  '42501', null, 'moderator: cannot score another organization''s event');
select results_eq(
  $$ with u as (update events set name = 'X' where slug = 'bfn14' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'moderator: cannot edit the event itself');
select results_eq(
  $$ with u as (update bouts set title = 'X' where event_id = (select id from events where slug = 'bfn14') returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'moderator: cannot edit the fight card');
reset role;

/* ---------- admin ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$ update memberships set status = 'approved' where status = 'pending' $$, 'admin: approves accounts');
select ok((select count(*) from audit_log) > 0, 'admin: reads the audit log');
select ok(fighter_birth_date((select id from fighters where slug = 'vaitkus')) is not null, 'admin: reads any birth date');
select ok(exists (select 1 from events where slug = 'bfn-draft'), 'admin: sees drafts');
reset role;

select * from finish();
rollback;
