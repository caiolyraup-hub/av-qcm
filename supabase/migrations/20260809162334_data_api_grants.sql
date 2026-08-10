-- Data API grants for every table created in
-- 20260807000001_core_schema.sql / 20260807000002_rls_isolation.sql /
-- 20260808000001_auth_users_rosa.sql.
--
-- Scope (Day 5, Session 1): this project was created after Supabase's
-- 2026-05-30 change (see changelog #45329) under which new `public` tables
-- are no longer auto-exposed to the Data API — a role needs an explicit
-- Postgres GRANT before it can reach a table at all, on top of whatever RLS
-- allows. Every migration before this one assumed the legacy auto-grant
-- behavior (correct at the time, since no remote project existed yet); this
-- migration is the additive correction needed to actually run against a
-- real, freshly created Supabase project.
--
-- Note added by 20260809163203_fix_legacy_default_grants.sql: this specific
-- project turned out to still carry a legacy `ALTER DEFAULT PRIVILEGES` rule
-- predating its repurposing for av-qcm, which auto-granted every table above
-- to `anon`/`authenticated`/a leftover custom role regardless of this file.
-- The grants below are still the correct target state for `authenticated`;
-- see the later migration for the actual `anon` revoke and default-privilege
-- fix. Left unedited here on purpose — see AGENTS.md/RUNBOOK.md on not
-- rewriting an already-applied migration.
--
-- Grants and RLS are two independent layers (docs/RLS.md is the RLS layer;
-- this file is the grant layer): a missing grant fails the query outright,
-- before RLS is even consulted, while RLS then filters which rows a granted
-- operation can see/touch. Every grant below mirrors exactly the operations
-- the existing RLS policies already permit for `authenticated` on that
-- table — never broader. `anon` receives no grant on any application table:
-- this app has no anonymous-readable data (docs/RLS.md seção 3, "Cliente");
-- an unauthenticated Data API request against any of these tables must fail
-- with a permission error, not an empty RLS-filtered result.

grant select, update on organizations to authenticated;
grant select, insert, update on app_users to authenticated;
grant select on roles to authenticated;
grant select, insert, delete on user_roles to authenticated;
grant select, insert on manager_profiles to authenticated;
grant select, insert, update on companies to authenticated;
grant select, insert, update on decision_makers to authenticated;
grant select, insert, update on projects to authenticated;
grant select, insert, update on project_assignments to authenticated;
grant select, insert, update on onboarding_records to authenticated;
grant select, insert, update on design_brief_versions to authenticated;
grant select, insert on audit_logs to authenticated;

-- ---------------------------------------------------------------------------
-- Function execution — least privilege for PUBLIC/anon
-- ---------------------------------------------------------------------------
-- Postgres grants EXECUTE to PUBLIC by default when a function is created.
-- The `current_*` helpers exist to be called from inside RLS policies (which
-- run as `authenticated`), never as a direct RPC call from the client; the
-- `next_*_code` helpers exist only to back a column DEFAULT on INSERT. None
-- of them need to be reachable by `anon`, and leaving the default PUBLIC
-- grant in place would let an anonymous Data API caller invoke them directly
-- as RPCs (e.g. probing current_user_can_access_project for an arbitrary
-- project id) for no legitimate purpose. RLS itself does not depend on this
-- revoke — auth.uid() already resolves to nothing for anon, so every one of
-- these already returns null/false for that role — this is defense in depth
-- and closes the "Funções executáveis por PUBLIC" item from the migration
-- review checklist, not a fix for a working exploit.

revoke execute on function current_app_user_id() from public;
revoke execute on function current_organization_id() from public;
revoke execute on function current_user_has_role(text) from public;
revoke execute on function current_user_is_owner() from public;
revoke execute on function current_user_is_admin() from public;
revoke execute on function current_user_is_owner_or_admin() from public;
revoke execute on function current_user_can_access_project(uuid) from public;
revoke execute on function current_user_can_manage_project(uuid) from public;
revoke execute on function next_manager_code() from public;
revoke execute on function next_project_code() from public;

grant execute on function current_app_user_id() to authenticated;
grant execute on function current_organization_id() to authenticated;
grant execute on function current_user_has_role(text) to authenticated;
grant execute on function current_user_is_owner() to authenticated;
grant execute on function current_user_is_admin() to authenticated;
grant execute on function current_user_is_owner_or_admin() to authenticated;
grant execute on function current_user_can_access_project(uuid) to authenticated;
grant execute on function current_user_can_manage_project(uuid) to authenticated;
grant execute on function next_manager_code() to authenticated;
grant execute on function next_project_code() to authenticated;
