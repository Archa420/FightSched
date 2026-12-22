-- Card builder: save, reorder and delete bouts; only the event's federation may, even by API.
--   pnpm exec supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

/* ---------- setup, as postgres ---------- */

insert into organizations (id, slug, name, kind, status) values
  ('00000000-0000-0000-0000-00000000f001', 'test-fed', 'Testa federācija', 'federation', 'approved'),
  ('00000000-0000-0000-0000-00000000f002', 'cita-fed', 'Cita federācija', 'federation', 'approved');
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f1', 'fed@test.lv', now()),
  ('00000000-0000-0000-0000-0000000000f2', 'cita@test.lv', now()),
  ('00000000-0000-0000-0000-0000000000c1', 'coach@test.lv', now());
insert into memberships (user_id, role, organization_id, status) values
  ('00000000-0000-0000-0000-0000000000f1', 'organizer', '00000000-0000-0000-0000-00000000f001', 'approved'),
  ('00000000-0000-0000-0000-0000000000f2', 'organizer', '00000000-0000-0000-0000-00000000f002', 'approved'),
  ('00000000-0000-0000-0000-0000000000c1', 'coach', '00000000-0000-0000-0000-00000000f001', 'approved');

insert into events (id, slug, name, sport, type, starts_at, organization_id, status) values
  ('00000000-0000-0000-0000-0000000e0001', 'be-draft', 'Melnraksta vakars', 'mma', 'fight_night',
   now() + interval '10 days', '00000000-0000-0000-0000-00000000f001', 'draft');
insert into officials (id, full_name, organization_id) values
  ('00000000-0000-0000-0000-00000000a001', 'Tiesnesis Viens', '00000000-0000-0000-0000-00000000f001'),
  ('00000000-0000-0000-0000-00000000a002', 'Tiesnesis Divi', '00000000-0000-0000-0000-00000000f001'),
  ('00000000-0000-0000-0000-00000000a003', 'Tiesnesis Trīs', '00000000-0000-0000-0000-00000000f001');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated, anon;

/* ---------- the event's federation builds the card ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

-- What the panel does: create a draft and read it back in one statement.
select lives_ok(
  $$ insert into events (slug, name, sport, type, starts_at, organization_id, status)
     values ('be-new-draft', 'Jauns melnraksts', 'mma', 'fight_night', now() + interval '5 days',
             '00000000-0000-0000-0000-00000000f001', 'draft')
     returning id, status $$,
  'federation: insert ... returning sees the new draft event');

insert into ids select 'b1', save_bout('00000000-0000-0000-0000-0000000e0001', null, jsonb_build_object(
  'weight_class_id', (select id from weight_classes where sport = 'mma' and name = 'Vieglā'),
  'rounds', 3, 'round_minutes', 5, 'is_main_event', true,
  'red', jsonb_build_object('fighter_id', (select id from fighters where slug = 'ozols')),
  'blue', jsonb_build_object('fighter_id', (select id from fighters where slug = 'liepins')),
  'judges', jsonb_build_array('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a002',
                              '00000000-0000-0000-0000-00000000a003')));
insert into ids select 'b2', save_bout('00000000-0000-0000-0000-0000000e0001', null, jsonb_build_object(
  'rounds', 3, 'round_minutes', 5, 'weight_label', '77 kg',
  'red', jsonb_build_object('entrant_name', 'Viesis Ārzemnieks', 'entrant_country', 'ee')));
insert into ids select 'b3', save_bout('00000000-0000-0000-0000-0000000e0001', null, jsonb_build_object(
  'rounds', 3, 'round_minutes', 5,
  'red', jsonb_build_object('fighter_id', (select id from fighters where slug = 'vaitkus'))));

select results_eq(
  $$ select position from bouts where event_id = '00000000-0000-0000-0000-0000000e0001' order by position $$,
  array[0, 1, 2], 'federation: new bouts go to the end');
select is((select weight_label from bouts where id = (select v from ids where k = 'b1')), 'Vieglā',
  'federation: the label comes from the weight class');
select is((select count(*)::int from bout_corners where bout_id = (select v from ids where k = 'b1')), 2,
  'federation: both corners saved');
select is((select entrant_country::text from bout_corners where bout_id = (select v from ids where k = 'b2')), 'EE',
  'federation: a guest with a country');
select is((select count(*)::int from bout_corners where bout_id = (select v from ids where k = 'b2') and corner = 'blue'), 0,
  'federation: an open corner has no row');
select is((select count(*)::int from judge_assignments where bout_id = (select v from ids where k = 'b1')), 3,
  'federation: three judges by seat');

select ok(array_to_string(bout_corner_check('00000000-0000-0000-0000-0000000e0001', (select v from ids where k = 'b3'),
  (select id from fighters where slug = 'ozols'), null), ' ') like '%jau ir 1. cīņā%',
  'check: warns that the fighter is already in another bout');

select throws_ok(
  $$ select save_bout('00000000-0000-0000-0000-0000000e0001', null, jsonb_build_object('rounds', 3, 'round_minutes', 5,
       'red', jsonb_build_object('fighter_id', (select id from fighters where slug = 'ozols')),
       'blue', jsonb_build_object('fighter_id', (select id from fighters where slug = 'ozols')))) $$,
  '23514', 'Viens cīkstonis nevar būt abos stūros', 'federation: one fighter in both corners is refused');
select throws_ok(
  $$ select save_bout('00000000-0000-0000-0000-0000000e0001', null, jsonb_build_object('rounds', 3, 'round_minutes', 5,
       'judges', jsonb_build_array('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a001'))) $$,
  '23514', null, 'federation: one judge in two seats is refused');

select lives_ok($$ select copy_judges('00000000-0000-0000-0000-0000000e0001', (select v from ids where k = 'b1')) $$,
  'federation: the same judges for every bout');
select is((select count(*)::int from judge_assignments ja join bouts b on b.id = ja.bout_id
           where b.event_id = '00000000-0000-0000-0000-0000000e0001'), 9, 'federation: 3 bouts × 3 judges');

select lives_ok($$ select reorder_bouts('00000000-0000-0000-0000-0000000e0001',
  array[(select v from ids where k = 'b3'), (select v from ids where k = 'b1'), (select v from ids where k = 'b2')]) $$,
  'federation: reorders the bouts');
select results_eq(
  $$ select k from ids join bouts b on b.id = ids.v order by b.position $$,
  array['b3', 'b1', 'b2'], 'federation: the new order is saved');
select throws_ok($$ select reorder_bouts('00000000-0000-0000-0000-0000000e0001', array[(select v from ids where k = 'b3')]) $$,
  '23514', null, 'federation: a partial order is refused');

select lives_ok($$ select delete_bout((select v from ids where k = 'b3')) $$, 'federation: deletes a scheduled bout');
select results_eq(
  $$ select position from bouts where event_id = '00000000-0000-0000-0000-0000000e0001' order by position $$,
  array[0, 1], 'federation: positions close the gap');
select is((select count(*)::int from bouts where event_id = '00000000-0000-0000-0000-0000000e0001'), 2,
  'federation: sees its draft bouts');
reset role;

/* ---------- a draft stays hidden ---------- */

