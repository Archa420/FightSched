-- Row level security for every table, the role helpers it uses, and guard triggers that stop
-- users from approving themselves. "App user" below means a request with a signed-in user
-- (auth.uid() is set). Seeds and the secret key run without one and are not restricted here.

/* ---------- role helpers (private, SECURITY DEFINER so policies never recurse) ---------- */

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where user_id = auth.uid() and role = 'admin' and status = 'approved'
  )
$$;

/** Organizations where the user holds an approved role (organizer or moderator). */
create function private.org_ids(r public.app_role) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(organization_id), '{}') from public.memberships
  where user_id = auth.uid() and role = r and status = 'approved' and organization_id is not null
$$;

/** Clubs the user coaches (approved). */
create function private.club_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(club_id), '{}') from public.memberships
  where user_id = auth.uid() and role = 'coach' and status = 'approved'
$$;

create function private.is_organizer() returns boolean
language sql stable security definer set search_path = '' as $$
  select cardinality(private.org_ids('organizer')) > 0
$$;

create function private.event_is_public(eid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events where id = eid and status in ('published', 'live', 'finished')
  )
$$;

create function private.can_edit_event(eid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.events
    where id = eid and organization_id = any (private.org_ids('organizer'))
  )
$$;

/** Editors, plus moderators the organizer listed for this event. */
create function private.can_moderate_event(eid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_edit_event(eid) or exists (
    select 1
    from public.event_staff s
    join public.events e on e.id = s.event_id
    where s.event_id = eid and s.user_id = auth.uid()
      and e.organization_id = any (private.org_ids('moderator'))
  )
$$;

create function private.bout_event(bid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select event_id from public.bouts where id = bid
$$;

/** Admin, the club's coach, an organizer of the club's organization, or whoever created it. */
create function private.can_manage_fighter(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.fighters f join public.clubs c on c.id = f.club_id
    where f.id = fid and (
      f.club_id = any (private.club_ids())
      or c.organization_id = any (private.org_ids('organizer'))
      or f.created_by = auth.uid()
    )
  )
$$;

/** Who may approve a club's new fighters: the club's organization, else the admin. */
create function private.can_approve_for_club(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.clubs
    where id = cid and organization_id = any (private.org_ids('organizer'))
  )
$$;

/** Age in whole years: the public sees this, never the birth date. */
create function private.fighter_age(fid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select extract(year from age((now() at time zone 'Europe/Riga')::date, birth_date))::int
  from public.fighters where id = fid
$$;

/** The birth date, for people who may manage the fighter; null for everyone else. */
create function public.fighter_birth_date(fid uuid) returns date
language sql stable security definer set search_path = '' as $$
  select birth_date from public.fighters where id = fid and private.can_manage_fighter(fid)
$$;

grant execute on all functions in schema private to anon, authenticated;

/* ---------- grants ---------- */

-- Anon only ever reads. Writes come from signed-in users, checked by the policies below.
revoke insert, update, delete, truncate on all tables in schema public from anon;

-- birth_date is personal data: no direct column access at all.
revoke select on public.fighters from anon, authenticated;
grant select (
  id, slug, full_name, nickname, gender, country, club_id, sport, weight_class_id, weight_label,
  height_cm, reach_cm, stance, coach_name, coach_user_id, photo_path, prior_w, prior_l, prior_d,
  prior_ko, prior_sub, prior_dec, status, approved_by, approved_at, name_key, is_demo,
  created_by, created_at, updated_at
) on public.fighters to anon, authenticated;

/* ---------- enable RLS everywhere ---------- */

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

/* ---------- organizations ---------- */

create policy "read approved or own" on public.organizations for select to anon, authenticated
  using (
    status = 'approved'
    or (select private.is_admin())
    or id = any ((select private.org_ids('organizer')) || (select private.org_ids('moderator')))
  );
create policy "admin inserts" on public.organizations for insert to authenticated
  with check ((select private.is_admin()));
create policy "admin or own organizer updates" on public.organizations for update to authenticated
  using ((select private.is_admin()) or id = any ((select private.org_ids('organizer'))::uuid[]))
  with check ((select private.is_admin()) or id = any ((select private.org_ids('organizer'))::uuid[]));
create policy "admin deletes" on public.organizations for delete to authenticated
  using ((select private.is_admin()));

/* ---------- clubs ---------- */

create policy "read approved or own" on public.clubs for select to anon, authenticated
  using (
    status = 'approved'
    or (select private.is_admin())
    or id = any ((select private.club_ids())::uuid[])
    or organization_id = any ((select private.org_ids('organizer'))::uuid[])
  );
create policy "admin or organizer inserts" on public.clubs for insert to authenticated
  with check (
    (select private.is_admin())
    or organization_id = any ((select private.org_ids('organizer'))::uuid[])
  );
create policy "admin, coach or organizer updates" on public.clubs for update to authenticated
  using (
    (select private.is_admin())
    or id = any ((select private.club_ids())::uuid[])
    or organization_id = any ((select private.org_ids('organizer'))::uuid[])
  )
  with check (
    (select private.is_admin())
    or id = any ((select private.club_ids())::uuid[])
    or organization_id = any ((select private.org_ids('organizer'))::uuid[])
  );
create policy "admin deletes" on public.clubs for delete to authenticated
  using ((select private.is_admin()));

/* ---------- profiles ---------- */

create policy "self, admin, or organizer of the member" on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select private.is_admin())
    or exists (
      select 1 from public.memberships m
      where m.user_id = profiles.id
        and m.organization_id = any ((select private.org_ids('organizer'))::uuid[])
    )
  );
create policy "self inserts" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "self or admin updates" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));
create policy "admin deletes" on public.profiles for delete to authenticated
  using ((select private.is_admin()));

