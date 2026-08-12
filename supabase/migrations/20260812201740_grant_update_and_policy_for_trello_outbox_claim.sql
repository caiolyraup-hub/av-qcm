-- Real gap found verifying claim_trello_outbox_batch against the linked
-- project's real Postgres, in a rolled-back transaction:
--
--   ERROR: 42501: permission denied for table task_trello_outbox
--   HINT: Grant the required privileges to the current role with:
--   GRANT UPDATE ON public.task_trello_outbox TO authenticated;
--
-- Session 1 (20260812151301_create_tasks_schema.sql) only granted
-- `select, insert` on `task_trello_outbox` and only wrote SELECT/INSERT
-- RLS policies — nothing updated this table back then (the trigger only
-- inserts). Session 2 introduces the manual claim/finalize functions
-- (claim_trello_outbox_batch, finalize_trello_outbox_item,
-- release_trello_outbox_claim), which UPDATE rows — a real, previously
-- nonexistent need, not an oversight to silently patch by editing the
-- already-applied Session 1 migration.
--
-- Fix: grant UPDATE to `authenticated` (never broader), and add the
-- missing UPDATE policy — both USING and WITH CHECK, same owner/admin +
-- same-organization rule the claim/finalize functions themselves already
-- enforce explicitly. RLS remains the independent real boundary
-- regardless of what the functions check in application code.

grant update on task_trello_outbox to authenticated;

create policy task_trello_outbox_update_scoped
on task_trello_outbox
for update
to authenticated
using (
  private.current_user_is_owner_or_admin()
  and exists (
    select 1 from public.tasks
    where tasks.id = task_trello_outbox.task_id
      and tasks.organization_id = private.current_organization_id()
  )
)
with check (
  private.current_user_is_owner_or_admin()
  and exists (
    select 1 from public.tasks
    where tasks.id = task_trello_outbox.task_id
      and tasks.organization_id = private.current_organization_id()
  )
);

notify pgrst, 'reload schema';
