-- The panel inserts a fighter and reads it back in one statement (insert ... returning). The
-- select policy is checked against the new row, but can_view_fighter() looks the fighter up in a
-- query that does not see the row yet: the coach's insert failed with 42501. Check the row's own
-- columns first.
drop policy "approved, or ones you may see" on public.fighters;
create policy "approved, or ones you may see" on public.fighters for select to authenticated
  using (
    status = 'approved'
    or coach_user_id = (select auth.uid())
    or created_by = (select auth.uid())
    or private.can_view_fighter(id)
  );
