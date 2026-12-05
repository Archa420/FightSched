-- Ten-point must, judges, stoppages and computed decisions.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- A 3 × 3 min bout in a new event, with three judges.
insert into events (id, slug, name, sport, type, starts_at, organization_id, status)
values ('00000000-0000-0000-0000-00000000e000', 'test-ev', 'Tests', 'boks', 'fight_night', now(),
        (select id from organizations where slug = 'ziemelu-rings'), 'published');
insert into officials (id, full_name) values
  ('00000000-0000-0000-0000-000000000001', 'Tiesnesis Viens'),
  ('00000000-0000-0000-0000-000000000002', 'Tiesnesis Divi'),
  ('00000000-0000-0000-0000-000000000003', 'Tiesnesis Trīs'),
  ('00000000-0000-0000-0000-000000000009', 'Nav piesaistīts');

create function pg_temp.new_bout(n int) returns uuid language sql as $$
  with b as (
    insert into bouts (event_id, position, rounds, round_minutes)
    values ('00000000-0000-0000-0000-00000000e000', n, 3, 3) returning id
  ), j as (
    insert into judge_assignments (bout_id, seat, official_id)
    select b.id, s, ('00000000-0000-0000-0000-00000000000' || s)::uuid from b, generate_series(1, 3) s
  )
  select id from b
$$;
/** Score all three rounds for all three judges: cards[judge][round] = [red, blue]. */
create function pg_temp.score(bout uuid, cards int[][][]) returns void language sql as $$
  insert into scorecards (bout_id, official_id, round, red, blue)
  select bout, ('00000000-0000-0000-0000-00000000000' || j)::uuid, r, cards[j][r][1], cards[j][r][2]
  from generate_series(1, 3) j, generate_series(1, 3) r
$$;

select pg_temp.new_bout(0) as b \gset

/* ---------- ten-point must ---------- */

select lives_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000001', 1, 10, 9) $$, :'b'), '10-9 is accepted');
select lives_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000002', 1, 10, 8) $$, :'b'), '10-8 is accepted');
select lives_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000003', 1, 10, 10) $$, :'b'), '10-10 is accepted');
select throws_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000001', 2, 9, 9) $$, :'b'), '23514', null, '9-9 is rejected');
select throws_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000001', 2, 11, 9) $$, :'b'), '23514', null, '11-9 is rejected');
select throws_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000001', 2, 10, 6) $$, :'b'), '23514', null, '10-6 is rejected');
select throws_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000001', 4, 10, 9) $$, :'b'), '23514', null, 'round 4 of 3 is rejected');
select throws_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000009', 1, 10, 9) $$, :'b'), '23514', null, 'a judge not assigned to the bout is rejected');

/* ---------- stoppage ends the scoring ---------- */

select lives_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000001', 2, 10, 9) $$, :'b'), 'round 2 scored before the stoppage');
select lives_ok(format($$ insert into results (bout_id, winner, method, detail, round, time) values (%L, 'red', 'KO', 'KO', 2, '1:10') $$, :'b'), 'KO in round 2');
select is((select count(*)::int from scorecards where bout_id = :'b' and round >= 2), 0, 'cards from the stoppage round on are removed');
select is((select status::text from bouts where id = :'b'), 'finished', 'a result finishes the bout');
select throws_ok(format($$ insert into scorecards values (%L, '00000000-0000-0000-0000-000000000002', 3, 10, 9) $$, :'b'), '23514', null, 'no scores after a stoppage');
select throws_ok(format($$ insert into results (bout_id, winner, method, round, time) values (%L, 'red', 'KO', 1, '3:01') on conflict (bout_id) do update set time = excluded.time $$, :'b'), '23514', null, 'a time past the round length is rejected');

/* ---------- decisions are computed ---------- */

