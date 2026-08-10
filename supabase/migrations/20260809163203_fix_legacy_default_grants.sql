-- Fixes a legacy blanket-grant default privilege found on the linked
-- project after applying 20260809162334_data_api_grants.sql.
--
-- Discovery (Day 5, Session 1): this Supabase project (repurposed from an
-- older, unrelated, decommissioned product — see PROMPT_LOG.md) already had
-- an `ALTER DEFAULT PRIVILEGES ... IN SCHEMA public GRANT ALL ON TABLES TO
-- anon, authenticated, service_role, qcm_app` rule in place from before this
-- session, predating the 2026-05-30 Data API auto-expose change described in
-- the previous migration. Every table created by
-- 20260807000001_core_schema.sql / 20260807000002_rls_isolation.sql /
-- 20260808000001_auth_users_rosa.sql therefore already carried a blanket
-- grant to `anon` (and to `qcm_app`, a login role left over from the old
-- product, which owns no objects) before the previous migration's explicit
-- `authenticated` grants were even applied — the previous migration was
-- necessary but not sufficient. Verified by reading
-- information_schema.role_table_grants and pg_default_acl directly against
-- the linked project; this is not a guess.
--
-- This migration: (1) strips every application table down to exactly the
-- least-privilege grant set for `authenticated` that docs/RLS.md's policies
-- already assume, removing `anon`/`qcm_app` entirely; (2) fixes the default
-- privilege itself so any *future* migration's `CREATE TABLE` in `public`
-- does not silently reopen this — matching the "new cloud default"
-- described in supabase/config.toml (`auto_expose_new_tables`), every table
-- from here on needs its own explicit grant, the same discipline the
-- previous migration already followed; (3) does the same for the two
-- sequences backing manager_code/project_code, keeping `authenticated`'s
-- USAGE (both code-generating functions run as SECURITY INVOKER, so the
-- inserting role needs it directly) while removing `anon`/`qcm_app`.
--
-- `service_role` is intentionally left untouched everywhere in this file —
-- it is meant to bypass RLS and have full access by Supabase's own design,
-- never used by this application's own code (see AGENTS.md/RUNBOOK.md).
-- `qcm_app` itself is not dropped here (see PROMPT_LOG.md for why: it owns
-- no objects and revoking every grant already makes it powerless, but
-- actually deleting a login role is an extra, reversible-in-the-wrong-
-- direction step better left to Caio if he wants it gone entirely).

revoke all on organizations from anon, qcm_app;
revoke all on app_users from anon, qcm_app;
revoke all on roles from anon, qcm_app;
revoke all on user_roles from anon, qcm_app;
revoke all on manager_profiles from anon, qcm_app;
revoke all on companies from anon, qcm_app;
revoke all on decision_makers from anon, qcm_app;
revoke all on projects from anon, qcm_app;
revoke all on project_assignments from anon, qcm_app;
revoke all on onboarding_records from anon, qcm_app;
revoke all on design_brief_versions from anon, qcm_app;
revoke all on audit_logs from anon, qcm_app;

-- Re-assert authenticated's exact least-privilege set (the previous
-- migration already granted these; restated here so this file is a
-- complete, self-contained description of the intended end state).

revoke all on organizations from authenticated;
grant select, update on organizations to authenticated;

revoke all on app_users from authenticated;
grant select, insert, update on app_users to authenticated;

revoke all on roles from authenticated;
grant select on roles to authenticated;

revoke all on user_roles from authenticated;
grant select, insert, delete on user_roles to authenticated;

revoke all on manager_profiles from authenticated;
grant select, insert on manager_profiles to authenticated;

revoke all on companies from authenticated;
grant select, insert, update on companies to authenticated;

revoke all on decision_makers from authenticated;
grant select, insert, update on decision_makers to authenticated;

revoke all on projects from authenticated;
grant select, insert, update on projects to authenticated;

revoke all on project_assignments from authenticated;
grant select, insert, update on project_assignments to authenticated;

revoke all on onboarding_records from authenticated;
grant select, insert, update on onboarding_records to authenticated;

revoke all on design_brief_versions from authenticated;
grant select, insert, update on design_brief_versions to authenticated;

revoke all on audit_logs from authenticated;
grant select, insert on audit_logs to authenticated;

-- ---------------------------------------------------------------------------
-- Sequences (manager_code_seq / project_code_seq)
-- ---------------------------------------------------------------------------

revoke all on sequence manager_code_seq from anon, qcm_app;
revoke all on sequence project_code_seq from anon, qcm_app;
grant usage on sequence manager_code_seq to authenticated;
grant usage on sequence project_code_seq to authenticated;

-- ---------------------------------------------------------------------------
-- Default privileges for future tables/sequences in public
-- ---------------------------------------------------------------------------
-- Owned by `postgres` because that is the role the CLI's migration runner
-- connects as (confirmed via pg_default_acl before writing this). Removing
-- anon/authenticated/qcm_app from the default here means every future
-- migration must state its own grants explicitly, same discipline as the
-- previous migration and this one — never an implicit blanket grant again.

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, qcm_app;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, qcm_app;
