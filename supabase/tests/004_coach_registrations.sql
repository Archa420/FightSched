-- Coaches, federations and registrations: sign-up, invites, ownership, checks and decisions.
--   pnpm exec supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

/* ---------- age: one place, the same cases as tests/unit/lv.test.ts ---------- */

select is(private.age_on('2000-12-14', '2026-12-14'), 26, 'age: birthday today counts');
select is(private.age_on('2000-12-15', '2026-12-14'), 25, 'age: birthday tomorrow does not');
select is(private.age_on('2008-02-29', '2026-02-28'), 17, 'age: 29 February, not yet in a common year');
select is(private.age_on('2008-02-29', '2026-03-01'), 18, 'age: 29 February, from 1 March in a common year');
select is(private.sport_age('2009-12-31', '2027-01-01'), 18, 'sport age: by birth year, a fighter moves up on 1 January');
select is(private.sport_age('2009-01-01', '2026-12-31'), 17, 'sport age: the same for the whole year');
select is(private.riga_date('2026-12-13 22:30:00+00'), '2026-12-14'::date, 'Riga date: past midnight in Riga while UTC is still the day before');

/* ---------- setup, as postgres ---------- */

insert into organizations (id, slug, name, kind, status) values
  ('00000000-0000-0000-0000-00000000f001', 'test-fed', 'Testa federācija', 'federation', 'approved'),
  ('00000000-0000-0000-0000-00000000f002', 'cita-fed', 'Cita federācija', 'federation', 'approved'),
  ('00000000-0000-0000-0000-00000000f003', 'promoters', 'Promoters', 'promoter', 'approved');

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.lv', now()),
  ('00000000-0000-0000-0000-0000000000f1', 'fed@test.lv', now()),
  ('00000000-0000-0000-0000-0000000000f2', 'cita@test.lv', now());
insert into memberships (user_id, role, organization_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin', null, 'approved'),
  ('00000000-0000-0000-0000-0000000000f1', 'organizer', '00000000-0000-0000-0000-00000000f001', 'approved'),
  ('00000000-0000-0000-0000-0000000000f2', 'organizer', '00000000-0000-0000-0000-00000000f002', 'approved');

insert into age_groups (id, sport, organization_id, code, name, min_age, max_age) values
  ('00000000-0000-0000-0000-0000000a6e01', 'mma', '00000000-0000-0000-0000-00000000f001', 'J', 'Juniori', 15, 17);

-- An open event: juniors only, lightweight and welterweight only.
insert into events (id, slug, name, sport, type, starts_at, organization_id, status, age_group_id) values
  ('00000000-0000-0000-0000-0000000e0001', 'tf-open', 'Testa vakars', 'mma', 'fight_night',
   now() + interval '20 days', '00000000-0000-0000-0000-00000000f001', 'published', '00000000-0000-0000-0000-0000000a6e01');
insert into event_weight_classes (event_id, weight_class_id)
select '00000000-0000-0000-0000-0000000e0001', id from weight_classes
where sport = 'mma' and name in ('Vieglā', 'Pusvidējā');

-- One bout: red is taken, blue is open.
insert into bouts (id, event_id, position, weight_label, rounds, round_minutes) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000e0001', 0, '70 kg', 3, 5);
insert into bout_corners (bout_id, corner, fighter_id)
values ('00000000-0000-0000-0000-0000000b0001', 'red', (select id from fighters where slug = 'ozols'));

/* ---------- sign-up ---------- */

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'coach-a@test.lv', now(),
   '{"full_name": "Anna Trenere", "role": "coach", "organization_id": "00000000-0000-0000-0000-00000000f001"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'coach-b@test.lv', now(),
   '{"full_name": "Bruno Treneris", "role": "coach", "organization_id": "00000000-0000-0000-0000-00000000f001"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'hacker@test.lv', now(),
   '{"full_name": "Viltnieks", "role": "organizer", "organization_id": "00000000-0000-0000-0000-00000000f001"}'),
  ('00000000-0000-0000-0000-0000000000c4', 'promo@test.lv', now(),
   '{"full_name": "Ne federācija", "role": "coach", "organization_id": "00000000-0000-0000-0000-00000000f003"}');