select pg_temp.new_bout(1) as u \gset
select pg_temp.score(:'u', array[[[10,9],[10,9],[10,9]], [[10,9],[10,9],[9,10]], [[10,9],[9,10],[10,9]]]);
select is((select winner::text || ' | ' || detail from finish_by_decision(:'u')),
  'red | Vienbalsīgs lēmums (30-27, 29-28, 29-28)', 'unanimous decision');
select is((select time from results where bout_id = :'u'), '3:00', 'a decision ends at the final bell');

select pg_temp.new_bout(2) as s \gset
select pg_temp.score(:'s', array[[[9,10],[9,10],[10,9]], [[10,9],[10,9],[9,10]], [[9,10],[9,10],[9,10]]]);
select is((select winner::text || ' | ' || detail from finish_by_decision(:'s')),
  'blue | Dalīts lēmums (28-29, 29-28, 27-30)', 'split decision');

select pg_temp.new_bout(3) as m \gset
select pg_temp.score(:'m', array[[[10,9],[10,9],[10,9]], [[10,9],[9,10],[10,10]], [[10,9],[10,9],[9,10]]]);
select is((select winner::text || ' | ' || detail from finish_by_decision(:'m')),
  'red | Dalīts lēmums (30-27, 29-29, 29-28)', 'majority decision (one card even) reads as split, like the demo data');

select pg_temp.new_bout(4) as d \gset
select pg_temp.score(:'d', array[[[10,9],[10,9],[9,10]], [[9,10],[9,10],[10,9]], [[10,10],[10,9],[9,10]]]);
select is((select winner::text || ' | ' || detail from finish_by_decision(:'d')),
  'draw | Neizšķirts (29-28, 28-29, 29-29)', 'draw');

select pg_temp.new_bout(5) as i \gset
insert into scorecards values (:'i', '00000000-0000-0000-0000-000000000001', 1, 10, 9);
select throws_ok(format($$ select finish_by_decision(%L) $$, :'i'), '23514', null, 'incomplete cards: no decision');

/* ---------- app users can't type a decision ---------- */

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e2', 'org-y@test.lv');
insert into memberships (user_id, role, organization_id, status)
values ('00000000-0000-0000-0000-0000000000e2', 'organizer', (select id from organizations where slug = 'ziemelu-rings'), 'approved');
select pg_temp.new_bout(6) as t \gset
select pg_temp.score(:'t', array[[[10,9],[10,9],[10,9]], [[10,9],[10,9],[10,9]], [[10,9],[10,9],[10,9]]]);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok(format($$ insert into results (bout_id, winner, method, detail, round, time) values (%L, 'blue', 'DEC', 'x', 3, '3:00') $$, :'t'), '42501', null, 'organizer: cannot type a decision');
select is((select winner::text from finish_by_decision(:'t')), 'red', 'organizer: finishes by decision through the function');
select throws_ok(format($$ update scorecards set red = 9, blue = 10 where bout_id = %L and round = 1 $$, :'t'), '23514', null, 'organizer: cards are locked after the decision');
reset role;

/* ---------- other rules ---------- */

update bouts set status = 'live' where id = :'i';
select throws_ok(format($$ update bouts set status = 'live' where id = %L $$, :'t'), '23505', null, 'only one live bout per event');

select throws_ok($$ insert into bout_corners (bout_id, corner, fighter_id, entrant_name)
  values ((select id from bouts where event_id = '00000000-0000-0000-0000-00000000e000' and position = 5), 'red',
          (select id from fighters where slug = 'ozols'), 'Vārds') $$, '23514', null, 'a corner is a fighter or an entrant, not both');

/* ---------- the demo decisions all recompute ---------- */

select is(
  (select count(*)::int from results r cross join lateral decision_of(r.bout_id) d
   where r.method = 'DEC' and r.bout_id not in (select id from bouts where event_id = '00000000-0000-0000-0000-00000000e000')
     and (d.winner <> r.winner or d.detail <> r.detail or not d.complete)),
  0, 'every demo decision equals what the cards compute');

select * from finish();
rollback;
