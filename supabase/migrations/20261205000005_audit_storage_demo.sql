-- Audit log, photo storage, and removing the demo data in one go.

/* ---------- audit log: who changed what, when ---------- */

create table public.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  table_name text not null,
  row_id text,
  event_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old jsonb,
  new jsonb
);
create index audit_log_row_idx on public.audit_log (table_name, row_id, at desc);
create index audit_log_event_idx on public.audit_log (event_id, at desc);
create index audit_log_actor_idx on public.audit_log (actor_id);

alter table public.audit_log enable row level security;
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;
create policy "admin, or editors of the event" on public.audit_log for select to authenticated
  using ((select private.is_admin()) or (event_id is not null and private.can_edit_event(event_id)));

create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  j jsonb := coalesce(n, o);
  ev uuid;
begin
  -- Seeding the demo data is not history.
  if current_setting('app.skip_audit', true) = 'on' then return null; end if;
  if tg_op = 'UPDATE' and o - 'updated_at' = n - 'updated_at' then return null; end if;
  ev := case
    when tg_table_name = 'events' then (j ->> 'id')::uuid
    when j ? 'event_id' then (j ->> 'event_id')::uuid
    when j ? 'bout_id' then private.bout_event((j ->> 'bout_id')::uuid)
  end;
  insert into public.audit_log (actor_id, table_name, row_id, event_id, action, old, new)
  values (auth.uid(), tg_table_name, coalesce(j ->> 'id', j ->> 'bout_id', j ->> 'event_id'),
          ev, tg_op, o, n);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'organizations', 'clubs', 'profiles', 'memberships', 'invites', 'weight_classes',
    'age_groups', 'divisions', 'fighters', 'venues', 'officials', 'events', 'event_divisions',
    'bouts', 'bout_corners', 'results', 'judge_assignments', 'scorecards', 'event_staff',
    'registrations'
  ] loop
    execute format(
      'create trigger audit after insert or update or delete on public.%I
         for each row execute function private.audit()', t);
  end loop;
end $$;

/* ---------- storage: photos, event images, logos ---------- */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('fighter-photos', 'fighter-photos', true, 2097152, array['image/webp', 'image/jpeg']),
  ('event-images', 'event-images', true, 2097152, array['image/webp', 'image/jpeg']),
  ('logos', 'logos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

/**
 * May the user write in this folder? Fighter photos live under the club's id, event images under
 * the organization's id, logos under either.
 */
create function private.can_write_folder(bucket text, folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin()
    or (bucket in ('fighter-photos', 'logos') and exists (
      select 1 from public.clubs c
      where c.id::text = folder
        and (c.id = any (private.club_ids()) or c.organization_id = any (private.org_ids('organizer')))
    ))
    or (bucket in ('event-images', 'logos') and folder = any (private.org_ids('organizer')::text[]))
$$;

create policy "own folders: read" on storage.objects for select to authenticated
  using (bucket_id in ('fighter-photos', 'event-images', 'logos')
         and private.can_write_folder(bucket_id, (storage.foldername(name))[1]));
create policy "own folders: upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('fighter-photos', 'event-images', 'logos')
              and private.can_write_folder(bucket_id, (storage.foldername(name))[1]));
create policy "own folders: replace" on storage.objects for update to authenticated
  using (bucket_id in ('fighter-photos', 'event-images', 'logos')
         and private.can_write_folder(bucket_id, (storage.foldername(name))[1]));
create policy "own folders: delete" on storage.objects for delete to authenticated
  using (bucket_id in ('fighter-photos', 'event-images', 'logos')
         and private.can_write_folder(bucket_id, (storage.foldername(name))[1]));

/* ---------- "Dzēst demo datus" ---------- */

/** Deletes every row marked is_demo. Refuses if real data still points at demo rows. */
create function public.purge_demo_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  out jsonb := '{}'::jsonb;
  n int;
begin
  if not private.is_admin() then
    raise exception 'Tikai administrators var dzēst demo datus' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.bout_corners bc
    join public.fighters f on f.id = bc.fighter_id
    join public.bouts b on b.id = bc.bout_id
    join public.events e on e.id = b.event_id
    where f.is_demo and not e.is_demo
  ) then
    raise exception 'Demo cīkstoņi ir pievienoti īstām sacensībām: vispirms noņemiet tos' using errcode = '23503';
  end if;
  if exists (select 1 from public.fighters f join public.clubs c on c.id = f.club_id
             where c.is_demo and not f.is_demo) then
    raise exception 'Demo klubos ir īsti cīkstoņi: vispirms pārceliet tos' using errcode = '23503';
  end if;
  if exists (select 1 from public.events e
             left join public.venues v on v.id = e.venue_id
             left join public.organizations o on o.id = e.organization_id
             where not e.is_demo and (v.is_demo or o.is_demo)) then
    raise exception 'Īstas sacensības izmanto demo vietu vai organizāciju' using errcode = '23503';
  end if;

  delete from public.registrations r using public.fighters f
   where f.id = r.fighter_id and f.is_demo;
  delete from public.events where is_demo;            get diagnostics n = row_count; out := out || jsonb_build_object('events', n);
  delete from public.fighters where is_demo;          get diagnostics n = row_count; out := out || jsonb_build_object('fighters', n);
  delete from public.officials where is_demo and not exists (
    select 1 from public.judge_assignments ja where ja.official_id = officials.id);
  get diagnostics n = row_count; out := out || jsonb_build_object('officials', n);
  delete from public.divisions where is_demo and not exists (
    select 1 from public.event_divisions ed where ed.division_id = divisions.id)
    and not exists (select 1 from public.bouts b where b.division_id = divisions.id);
  get diagnostics n = row_count; out := out || jsonb_build_object('divisions', n);
  delete from public.age_groups where is_demo and not exists (
    select 1 from public.divisions d where d.age_group_id = age_groups.id);
  delete from public.weight_classes where is_demo;
  delete from public.venues where is_demo;            get diagnostics n = row_count; out := out || jsonb_build_object('venues', n);
  delete from public.clubs where is_demo;             get diagnostics n = row_count; out := out || jsonb_build_object('clubs', n);
  delete from public.organizations where is_demo and not exists (
    select 1 from public.memberships m where m.organization_id = organizations.id);
  get diagnostics n = row_count; out := out || jsonb_build_object('organizations', n);
  return out;
end $$;

revoke execute on function public.purge_demo_data() from anon, public;
grant execute on function public.purge_demo_data() to authenticated;
