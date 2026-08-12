-- Real cross-organization gap found while extending task_trello_links in
-- Day 6, Session 2 (writing finalize_task_trello_link, which UPDATEs this
-- table through this exact policy): the Session 1 policy below
-- (20260812151301_create_tasks_schema.sql) never scoped UPDATE to the
-- caller's own organization —
--
--   create policy task_trello_links_update_scoped
--   on task_trello_links
--   for update
--   to authenticated
--   using (private.current_user_is_owner_or_admin())
--   with check (private.current_user_is_owner_or_admin());
--
-- `current_user_is_owner_or_admin()` only checks the CALLER's own role —
-- it says nothing about which row is being targeted. `task_trello_links`
-- has no `organization_id` column of its own (org is only reachable
-- transitively through `task_id -> tasks.organization_id`), so this
-- USING/WITH CHECK pair let ANY owner/admin, in ANY organization, UPDATE
-- ANY row in this table — an owner in organization B could directly
-- UPDATE organization A's card mapping (e.g. plant a false
-- external_card_id/external_card_url, or flip sync_state), bypassing
-- every RPC-level check entirely, since RLS is evaluated independently of
-- what `finalize_task_trello_link`/`mark_task_trello_link_status` already
-- verify in application code.
--
-- The SELECT policy on this same table
-- (`task_trello_links_select_scoped using
-- (private.current_user_can_access_task(task_id))`) was never affected —
-- `current_user_can_access_task` already checks
-- `tasks.organization_id = private.current_organization_id()` — this fix
-- only closes the UPDATE gap, mirroring that same org-scoping rule, and
-- the identical pattern already used for
-- `task_trello_outbox_update_scoped` earlier in this session
-- (20260812201740_grant_update_and_policy_for_trello_outbox_claim.sql).

drop policy task_trello_links_update_scoped on task_trello_links;

create policy task_trello_links_update_scoped
on task_trello_links
for update
to authenticated
using (
  private.current_user_is_owner_or_admin()
  and exists (
    select 1 from public.tasks
    where tasks.id = task_trello_links.task_id
      and tasks.organization_id = private.current_organization_id()
  )
)
with check (
  private.current_user_is_owner_or_admin()
  and exists (
    select 1 from public.tasks
    where tasks.id = task_trello_links.task_id
      and tasks.organization_id = private.current_organization_id()
  )
);

notify pgrst, 'reload schema';
