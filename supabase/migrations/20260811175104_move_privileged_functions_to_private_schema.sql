-- Closes the `authenticated_security_definer_function_executable` advisor
-- WARN (9 findings) accepted-but-not-fixed in
-- 20260809163716_fix_function_security_advisories.sql / DECISIONS.md
-- ("Achado do advisor sobre funções security definer chamáveis por
-- authenticated: aceito, não corrigido"). Day 5, Session 2 revisits that
-- call: the advisor flags that every RLS helper function is directly
-- callable as a public RPC (`/rest/v1/rpc/current_app_user_id`, etc.) by
-- any authenticated user. Revoking EXECUTE outright is not an option (RLS
-- policies call these functions with the querying role's privilege — see
-- docs/RLS.md seção 2), and SECURITY INVOKER is not an option either (the
-- whole point of these functions is to read app_users/user_roles with the
-- definer's privilege, bypassing RLS on those tables, to avoid the classic
-- RLS recursion problem).
--
-- The actual fix: move every helper function to a `private` schema that is
-- never listed in `[api].schemas` (supabase/config.toml — still only
-- `public`, `graphql_public`), so PostgREST's schema cache never resolves
-- `/rest/v1/rpc/<name>` for any of them, regardless of GRANT. This closes
-- the RPC exposure without touching a single RLS policy or trigger
-- definition: Postgres resolves a policy's function call by the function's
-- OID at CREATE POLICY/TRIGGER time, not by re-parsing a schema-qualified
-- name at every execution, so `alter function ... set schema private`
-- moves the function without invalidating (or requiring a rewrite of) any
-- policy/trigger/column default that already references it — confirmed by
-- reading the Postgres dependency model before writing this migration, not
-- assumed.
--
-- `private` is created with no privilege granted to `public`/`anon`/
-- `authenticated` on the schema itself — nobody needs schema USAGE to let
-- an already-compiled policy/trigger call a function living in it; only
-- the function's own EXECUTE grant matters at call time, and that grant
-- travels with the function across the schema move (ACLs are per-object,
-- not per-schema), so no re-grant is needed either.

create schema if not exists private;

comment on schema private is
  'Funções auxiliares de autorização e alocação de código, nunca expostas ao Data API (docs/RLS.md, docs/SUPABASE_REMOTE.md). Chamadas apenas de dentro de políticas de RLS e triggers já compiladas contra o OID da função — nenhum cliente pode resolvê-las por nome via PostgREST.';

revoke all on schema private from public;

alter function public.current_app_user_id() set schema private;
alter function public.current_organization_id() set schema private;
alter function public.current_user_has_role(text) set schema private;
alter function public.current_user_is_owner() set schema private;
alter function public.current_user_is_admin() set schema private;
alter function public.current_user_is_owner_or_admin() set schema private;
alter function public.current_user_can_access_project(uuid) set schema private;
alter function public.current_user_can_manage_project(uuid) set schema private;
alter function public.prevent_salesperson_project_field_changes() set schema private;

-- `alter function ... set schema` only relocates the function object — it
-- does not rewrite the *body* of a sibling function that calls it via a
-- hardcoded `public.`-qualified name. Six of the nine functions above
-- call another one of the nine internally (e.g. current_user_is_owner()
-- calls public.current_user_has_role('owner')); those internal calls are
-- schema-qualified source text, re-resolved at each execution against
-- whatever schema currently holds the name — after the moves above,
-- `public.current_user_has_role` no longer exists, so every internal
-- cross-reference must be repointed at `private.` explicitly. This is
-- exactly the "unexpected status 400: function ... does not exist" error
-- this exact rewrite surfaced when first dry-run against the linked
-- project's real Postgres, before being caught here — not a hypothetical.
-- Table references inside these bodies (public.projects,
-- public.project_assignments, public.manager_profiles) are untouched:
-- only the functions moved, not the tables they read.

create or replace function private.current_user_is_owner() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_role('owner');
$$;

create or replace function private.current_user_is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_role('administrator');
$$;

create or replace function private.current_user_is_owner_or_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_is_owner() or private.current_user_is_admin();
$$;

create or replace function private.current_user_can_access_project(target_project_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects
    where public.projects.id = target_project_id
      and public.projects.organization_id = private.current_organization_id()
      and (
        private.current_user_is_owner_or_admin()
        or exists (
          select 1
          from public.project_assignments
          join public.manager_profiles
            on public.manager_profiles.id = public.project_assignments.manager_id
          where public.project_assignments.project_id = target_project_id
            and public.project_assignments.is_current
            and public.manager_profiles.user_id = private.current_app_user_id()
        )
        or (
          private.current_user_has_role('salesperson')
          and public.projects.stage = 'draft'
        )
      )
  );
$$;

create or replace function private.current_user_can_manage_project(target_project_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_can_access_project(target_project_id);
$$;

create or replace function private.prevent_salesperson_project_field_changes() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.current_user_is_owner_or_admin() then
    return NEW;
  end if;

  if exists (
    select 1
    from public.project_assignments
    join public.manager_profiles
      on public.manager_profiles.id = public.project_assignments.manager_id
    where public.project_assignments.project_id = NEW.id
      and public.project_assignments.is_current
      and public.manager_profiles.user_id = private.current_app_user_id()
  ) then
    return NEW;
  end if;

  if NEW.stage is distinct from OLD.stage
    or NEW.health is distinct from OLD.health
    or NEW.current_manager_id is distinct from OLD.current_manager_id then
    raise exception 'only the assigned manager or an administrator can change stage, health or current_manager_id';
  end if;

  return NEW;
end;
$$;

-- Belt-and-suspenders on top of the schema move: even if `private` were
-- ever added to `[api].schemas` by a future config mistake, direct RPC
-- access by `authenticated` should still not be assumed for the trigger
-- function (it was never meant to be called except by
-- trg_projects_restrict_salesperson_fields) — it already had `anon`/
-- `public` revoked; nothing changes for it here beyond the schema move.

-- Ask PostgREST to reload its schema cache immediately instead of waiting
-- for its next periodic refresh, so the RPC-exposure fix is effective as
-- soon as this migration is applied.
notify pgrst, 'reload schema';