select is((select full_name from profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'Anna Trenere', 'sign-up: makes a profile');
select is(
  (select status::text from memberships where user_id = '00000000-0000-0000-0000-0000000000c1' and role = 'coach'),
  'pending', 'sign-up: a coach waits for their federation');
select is((select count(*)::int from memberships where user_id = '00000000-0000-0000-0000-0000000000c3'), 0,
  'sign-up: asking for another role gives nothing');
select is((select count(*)::int from memberships where user_id = '00000000-0000-0000-0000-0000000000c4'), 0,
  'sign-up: only a federation can take coaches');

/* ---------- invites: federation admins are invited ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok(
  $$ insert into invites (email, role, organization_id)
     values ('Jauna.Fed@test.lv', 'organizer', '00000000-0000-0000-0000-00000000f002') $$,
  'admin: invites a federation admin');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select throws_ok(
  $$ insert into invites (email, role, organization_id)
     values ('draugs@test.lv', 'organizer', '00000000-0000-0000-0000-00000000f001') $$,
  '42501', null, 'federation admin: cannot invite more admins');
reset role;

set local request.jwt.claims = '';
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f9', 'jauna.fed@test.lv', '{"full_name": "Jaunā Admine"}');
select is((select count(*)::int from memberships where user_id = '00000000-0000-0000-0000-0000000000f9'), 0,
  'invite: an unconfirmed email gets nothing');
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000f9';
select is(
  (select status::text from memberships where user_id = '00000000-0000-0000-0000-0000000000f9' and role = 'organizer'),
  'approved', 'invite: confirming the email makes them an approved federation admin');
select ok((select used_at is not null from invites where email = 'jauna.fed@test.lv'), 'invite: used once');

/* ---------- pending coach can do nothing; their federation approves ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok(
  $$ insert into fighters (first_name, last_name, full_name, birth_date, gender, club_id, sport)
     values ('X', 'Y', 'X Y', '2009-01-01', 'M', (select id from clubs where slug = 'terauds-mma'), 'mma') $$,
  '42501', null, 'pending coach: cannot add fighters');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select throws_ok(
  $$ select decide_membership((select id from memberships where user_id = '00000000-0000-0000-0000-0000000000c1'), true) $$,
  'P0002', null, 'other federation: cannot approve the coach');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select count(*)::int from memberships where role = 'coach' and status = 'pending'), 2,
  'federation: sees its pending coaches');
select lives_ok(
  $$ select decide_membership(id, true) from memberships where role = 'coach' and status = 'pending' $$,
  'federation: approves its coaches');
reset role;

/* ---------- coach A: fighters, clubs, weight classes ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

select lives_ok(
  $$ insert into clubs (name, organization_id, status)
     values ('Annas Cīņu Klubs', '00000000-0000-0000-0000-00000000f001', 'approved') $$,
  'coach: adds a new club to their federation');
select is((select status::text from clubs where name = 'Annas Cīņu Klubs'), 'pending', 'coach: the new club waits for the federation');
select is((select slug from clubs where name = 'Annas Cīņu Klubs'), 'annas-cinu-klubs', 'coach: the club gets a slug');
insert into clubs (name, organization_id) values ('Rezerves klubs', '00000000-0000-0000-0000-00000000f001');
select throws_ok(
  $$ insert into clubs (name, organization_id) values ('Svešais', '00000000-0000-0000-0000-00000000f002') $$,
  '42501', null, 'coach: cannot add clubs to another federation');

select lives_ok(
  $$ insert into fighters (first_name, last_name, full_name, birth_date, gender, club_id, sport, weight_kg, level, prior_w)
     values ('Jānis', 'Bērziņš', '-', '1999-04-04', 'M', (select id from clubs where name = 'Annas Cīņu Klubs'),
             'mma', 72, 'amateur', 9) $$,
  'coach: adds a fighter in the new club');
select is((select full_name from fighters where slug = 'janis-berzins'), 'Jānis Bērziņš', 'coach: full name and slug from first and last name');
select is((select status::text || '/' || prior_w || '/' || coach_name from fighters where slug = 'janis-berzins'),
  'pending/0/Anna Trenere', 'coach: not public, record starts at zero, coach name from the profile');
select ok((select age from v_fighters_public where slug = 'janis-berzins') is null, 'coach: a pending fighter is not in the public view');
-- What the panel does: insert and read the new row back in one statement.
select lives_ok(
  $$ insert into fighters (first_name, last_name, full_name, birth_date, gender, club_id, sport)
     values ('Pēteris', 'Atpakaļ', '-', '2001-02-03', 'M', (select id from clubs where name = 'Annas Cīņu Klubs'), 'mma')
     returning id, status $$,
  'coach: insert ... returning sees the new pending fighter');

select lives_ok(
  $$ insert into fighter_weight_classes (fighter_id, weight_class_id)
     select (select id from fighters where slug = 'janis-berzins'), id from weight_classes
     where sport = 'mma' and name in ('Vieglā', 'Spalvas') $$,
  'coach: the fighter fights in two weight classes');
select throws_ok(
  $$ insert into fighter_weight_classes (fighter_id, weight_class_id)
     select (select id from fighters where slug = 'janis-berzins'), id from weight_classes where sport = 'boks' limit 1 $$,
  '23514', null, 'coach: a weight class of another sport is refused');
select throws_ok($$ update fighters set prior_w = 5 where slug = 'janis-berzins' $$, '42501', null,
  'coach: cannot type a record');

/* ---------- registrations: checks and warnings ---------- */

select is(
  registration_check((select id from fighters where slug = 'janis-berzins'), '00000000-0000-0000-0000-0000000e0001'::uuid,
                     (select id from weight_classes where sport = 'mma' and name = 'Spalvas')),
  jsonb_build_object(
    'blocking', '[]'::jsonb,
    'warnings', jsonb_build_array(
      'Kategorija „Spalvas” šajā pasākumā nav paredzēta',
      'Sporta vecums ' || (extract(year from now() + interval '20 days')::int - 1999) || ', bet grupā „Juniori” ne vairāk kā 17',
      'Svars 72 kg pārsniedz limitu 65,8 kg')),
  'check: wrong class, too old and too heavy are warnings, not blocks');
select throws_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id)
     values ((select id from events where slug = 'tf-open'), (select id from fighters where slug = 'janis-berzins'),
             (select id from weight_classes where sport = 'mma' and name = 'Vidējā')) $$,
  '23514', null, 'register: a weight class the fighter does not fight in is refused');