set local role anon;
set local request.jwt.claims = '';
select is((select count(*)::int from bouts where event_id = '00000000-0000-0000-0000-0000000e0001'), 0,
  'anon: draft bouts are hidden');
select throws_ok($$ select save_bout('00000000-0000-0000-0000-0000000e0001', null, '{"rounds":3,"round_minutes":5}') $$,
  '42501', null, 'anon: cannot call save_bout');
reset role;

/* ---------- other federation and a coach: refused, by RPC and by direct writes ---------- */

update events set status = 'published' where id = '00000000-0000-0000-0000-0000000e0001';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select throws_ok($$ select save_bout('00000000-0000-0000-0000-0000000e0001', (select v from ids where k = 'b1'),
  '{"rounds":5,"round_minutes":5}') $$, '42501', null, 'other federation: cannot save a bout');
select throws_ok($$ select reorder_bouts('00000000-0000-0000-0000-0000000e0001',
  array[(select v from ids where k = 'b2'), (select v from ids where k = 'b1')]) $$, '42501', null,
  'other federation: cannot reorder');
select throws_ok($$ select delete_bout((select v from ids where k = 'b1')) $$, '42501', null,
  'other federation: cannot delete');
select results_eq(
  $$ with u as (update bouts set rounds = 5 where event_id = '00000000-0000-0000-0000-0000000e0001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'other federation: a direct update changes nothing');
select throws_ok($$ insert into judge_assignments (bout_id, seat, official_id)
  values ((select v from ids where k = 'b2'), 1, '00000000-0000-0000-0000-00000000a001') $$, '42501', null,
  'other federation: cannot add judges directly');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$ select save_bout('00000000-0000-0000-0000-0000000e0001', null, '{"rounds":3,"round_minutes":5}') $$,
  '42501', null, 'coach: cannot add a bout');
select results_eq(
  $$ with d as (delete from bout_corners where bout_id = (select v from ids where k = 'b1') returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'coach: a direct delete of a corner changes nothing');
select is((select count(*)::int from bouts where event_id = '00000000-0000-0000-0000-0000000e0001'), 2,
  'coach: sees the published bouts');
reset role;

/* ---------- a live bout is locked; a corner change frees its registration ---------- */

update bouts set status = 'live' where id = (select v from ids where k = 'b1');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select throws_ok($$ select delete_bout((select v from ids where k = 'b1')) $$, '23514', null,
  'federation: a live bout cannot be deleted');
select throws_ok($$ select save_bout('00000000-0000-0000-0000-0000000e0001', (select v from ids where k = 'b1'),
  '{"rounds":3,"round_minutes":5}') $$, '23514', null, 'federation: a live bout cannot be changed');
reset role;

-- An accepted registration for the blue corner of bout 2; replacing that corner releases it.
-- Set up without the triggers: the registration checks are tested in 004.
set local request.jwt.claims = '';
set local session_replication_role = replica;
insert into registrations (event_id, fighter_id, weight_class_id, bout_id, corner, status)
values ('00000000-0000-0000-0000-0000000e0001', (select id from fighters where slug = 'vaitkus'),
        (select id from weight_classes where sport = 'mma' and name = 'Pusvidējā'),
        (select v from ids where k = 'b2'), 'blue', 'accepted');
insert into bout_corners (bout_id, corner, fighter_id)
values ((select v from ids where k = 'b2'), 'blue', (select id from fighters where slug = 'vaitkus'));
set local session_replication_role = origin;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok($$ select save_bout('00000000-0000-0000-0000-0000000e0001', (select v from ids where k = 'b2'),
  jsonb_build_object('rounds', 3, 'round_minutes', 5,
    'red', jsonb_build_object('entrant_name', 'Viesis Ārzemnieks', 'entrant_country', 'EE'),
    'blue', jsonb_build_object('entrant_name', 'Cits viesis', 'entrant_country', 'LT'))) $$,
  'federation: replaces a corner that came from a registration');
select is((select bout_id from registrations where fighter_id = (select id from fighters where slug = 'vaitkus')
           and event_id = '00000000-0000-0000-0000-0000000e0001'), null,
  'federation: the registration stays a participant, without the bout');
reset role;

select * from finish();
rollback;
