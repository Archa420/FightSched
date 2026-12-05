-- "Dzēst demo datus": removes every demo row, and refuses while real data points at demo rows.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'admin@test.lv');
insert into memberships (user_id, role, status) values ('00000000-0000-0000-0000-0000000000a1', 'admin', 'approved');

-- A real fighter in a demo club blocks the purge.
insert into fighters (slug, full_name, birth_date, gender, club_id, sport, status)
values ('ists', 'Īsts Cīkstonis', '1998-03-03', 'M', (select id from clubs where slug = 'terauds-mma'), 'mma', 'approved');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok($$ select purge_demo_data() $$, '23503', null, 'refuses while a real fighter is in a demo club');
reset role;

delete from fighters where slug = 'ists';
-- Real data that does not touch demo rows survives.
insert into organizations (slug, name, status) values ('ista-org', 'Īsta organizācija', 'approved');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select (purge_demo_data() ->> 'events')::int), 8, 'removes the 8 demo events');
reset role;

select is((select count(*)::int from fighters where is_demo), 0, 'no demo fighters left');
select is((select count(*)::int from clubs where is_demo), 0, 'no demo clubs left');
select is((select count(*)::int from bouts), 0, 'bouts went with their events');
select is((select count(*)::int from officials where is_demo), 0, 'no demo judges left');
select is((select count(*)::int from organizations where is_demo), 0, 'no demo organizations left');
select is((select count(*)::int from organizations where slug = 'ista-org'), 1, 'real data stays');
select ok((select count(*) from audit_log where action = 'DELETE' and table_name = 'events') = 8, 'the deletions are in the audit log');
select is(public_snapshot(), '{"events": [], "fighters": []}'::jsonb, 'the public site is empty');

select * from finish();
rollback;
