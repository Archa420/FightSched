-- Live: running bouts, round cards, stoppages, decisions, moderators and the Realtime topics.
--   pnpm exec supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

/* ---------- setup, as postgres ---------- */

insert into organizations (id, slug, name, kind, status) values
  ('00000000-0000-0000-0000-00000000f001', 'live-fed', 'Tiešraides federācija', 'federation', 'approved');
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f1', 'fed@live.lv', now()),
  ('00000000-0000-0000-0000-0000000000d1', 'mod@live.lv', now()),
  ('00000000-0000-0000-0000-0000000000c1', 'coach@live.lv', now());
insert into memberships (user_id, role, organization_id, status) values
  ('00000000-0000-0000-0000-0000000000f1', 'organizer', '00000000-0000-0000-0000-00000000f001', 'approved'),
  ('00000000-0000-0000-0000-0000000000c1', 'coach', '00000000-0000-0000-0000-00000000f001', 'approved');

insert into events (id, slug, name, sport, type, starts_at, organization_id, status) values
  ('00000000-0000-0000-0000-0000000e0001', 'live-1', 'Tiešraides vakars', 'mma', 'fight_night', now(),
   '00000000-0000-0000-0000-00000000f001', 'published'),
  ('00000000-0000-0000-0000-0000000e0002', 'live-2', 'Cits vakars', 'mma', 'fight_night', now(),
   '00000000-0000-0000-0000-00000000f001', 'published');
insert into officials (id, full_name) values
  ('00000000-0000-0000-0000-00000000a001', 'Tiesnesis Viens'),
  ('00000000-0000-0000-0000-00000000a002', 'Tiesnesis Divi'),
  ('00000000-0000-0000-0000-00000000a003', 'Tiesnesis Trīs'),
  ('00000000-0000-0000-0000-00000000a009', 'Nav piesaistīts');

-- Bout 1 (decision), bout 2 (KO), and a bout in the other event; 3 × 5 min, three judges each.
insert into bouts (id, event_id, position, rounds, round_minutes) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000e0001', 0, 3, 5),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000e0001', 1, 3, 5),
  ('00000000-0000-0000-0000-0000000b0009', '00000000-0000-0000-0000-0000000e0002', 0, 3, 5);
insert into bout_corners (bout_id, corner, fighter_id) values
  ('00000000-0000-0000-0000-0000000b0001', 'red', (select id from fighters where slug = 'ozols')),
  ('00000000-0000-0000-0000-0000000b0001', 'blue', (select id from fighters where slug = 'liepins'));
insert into bout_corners (bout_id, corner, entrant_name, entrant_country) values
  ('00000000-0000-0000-0000-0000000b0002', 'red', 'Viesis Sarkanais', 'EE'),
  ('00000000-0000-0000-0000-0000000b0002', 'blue', 'Viesis Zilais', 'LT'),
  ('00000000-0000-0000-0000-0000000b0009', 'red', 'Cits Sarkanais', 'LV'),
  ('00000000-0000-0000-0000-0000000b0009', 'blue', 'Cits Zilais', 'LV');
insert into judge_assignments (bout_id, seat, official_id)
select b, s, ('00000000-0000-0000-0000-00000000a00' || s)::uuid
from unnest(array['00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000b0002',
                  '00000000-0000-0000-0000-0000000b0009']::uuid[]) b, generate_series(1, 3) s;

-- In public, not pg_temp, so the test roles can call it; the rollback removes it.
create function public.t_cards(r int, b int) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('official_id', '00000000-0000-0000-0000-00000000a001', 'red', r, 'blue', b),
    jsonb_build_object('official_id', '00000000-0000-0000-0000-00000000a002', 'red', r, 'blue', b),
    jsonb_build_object('official_id', '00000000-0000-0000-0000-00000000a003', 'red', r, 'blue', b))
$$;
grant execute on function public.t_cards(int, int) to authenticated, anon;

create temp table before (wins int, losses int);
insert into before select wins, losses from v_fighter_records
 where fighter_id = (select id from fighters where slug = 'ozols');