/* ---------- memberships: only the admin approves ---------- */

create policy "own, admin, or own organization" on public.memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_admin())
    or organization_id = any ((select private.org_ids('organizer'))::uuid[])
  );
create policy "admin inserts" on public.memberships for insert to authenticated
  with check ((select private.is_admin()));
create policy "admin updates" on public.memberships for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin, or organizer removes a moderator" on public.memberships for delete to authenticated
  using (
    (select private.is_admin())
    or (role = 'moderator' and organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  );

/* ---------- invites ---------- */

create policy "admin or own organization" on public.invites for select to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));
create policy "admin, or organizer invites moderators" on public.invites for insert to authenticated
  with check (
    (select private.is_admin())
    or (role = 'moderator' and organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  );
create policy "admin or own organization deletes" on public.invites for delete to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));

/* ---------- reference data ---------- */

create policy "everyone reads" on public.weight_classes for select to anon, authenticated using (true);
create policy "admin writes" on public.weight_classes for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "everyone reads" on public.age_groups for select to anon, authenticated using (true);
create policy "admin or own organization writes" on public.age_groups for all to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));

create policy "everyone reads" on public.divisions for select to anon, authenticated using (true);
create policy "admin or own organization writes" on public.divisions for all to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));

/* ---------- fighters ---------- */

create policy "approved are public" on public.fighters for select to anon
  using (status = 'approved');
create policy "approved, or ones you manage" on public.fighters for select to authenticated
  using (status = 'approved' or private.can_manage_fighter(id));
create policy "coach into own club, organizer, admin" on public.fighters for insert to authenticated
  with check (
    (select private.is_admin())
    or (select private.is_organizer())
    or club_id = any ((select private.club_ids())::uuid[])
  );
create policy "who manages it" on public.fighters for update to authenticated
  using (private.can_manage_fighter(id))
  with check (
    (select private.is_admin())
    or club_id = any ((select private.club_ids())::uuid[])
    or private.can_approve_for_club(club_id)
    or created_by = (select auth.uid())
  );
create policy "admin, or own club while pending" on public.fighters for delete to authenticated
  using (
    (select private.is_admin())
    or (status = 'pending' and club_id = any ((select private.club_ids())::uuid[]))
  );

/* ---------- venues and officials ---------- */

create policy "everyone reads" on public.venues for select to anon, authenticated using (true);
create policy "admin or organizer inserts" on public.venues for insert to authenticated
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));
create policy "admin or own organization updates" on public.venues for update to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));
create policy "admin or own organization deletes" on public.venues for delete to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));

create policy "everyone reads" on public.officials for select to anon, authenticated using (true);
create policy "admin or own organization writes" on public.officials for all to authenticated
  using ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]))
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));

/* ---------- events ---------- */

create policy "public events" on public.events for select to anon
  using (status in ('published', 'live', 'finished'));
create policy "public, or ones you edit or moderate" on public.events for select to authenticated
  using (status in ('published', 'live', 'finished') or private.can_moderate_event(id));
create policy "admin or own organization inserts" on public.events for insert to authenticated
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));
create policy "editors update" on public.events for update to authenticated
  using (private.can_edit_event(id))
  with check ((select private.is_admin()) or organization_id = any ((select private.org_ids('organizer'))::uuid[]));
create policy "admin, or editors delete drafts" on public.events for delete to authenticated
  using ((select private.is_admin()) or (status = 'draft' and private.can_edit_event(id)));

/* ---------- event parts: read when public, write when you edit ---------- */

create policy "public or staff reads" on public.event_divisions for select to anon, authenticated
  using (private.event_is_public(event_id) or private.can_moderate_event(event_id));
create policy "editors write" on public.event_divisions for all to authenticated
  using (private.can_edit_event(event_id)) with check (private.can_edit_event(event_id));

create policy "public or staff reads" on public.bouts for select to anon, authenticated
  using (private.event_is_public(event_id) or private.can_moderate_event(event_id));
create policy "editors write" on public.bouts for all to authenticated
  using (private.can_edit_event(event_id)) with check (private.can_edit_event(event_id));

