-- Closes a confirmed authorization gap in manager/project code allocation
-- (Day 5, Session 2 threat review).
--
-- Problem, proven by inspecting the linked project's real grants before
-- writing this migration (`pg_proc.proacl` showed
-- `authenticated=X/postgres` on both functions, `prosecdef=false`):
-- `next_manager_code()`/`next_project_code()` were plain SECURITY INVOKER
-- functions, directly executable by `authenticated` and used only as a
-- column DEFAULT (`manager_code text ... default next_manager_code()`).
-- Two independent problems followed from that:
--   1. Callable directly as a public RPC
--      (`/rest/v1/rpc/next_manager_code`) by any authenticated user, with
--      no relationship to actually creating a manager/project row.
--   2. Column DEFAULT expressions are evaluated while Postgres builds the
--      row, before RLS's WITH CHECK is evaluated — an INSERT attempt that
--      RLS would ultimately reject still calls nextval() first while the
--      row is being constructed. An unauthorized authenticated user
--      attempting (and failing) to insert into manager_profiles/projects
--      permanently burns a code from the 001-999 / 00001-99999 range,
--      even though no row is ever created — codes are unique, immutable
--      and, per docs/DOMAIN.md 5.1 (Q-ID-02) and Q-ID-01/Q-ID-03 in
--      docs/OPEN_QUESTIONS.md, never reused.
--
-- Fix: move code allocation off the column DEFAULT entirely, into a
-- BEFORE INSERT trigger that checks authorization — mirroring exactly the
-- same role check the existing RLS INSERT policy already performs
-- (manager_profiles_insert_owner_or_admin /
-- projects_insert_owner_admin_or_salesperson in
-- 20260807000002_rls_isolation.sql) — and only calls nextval() once that
-- check passes. Because the check now runs before nextval(), an
-- unauthorized attempt raises and returns without ever touching the
-- sequence.
--
-- IMPORTANT correction made while proving this design in an isolated,
-- rolled-back transaction against the real linked project (no Docker
-- available in this environment, so the remote database itself — inside
-- a transaction that is always rolled back — is the "fresh/isolated"
-- test target; see scripts/rls-persona-check.sql): the first draft of
-- these trigger functions used `security definer`, reasoning it would
-- let the trigger call the (now-private, no-longer-`authenticated`-
-- executable) code-generating functions directly. That reasoning was
-- wrong in a way the persona test caught for real: `security definer`
-- changes `current_user` to the function's *owner* (`postgres`) for the
-- remainder of the function body — so a bypass check written as
-- `exists (select 1 from pg_roles where rolname = current_user and
-- rolbypassrls)` was unconditionally true for every caller, not just a
-- genuinely privileged one, silently disabling the authorization check
-- this whole migration exists to add. Both trigger functions below are
-- `security invoker` instead (the default) — `current_user` then
-- correctly reflects the real caller for the bypass check (`postgres`/
-- `service_role` directly, `authenticated` through the Data API), and
-- everything the trigger body needs to call
-- (`private.current_user_is_owner_or_admin`, `private.next_manager_code`)
-- is already independently `security definer` or already privilege-
-- appropriate, so no elevation is lost.
--
-- Because these triggers now run as `authenticated` (not as the function
-- owner), `authenticated` keeps its EXECUTE grant on
-- `next_manager_code()`/`next_project_code()` — the RPC-exposure problem
-- is already closed by the schema move alone (`private` is never listed
-- in `[api].schemas`, so PostgREST cannot resolve either function as a
-- callable endpoint regardless of this grant); revoking EXECUTE here
-- would only break the trigger's own internal call.
--
-- A client-supplied `manager_code`/`project_code` on INSERT is now
-- rejected outright, not silently overwritten and not merely "unused
-- because a default already applied" — codes are documented (Q-ID-01) as
-- always system-generated, with `001` as the one documented reserved
-- exception already handled by seed ordering (first row inserted into
-- manager_code_seq), never by a client-supplied override.

alter function public.next_manager_code() set schema private;
alter function public.next_project_code() set schema private;

alter table manager_profiles alter column manager_code drop default;
alter table projects alter column project_code drop default;

-- ---------------------------------------------------------------------------
-- manager_profiles
-- ---------------------------------------------------------------------------

create function private.assign_manager_code() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if NEW.manager_code is not null then
    raise exception 'manager_code é gerado automaticamente pelo sistema e não pode ser informado no insert';
  end if;

  -- Roles with BYPASSRLS (postgres, service_role — same attribute RLS
  -- itself checks to decide whether to skip policies at all) run
  -- migrations/seed/administrative scripts outside any Data API session;
  -- auth.uid() resolves to nothing for them, so the ordinary owner/admin
  -- role check below would wrongly block seed.sql. `current_user` here
  -- is the real caller (this function is security invoker, not
  -- definer), so this check is meaningful — see the migration header for
  -- why that distinction matters.
  if not exists (select 1 from pg_catalog.pg_roles where rolname = current_user and rolbypassrls)
    and not private.current_user_is_owner_or_admin() then
    raise exception 'não autorizado a alocar um código de gestor';
  end if;

  NEW.manager_code := private.next_manager_code();
  return NEW;
end;
$$;

comment on function private.assign_manager_code() is
  'Substitui o antigo default de manager_code: só chama nextval (via next_manager_code) depois de confirmar autorização, nunca antes — fecha o consumo indevido de sequência por um insert não autorizado. Mesma regra de autorização de manager_profiles_insert_owner_or_admin, verificada de novo aqui porque o trigger BEFORE INSERT roda antes da policy de RLS ser avaliada. security invoker deliberado — ver cabeçalho da migration.';

create trigger trg_manager_profiles_assign_code
before insert on manager_profiles
for each row execute function private.assign_manager_code();

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------

create function private.assign_project_code() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if NEW.project_code is not null then
    raise exception 'project_code é gerado automaticamente pelo sistema e não pode ser informado no insert';
  end if;

  if not exists (select 1 from pg_catalog.pg_roles where rolname = current_user and rolbypassrls)
    and not (private.current_user_is_owner_or_admin() or private.current_user_has_role('salesperson')) then
    raise exception 'não autorizado a alocar um código de projeto';
  end if;

  NEW.project_code := private.next_project_code();
  return NEW;
end;
$$;

comment on function private.assign_project_code() is
  'Mesma estratégia de assign_manager_code(), espelhando projects_insert_owner_admin_or_salesperson (20260807000002_rls_isolation.sql): só aloca o próximo project_code depois de confirmar owner/admin/vendedor. security invoker deliberado — ver cabeçalho da migration.';

create trigger trg_projects_assign_code
before insert on projects
for each row execute function private.assign_project_code();

notify pgrst, 'reload schema';