/* ---------- the federation invites a moderator for event 1 ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is(invite_moderator('00000000-0000-0000-0000-0000000e0001', 'MOD@live.lv'), 'added',
  'federation: an existing account becomes the moderator at once');
select is((select count(*)::int from event_moderators('00000000-0000-0000-0000-0000000e0001') where not pending), 1,
  'federation: sees the moderator');
select is(invite_moderator('00000000-0000-0000-0000-0000000e0001', 'jauns@live.lv'), 'invited',
  'federation: someone without an account gets an invite');
reset role;

select is((select count(*)::int from event_staff where user_id = '00000000-0000-0000-0000-0000000000d1'), 1,
  'invite: the moderator is on event 1 only');
select is((select status::text from memberships where user_id = '00000000-0000-0000-0000-0000000000d1'
           and role = 'moderator'), 'approved', 'invite: an approved moderator role');

-- An invite can't point at another organization's event.
insert into organizations (id, slug, name, kind, status) values
  ('00000000-0000-0000-0000-00000000f002', 'cita-live', 'Cita', 'federation', 'approved');
select throws_ok($$ insert into invites (email, role, organization_id, event_id)
  values ('x@live.lv', 'moderator', '00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000e0001') $$,
  '23514', null, 'invite: the event must be the organization''s');

/* ---------- the moderator runs bout 1 to a decision ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';

select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(10, 9)) $$,
  '23514', null, 'cards: not before the bout starts');
select lives_ok($$ select start_bout('00000000-0000-0000-0000-0000000b0001') $$, 'moderator: starts the bout');
select is((select status::text from events where id = '00000000-0000-0000-0000-0000000e0001'), 'live',
  'start: the event goes live');
select throws_ok($$ select start_bout('00000000-0000-0000-0000-0000000b0002') $$, '23505', null,
  'start: refused while another bout of the event is live');

select is(start_round('00000000-0000-0000-0000-0000000b0001'), 1, 'round 1 starts');
select throws_ok($$ select start_round('00000000-0000-0000-0000-0000000b0001') $$, '23514', null,
  'round: one at a time');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(10, 9)) $$,
  '23514', null, 'cards: not while the round is running');
select is(end_round('00000000-0000-0000-0000-0000000b0001'), 1, 'round 1 ends');
select ok((select clock_paused_ms <= 300000 and round_started_at is null from bouts
           where id = '00000000-0000-0000-0000-0000000b0001'), 'round: the clock stops, at most the round length');

select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(9, 9)) $$,
  '23514', null, 'cards: 9-9 is refused');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(11, 9)) $$,
  '23514', null, 'cards: 11-9 is refused');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 2, t_cards(10, 9)) $$,
  '23514', null, 'cards: a round still to come is refused');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 4, t_cards(10, 9)) $$,
  '23514', null, 'cards: round 4 of a three-round bout is refused');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1,
  t_cards(10, 9) - 2 || jsonb_build_array(jsonb_build_object('official_id', '00000000-0000-0000-0000-00000000a009', 'red', 10, 'blue', 9))) $$,
  '23514', 'Tiesnesis nav piesaistīts šai cīņai', 'cards: a judge not on the bout is refused');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(10, 9) - 2) $$,
  '23514', null, 'cards: every assigned judge at once');

select is(submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(10, 8)), 3, 'round 1 scored');
select is(submit_round_cards('00000000-0000-0000-0000-0000000b0001', 1, t_cards(10, 9)), 3,
  'round 1 sent again (corrected)');
select is((select count(*)::int from scorecards where bout_id = '00000000-0000-0000-0000-0000000b0001'), 3,
  'cards: sending again makes no duplicates');
select is((select sum(blue)::int from scorecards where bout_id = '00000000-0000-0000-0000-0000000b0001'), 27,
  'cards: the correction replaced the round');

select lives_ok($$ select start_round('00000000-0000-0000-0000-0000000b0001') $$, 'round 2: start round');
select lives_ok($$ select end_round('00000000-0000-0000-0000-0000000b0001') $$, 'round 2: end round');
select lives_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 2, t_cards(9, 10)) $$, 'round 2: submit round cards');
select lives_ok($$ select start_round('00000000-0000-0000-0000-0000000b0001') $$, 'round 3: start round');
select lives_ok($$ select end_round('00000000-0000-0000-0000-0000000b0001') $$, 'round 3: end round');
select lives_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0001', 3, t_cards(10, 9)) $$, 'round 3: submit round cards');
select throws_ok($$ select start_round('00000000-0000-0000-0000-0000000b0001') $$, '23514', null, 'no round 4');
select throws_ok($$ select finish_bout('00000000-0000-0000-0000-0000000b0001', 'red', 'DEC', 3, '5:00', '') $$,
  '42501', null, 'finish: a decision is never typed');
select is((select winner::text || ' | ' || detail from finish_by_decision('00000000-0000-0000-0000-0000000b0001')),
  'red | Vienbalsīgs lēmums (29-28, 29-28, 29-28)', 'decision: computed from the cards');
reset role;

select is((select wins - (select wins from before) from v_fighter_records
           where fighter_id = (select id from fighters where slug = 'ozols')), 1,
  'record: the winner has one more win, from the bout');

/* ---------- bout 2: KO in round 2 ---------- */

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select lives_ok($$ select start_bout('00000000-0000-0000-0000-0000000b0002') $$, 'bout 2: start bout');
select lives_ok($$ select start_round('00000000-0000-0000-0000-0000000b0002') $$, 'bout 2: start round');
select lives_ok($$ select end_round('00000000-0000-0000-0000-0000000b0002') $$, 'bout 2: end round');
select lives_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0002', 1, t_cards(10, 9)) $$, 'bout 2: submit round cards');
select lives_ok($$ select start_round('00000000-0000-0000-0000-0000000b0002') $$, 'bout 2: start round');
select throws_ok($$ select finish_bout('00000000-0000-0000-0000-0000000b0002', 'blue', 'KO', 3, '1:00', 'TKO') $$,
  '23514', null, 'finish: not in a round that has not started');
