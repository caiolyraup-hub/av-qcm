-- Fixes two findings from `supabase db advisors --linked` run against this
-- project after the previous two migrations (Day 5, Session 1):
--
-- 1. anon_security_definer_function_executable /
--    authenticated_security_definer_function_executable (WARN, SECURITY):
--    every `security definer` helper function in
--    20260807000002_rls_isolation.sql, plus
--    prevent_salesperson_project_field_changes(), was directly callable by
--    `anon` via `/rest/v1/rpc/<function_name>` — not through RLS (these
--    functions only ever return a boolean/id derived from the caller's own
--    identity, never someone else's row data), but because this project's
--    pre-existing legacy default privilege (see
--    20260809163203_fix_legacy_default_grants.sql) grants EXECUTE directly
--    to `anon`/`authenticated`/`service_role` on every function created,
--    independently of `PUBLIC`. `revoke ... from public` in
--    20260809162334_data_api_grants.sql only removed the `PUBLIC`
--    pseudo-role's grant, not each role's own direct grant from that
--    default — confirmed by reading `pg_proc.proacl` directly against the
--    linked project, which still showed `anon=X` (`X` = EXECUTE) after that
--    migration ran. This migration revokes the direct `anon` grant on every
--    affected function and closes the same gap in the function default
--    privilege so a future migration's new function does not repeat it.
--
-- 2. function_search_path_mutable (WARN, SECURITY): the six functions
--    below did not pin `search_path`, unlike the `current_*` helpers next
--    to them (which already had `set search_path = ''` since
--    20260807000002_rls_isolation.sql). A mutable search_path lets a role
--    that can create objects earlier in its own search_path shadow an
--    unqualified name the function relies on — for `next_manager_code()`/
--    `next_project_code()` that is the `nextval('manager_code_seq'
--    /'project_code_seq')` call, which this migration also schema-qualifies
--    since `search_path = ''` alone would otherwise break name resolution
--    for those two. The four trigger functions reference no unqualified
--    table/sequence names (only `NEW`/`OLD`/`TG_TABLE_NAME`), so pinning
--    search_path is enough on its own for those.

alter function prevent_code_update() set search_path = '';
alter function prevent_assignment_history_rewrite() set search_path = '';
alter function prevent_assignment_delete() set search_path = '';
alter function prevent_audit_log_mutation() set search_path = '';

-- next_manager_code()/next_project_code() need their body replaced (not
-- just `alter function ... set search_path`) because pinning search_path to
-- '' alone would break their unqualified `nextval('manager_code_seq')`
-- call; `create or replace function` resets any previously-set config
-- parameter, so the search_path pin is applied again afterward, below.

create or replace function next_manager_code() returns text
language plpgsql as $$
declare
  v_next integer;
begin
  v_next := nextval('public.manager_code_seq');
  if v_next > 999 then
    raise exception 'manager_code_seq exhausted: no codes left in the 001-999 range';
  end if;
  return lpad(v_next::text, 3, '0');
end;
$$;

create or replace function next_project_code() returns text
language plpgsql as $$
declare
  v_next integer;
begin
  v_next := nextval('public.project_code_seq');
  if v_next > 99999 then
    raise exception 'project_code_seq exhausted: no codes left in the 00001-99999 range';
  end if;
  return lpad(v_next::text, 5, '0');
end;
$$;

alter function next_manager_code() set search_path = '';
alter function next_project_code() set search_path = '';

-- ---------------------------------------------------------------------------
-- Revoke anon's direct EXECUTE on every security-definer helper
-- ---------------------------------------------------------------------------

revoke execute on function current_app_user_id() from anon;
revoke execute on function current_organization_id() from anon;
revoke execute on function current_user_has_role(text) from anon;
revoke execute on function current_user_is_owner() from anon;
revoke execute on function current_user_is_admin() from anon;
revoke execute on function current_user_is_owner_or_admin() from anon;
revoke execute on function current_user_can_access_project(uuid) from anon;
revoke execute on function current_user_can_manage_project(uuid) from anon;
revoke execute on function next_manager_code() from anon;
revoke execute on function next_project_code() from anon;

revoke execute on function prevent_salesperson_project_field_changes() from public;
revoke execute on function prevent_salesperson_project_field_changes() from anon;

-- ---------------------------------------------------------------------------
-- Default privilege for future functions in public
-- ---------------------------------------------------------------------------
-- Same discipline as the table/sequence fix: `service_role` keeps its
-- default (it is meant to bypass RLS and have full access by Supabase's own
-- design); `anon`/`authenticated` no longer get automatic EXECUTE on a
-- function created after this point — every future migration states its
-- own function grants explicitly, the same pattern already used for tables.

alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
