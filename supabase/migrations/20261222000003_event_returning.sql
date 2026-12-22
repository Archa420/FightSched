-- The panel creates an event and reads it back in one statement (insert ... returning). For a
-- draft, the select policy only had can_moderate_event(id), which looks the event up in a query
-- that does not see the new row yet: creating a draft failed with 42501. Check the row's own
-- organization first.
drop policy "public, or ones you edit or moderate" on public.events;
create policy "public, or ones you edit or moderate" on public.events for select to authenticated
  using (
    status in ('published', 'live', 'finished')
    or (select private.is_admin())
    or organization_id = any ((select private.org_ids('organizer'))::uuid[])
    or private.can_moderate_event(id)
  );