create policy "public or staff reads" on public.bout_corners for select to anon, authenticated
  using (
    private.event_is_public(private.bout_event(bout_id))
    or private.can_moderate_event(private.bout_event(bout_id))
  );
create policy "editors write" on public.bout_corners for all to authenticated
  using (private.can_edit_event(private.bout_event(bout_id)))
  with check (private.can_edit_event(private.bout_event(bout_id)));

create policy "public or staff reads" on public.judge_assignments for select to anon, authenticated
  using (
    private.event_is_public(private.bout_event(bout_id))
    or private.can_moderate_event(private.bout_event(bout_id))
  );
create policy "editors write" on public.judge_assignments for all to authenticated
  using (private.can_edit_event(private.bout_event(bout_id)))
  with check (private.can_edit_event(private.bout_event(bout_id)));

-- Results and cards: moderators write them too.
create policy "public or staff reads" on public.results for select to anon, authenticated
  using (
    private.event_is_public(private.bout_event(bout_id))
    or private.can_moderate_event(private.bout_event(bout_id))
  );
create policy "moderators write" on public.results for all to authenticated
  using (private.can_moderate_event(private.bout_event(bout_id)))
  with check (private.can_moderate_event(private.bout_event(bout_id)));

create policy "public or staff reads" on public.scorecards for select to anon, authenticated
  using (
    private.event_is_public(private.bout_event(bout_id))
    or private.can_moderate_event(private.bout_event(bout_id))
  );
create policy "moderators write" on public.scorecards for all to authenticated
  using (private.can_moderate_event(private.bout_event(bout_id)))
  with check (private.can_moderate_event(private.bout_event(bout_id)));

create policy "self or editors read" on public.event_staff for select to authenticated
  using (user_id = (select auth.uid()) or private.can_edit_event(event_id));
create policy "editors write" on public.event_staff for all to authenticated
  using (private.can_edit_event(event_id)) with check (private.can_edit_event(event_id));

/* ---------- registrations ---------- */

create policy "own club, event editors, admin" on public.registrations for select to authenticated
  using (club_id = any ((select private.club_ids())::uuid[]) or private.can_edit_event(event_id));
create policy "coach registers own fighter" on public.registrations for insert to authenticated
  with check (
    private.can_edit_event(event_id)
    or (
      club_id = any ((select private.club_ids())::uuid[])
      and status = 'pending'
      and exists (select 1 from public.fighters f where f.id = fighter_id and f.club_id = registrations.club_id)
      and private.event_is_public(event_id)
    )
  );
create policy "own club or event editors" on public.registrations for update to authenticated
  using (club_id = any ((select private.club_ids())::uuid[]) or private.can_edit_event(event_id))
  with check (club_id = any ((select private.club_ids())::uuid[]) or private.can_edit_event(event_id));
create policy "admin deletes" on public.registrations for delete to authenticated
  using ((select private.is_admin()));

/* ---------- guard triggers ---------- */

/** Only the admin changes the approval status of organizations, clubs and memberships. */
create function private.guard_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or private.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    -- Organizers may add approved clubs to their own organization; nothing else self-approves.
    if tg_table_name = 'clubs' and new.organization_id = any (private.org_ids('organizer')) then
      return new;
    end if;
    new.status := 'pending';
  elsif new.status is distinct from old.status then
    raise exception 'Statusu var mainīt tikai administrators' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_status before insert or update on public.organizations
  for each row execute function private.guard_status();
create trigger guard_status before insert or update on public.clubs
  for each row execute function private.guard_status();
create trigger guard_status before insert or update on public.memberships
  for each row execute function private.guard_status();

/**
 * Fighters: a coach's new fighter waits for the club's organization; an organizer's or the
 * admin's is approved at once. Only the club's organization (or the admin) changes the status.
 */
create function private.guard_fighter() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if private.is_admin() or private.is_organizer() then
      new.status := coalesce(nullif(new.status, 'pending'), 'approved');
    else
      new.status := 'pending';
    end if;
  elsif new.status is distinct from old.status and not private.can_approve_for_club(new.club_id) then
    raise exception 'Cīkstoni apstiprina kluba organizācija' using errcode = '42501';
  end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;
  return new;
end $$;
create trigger guard_fighter before insert or update on public.fighters
  for each row execute function private.guard_fighter();

/** A coach can only withdraw a registration; the event's editors decide it. */
create function private.guard_registration() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or private.can_edit_event(new.event_id) then
    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      new.decided_by := auth.uid();
      new.decided_at := now();
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.event_id <> old.event_id or new.fighter_id <> old.fighter_id or new.club_id <> old.club_id
       or (new.status is distinct from old.status and not (old.status = 'pending' and new.status = 'withdrawn'))
       or new.decided_by is distinct from old.decided_by then
      raise exception 'Treneris var tikai atsaukt pieteikumu' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_registration before insert or update on public.registrations
  for each row execute function private.guard_registration();
