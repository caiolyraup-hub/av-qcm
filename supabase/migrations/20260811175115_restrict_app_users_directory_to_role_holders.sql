-- Closes excessive same-organization visibility for a linked user with no
-- valid application role (Day 5, Session 2 threat review).
--
-- app_users_select_same_org (20260807000002_rls_isolation.sql) let any
-- authenticated user read every app_users row in their own organization —
-- the full internal directory — with no role check at all. The
-- application's own permission model is deny-by-default
-- (docs/PERMISSIONS.md: hasPermission/hasAnyPermission/hasAllPermissions
-- never grant a permission no role explicitly lists), and `users.view` is
-- documented as granted only to Proprietário/Administrador — but nothing
-- in the database enforced even the much weaker "at least holds some
-- recognized role" bar. A linked app_users row with zero rows in
-- user_roles (or only an unrecognized/corrupted role code) could still
-- browse every colleague's name, email and active status.
--
-- Fix: a user may always read their own row (needed for
-- getCurrentUser()/src/server/auth/current-user.ts to keep resolving a
-- valid session — unconditional, independent of role), and may read the
-- rest of the organization's directory only while holding at least one
-- of the five recognized role codes. An unrecognized role code does not
-- count — deny-by-default extends to a corrupted/future role value the
-- same way docs/PERMISSIONS.md already requires of the application layer
-- (permissionsForRoles' fallback for an unknown role).
--
-- This intentionally does not narrow visibility further, to exactly
-- owner/administrator matching `users.view` in docs/PERMISSIONS.md —
-- docs/RLS.md seção 9 already documents that RLS is allowed to be broader
-- than the application's permission matrix (the matrix may be equal or
-- more restrictive than RLS, never the reverse); salesperson/manager/
-- operational directory visibility at the database layer is an existing,
-- documented asymmetry, not something this session was asked to close.
-- Only the no-role gap is in scope here.

-- Deciding "does the querying user hold any recognized role" needs its
-- own SECURITY DEFINER helper rather than a raw EXISTS against
-- user_roles/roles inline in the policy below: user_roles' own SELECT
-- policy (user_roles_select_self_or_admin,
-- 20260807000002_rls_isolation.sql) reads back from app_users to decide
-- self-or-admin — an app_users policy that queried user_roles directly
-- (evaluated under the same `authenticated` role, not bypassing RLS)
-- would re-enter app_users' own policy through that user_roles policy,
-- which Postgres correctly refuses to evaluate
-- ("infinite recursion detected in policy for relation app_users") —
-- reproduced against the real linked project while drafting this
-- migration, not a hypothetical. Every existing helper function in
-- docs/RLS.md already avoids this the same way: SECURITY DEFINER,
-- `search_path = ''`, so its internal reads run as the function owner
-- (postgres, BYPASSRLS) and never re-trigger RLS on the tables it reads.

create function private.current_user_has_any_recognized_role() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = private.current_app_user_id()
      and r.code in ('owner', 'administrator', 'salesperson', 'manager', 'operational')
  );
$$;

comment on function private.current_user_has_any_recognized_role() is
  'Usado por app_users_select_same_org para distinguir um usuário vinculado sem papel nenhum (ou com um código de papel não reconhecido, negado por padrão) de qualquer usuário com pelo menos um dos cinco papéis do sistema.';

drop policy app_users_select_same_org on app_users;

create policy app_users_select_same_org
on app_users
for select
to authenticated
using (
  organization_id = private.current_organization_id()
  and (
    id = private.current_app_user_id()
    or private.current_user_has_any_recognized_role()
  )
);

comment on policy app_users_select_same_org on app_users is
  'Autoleitura sempre permitida (getCurrentUser precisa resolver a própria sessão mesmo sem papel). Ver o restante do diretório da organização exige pelo menos um papel reconhecido do próprio usuário que consulta — um usuário vinculado sem papel nenhum (ou com um código de papel não reconhecido) só enxerga a própria linha.';