select throws_ok($$ select finish_bout('00000000-0000-0000-0000-0000000b0002', 'blue', 'KO', 2, '6:10', 'TKO') $$,
  '23514', null, 'finish: not later than the round''s length');
select lives_ok($$ select finish_bout('00000000-0000-0000-0000-0000000b0002', 'blue', 'KO', 2, '2:31', 'TKO (sitieni)') $$,
  'finish: KO in round 2');
select is((select method::text || ' ' || round || ' ' || time from results where bout_id = '00000000-0000-0000-0000-0000000b0002'),
  'KO 2 2:31', 'KO: method, round and time are kept');
select is((select status::text from bouts where id = '00000000-0000-0000-0000-0000000b0002'), 'finished', 'KO: bout finished');
select is((select max(round) from scorecards where bout_id = '00000000-0000-0000-0000-0000000b0002'), 1,
  'KO: round 2 and later are not scored');
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0002', 1, t_cards(10, 8)) $$,
  '23514', null, 'cards: locked once the bout has a result');

select lives_ok($$ select reopen_bout('00000000-0000-0000-0000-0000000b0002') $$, 'reopen: takes back the result');
select ok((select status = 'live' and current_round = 2 and round_started_at is null and clock_paused_ms = 151000
           from bouts where id = '00000000-0000-0000-0000-0000000b0002'), 'reopen: live again in round 2, clock paused at 2:31');
select lives_ok($$ select finish_bout('00000000-0000-0000-0000-0000000b0002', 'nc', null, 2, '2:31', 'Nejauša trauma') $$,
  'finish: no contest');
select lives_ok($$ select finish_event('00000000-0000-0000-0000-0000000e0001') $$, 'finish event');
select is((select status::text from events where id = '00000000-0000-0000-0000-0000000e0001'), 'finished', 'event finished');

/* ---------- the moderator only has event 1 ---------- */

select throws_ok($$ select start_bout('00000000-0000-0000-0000-0000000b0009') $$, '42501', null,
  'moderator: cannot run another event''s bout');
select results_eq(
  $$ with u as (update bouts set rounds = 5 where id = '00000000-0000-0000-0000-0000000b0009' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'moderator: cannot change another event directly');
select throws_ok($$ select save_bout('00000000-0000-0000-0000-0000000e0001', null, '{"rounds":3,"round_minutes":5}') $$,
  '42501', null, 'moderator: cannot build the card');
reset role;

/* ---------- coach and anon cannot score ---------- */

update bouts set status = 'live', current_round = 1 where id = '00000000-0000-0000-0000-0000000b0009';
update events set status = 'live' where id = '00000000-0000-0000-0000-0000000e0002';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0009', 1, t_cards(10, 9)) $$,
  '42501', null, 'coach: cannot submit cards');
select throws_ok($$ insert into scorecards (bout_id, official_id, round, red, blue)
  values ('00000000-0000-0000-0000-0000000b0009', '00000000-0000-0000-0000-00000000a001', 1, 10, 9) $$,
  '42501', null, 'coach: cannot write a card directly');
reset role;

set local role anon;
set local request.jwt.claims = '';
select throws_ok($$ select submit_round_cards('00000000-0000-0000-0000-0000000b0009', 1, '[]') $$,
  '42501', null, 'anon: cannot call submit_round_cards');
select throws_ok($$ select start_bout('00000000-0000-0000-0000-0000000b0009') $$, '42501', null, 'anon: cannot start a bout');
select ok(live_state('live-2') ->> 'version' is not null, 'anon: reads the public live state');
select ok((live_state('live-2') -> 'bouts' -> 0 ->> 'status') = 'live', 'live state: bout status');
select ok(live_state('nav-tada') is null, 'live state: nothing for an unknown event');
reset role;

/* ---------- Realtime: anyone may listen on event topics, nobody may send ---------- */

do $$
begin
  if to_regclass('realtime.messages') is null then
    perform set_config('test.realtime', 'off', true);
  else
    perform set_config('test.realtime', 'on', true);
  end if;
end $$;

set local role anon;
select case when current_setting('test.realtime') = 'on' then
  throws_ok($$ insert into realtime.messages (topic, extension, event, payload, private)
              values ('event:live-1', 'broadcast', 'changed', '{"fake": true}', true) $$,
            '42501', null, 'anon: cannot send on an event topic')
  else pass('anon: realtime not running here') end;
reset role;

select * from finish();
rollback;