select throws_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id)
     values ((select id from events where slug = 'bfn13'), (select id from fighters where slug = 'janis-berzins'),
             (select id from weight_classes where sport = 'mma' and name = 'Vieglā')) $$,
  '23514', null, 'register: a finished event is closed');
select throws_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id)
     values ((select id from events where slug = 'zr7'), (select id from fighters where slug = 'janis-berzins'),
             (select id from weight_classes where sport = 'mma' and name = 'Vieglā')) $$,
  '23514', null, 'register: another sport is refused');
select throws_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id, bout_id, corner)
     values ('00000000-0000-0000-0000-0000000e0001', (select id from fighters where slug = 'janis-berzins'),
             (select id from weight_classes where sport = 'mma' and name = 'Vieglā'), '00000000-0000-0000-0000-0000000b0001', 'red') $$,
  '23514', null, 'register: a taken corner is refused');
select lives_ok(
  $$ insert into registrations (event_id, fighter_id, weight_class_id, bout_id, corner, status)
     values ('00000000-0000-0000-0000-0000000e0001', (select id from fighters where slug = 'janis-berzins'),
             (select id from weight_classes where sport = 'mma' and name = 'Vieglā'), '00000000-0000-0000-0000-0000000b0001', 'blue',
             'accepted') $$,
  'register: the open corner of a bout');
select is(
  (select status::text || ' ' || array_to_string(warnings, '; ') from registrations where bout_id = '00000000-0000-0000-0000-0000000b0001'),
  'pending Sporta vecums ' || (extract(year from now() + interval '20 days')::int - 1999) || ', bet grupā „Juniori” ne vairāk kā 17; Svars 72 kg pārsniedz limitu 70,3 kg',
  'register: pending whatever was sent, with the warnings saved');
select ok((select coach_user_id = auth.uid() from registrations limit 1), 'register: the registration is the coach''s');
select throws_ok(
  $$ update registrations set weight_class_id = (select id from weight_classes where sport = 'mma' and name = 'Spalvas') $$,
  '42501', null, 'coach: cannot change a registration');
reset role;

/* ---------- coach B: same federation, still sees nothing of A's ---------- */

select set_config('test.fighter_a', (select id::text from fighters where slug = 'janis-berzins'), true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
select is((select count(*)::int from fighters where slug = 'janis-berzins'), 0, 'other coach: does not see the fighter');
select is((select count(*)::int from registrations), 0, 'other coach: does not see the registration');
select results_eq(
  $$ with u as (update fighters set weight_kg = 60 where slug = 'janis-berzins' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'other coach: cannot edit the fighter');
select throws_ok(
  $$ insert into fighter_weight_classes (fighter_id, weight_class_id)
     select current_setting('test.fighter_a')::uuid, id from weight_classes where sport = 'mma' and name = 'Smagā' $$,
  '42501', null, 'other coach: cannot add a weight class to the fighter');
select throws_ok(
  $$ select registration_check((select id from fighters where slug = 'ozols'), '00000000-0000-0000-0000-0000000e0001'::uuid) $$,
  '42501', null, 'other coach: cannot run checks on someone else''s fighter');
reset role;

/* ---------- other federation: not their event ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select count(*)::int from registrations), 0, 'other federation: does not see the registration');
select throws_ok($$ select decide_registration((select id from registrations limit 1), true) $$, 'P0002', null,
  'other federation: cannot decide it');
reset role;

/* ---------- the event's federation decides ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select count(*)::int from registrations where status = 'pending'), 1, 'federation: sees the pending registration');
select ok(fighter_birth_date((select id from fighters where slug = 'janis-berzins')) = '1999-04-04', 'federation: can check the birth date');
select is((select full_name from profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'Anna Trenere', 'federation: sees who the coach is');
select throws_ok($$ select decide_registration((select id from registrations limit 1), false, '  ') $$, '22023', null,
  'federation: declining needs a reason');
select lives_ok($$ select decide_registration((select id from registrations limit 1), true) $$, 'federation: accepts');
select is(
  (select fighter_id from bout_corners where bout_id = '00000000-0000-0000-0000-0000000b0001' and corner = 'blue'),
  (select id from fighters where slug = 'janis-berzins'), 'accept: the fighter is in the blue corner');
select is((select status::text from fighters where slug = 'janis-berzins'), 'approved', 'accept: the fighter is public now');
select ok((select decided_by = auth.uid() from registrations limit 1), 'accept: records who decided');
select throws_ok($$ select decide_registration((select id from registrations limit 1), false, 'Par vēlu') $$, '22023', null,
  'federation: a decided registration stays decided');
select is((select status::text from clubs where name = 'Annas Cīņu Klubs'), 'approved',
  'accept: the fighter''s new club is approved too, so the fighter shows publicly');
select lives_ok($$ select decide_club(id, true) from clubs where name = 'Rezerves klubs' $$, 'federation: approves a coach''s club');
select is((select status::text from clubs where name = 'Rezerves klubs'), 'approved', 'federation: the club is approved');
reset role;

set local role anon;
select ok((select age from v_fighters_public where slug = 'janis-berzins') is not null, 'anon: the accepted fighter is public, with age');
select throws_ok($$ select weight_kg, birth_date from fighters $$, '42501', null, 'anon: still no birth date');
reset role;

/* ---------- decline with a reason; withdraw ---------- */

set local request.jwt.claims = '';
insert into events (id, slug, name, sport, type, starts_at, organization_id, status)
values ('00000000-0000-0000-0000-0000000e0002', 'tf-2', 'Otrais vakars', 'mma', 'fight_night', now() + interval '40 days',
        '00000000-0000-0000-0000-00000000f001', 'published');
insert into events (id, slug, name, sport, type, starts_at, organization_id, status)
values ('00000000-0000-0000-0000-0000000e0003', 'tf-3', 'Trešais vakars', 'mma', 'fight_night', now() + interval '50 days',
        '00000000-0000-0000-0000-00000000f001', 'published');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
insert into registrations (event_id, fighter_id, weight_class_id)
values ('00000000-0000-0000-0000-0000000e0002', (select id from fighters where slug = 'janis-berzins'),
        (select id from weight_classes where sport = 'mma' and name = 'Vieglā')),
       ('00000000-0000-0000-0000-0000000e0003', (select id from fighters where slug = 'janis-berzins'),
        (select id from weight_classes where sport = 'mma' and name = 'Vieglā'));
select lives_ok($$ update registrations set status = 'withdrawn' where event_id = '00000000-0000-0000-0000-0000000e0003' $$,
  'coach: withdraws a pending registration');
select throws_ok($$ update registrations set status = 'withdrawn' where bout_id is not null $$, '42501', null,
  'coach: cannot withdraw an accepted one');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok(
  $$ select decide_registration(id, false, 'Pārāk smags') from registrations where event_id = '00000000-0000-0000-0000-0000000e0002' $$,
  'federation: declines with a reason');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is(
  (select status::text || ': ' || reason from registrations where event_id = '00000000-0000-0000-0000-0000000e0002'),
  'declined: Pārāk smags', 'coach: sees the decision and the reason');
reset role;

select * from finish();
rollback;
