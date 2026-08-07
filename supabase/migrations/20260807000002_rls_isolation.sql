-- RLS and isolation policies for the core schema.
--
-- Scope (Day 2, Session 3): local, reproducible SQL for Supabase/Postgres.
-- No remote Supabase project, no real authentication (Day 3). This
-- migration only prepares the database-level access barrier: which rows
-- a given authenticated user is allowed to see or change, based on their
-- organization and roles. The application itself does not exist yet, so
-- none of this is exercised end-to-end this session — it is validated by
-- reading the SQL (tests/rls.test.ts) and will be validated against a
-- real Postgres once auth.uid() resolves to a real session (Day 3+).
--
-- Design principles followed throughout this file:
--   * Every policy is scoped `to authenticated` — `anon` never matches
--     any policy here, so an unauthenticated request sees nothing.
--   * No policy uses a bare `using (true)` on a sensitive table. `roles`
--     is the one intentional exception (a static, non-sensitive lookup
--     catalog with no organization scope), documented where it appears.
--   * "Authenticated" is not the same as "authorized" — every policy
--     re-derives the caller's organization/roles from the database
--     (via the helper functions below), never trusts a client-supplied
--     organization_id or role claim.
--   * Helper functions are `security definer` with `search_path = ''`
--     and fully-qualified table names, so they resolve identity/role
--     safely without being reopened by whatever RLS applies to the
--     tables they read internally (this is what avoids the classic RLS
--     recursion problem: "to read my own app_users row I need a policy
--     that already knows who I am").

-- ---------------------------------------------------------------------------
-- Link to Supabase Auth (Day 3 prep, not implemented this session)
-- ---------------------------------------------------------------------------
-- Nullable and unique: no existing row is forced to have one, and no two
-- app_users can ever claim the same Supabase auth identity. Day 3 fills
-- this in when real employee login exists. No foreign key against
-- auth.users(id) on purpose — that schema only exists inside an actual
-- Supabase project, and this migration must stay runnable against any
-- plain Postgres for local/test reproducibility (same reasoning as the
-- rest of this repo's migrations).

alter table app_users add column auth_user_id uuid unique;

comment on column app_users.auth_user_id is
  'Supabase auth.users(id) once real authentication ships (Day 3). Nullable and unrelated to authorization until then — the helper functions below resolve identity through this column.';

-- ---------------------------------------------------------------------------
-- Authorization helper functions
-- ---------------------------------------------------------------------------
-- All security definer, search_path pinned to '' (nothing implicit
-- resolves — every reference below is schema-qualified). Each function
-- does the narrowest possible lookup and returns a single scalar
-- (id/boolean), never a row set — so none of them become a shortcut for
-- reading data the caller shouldn't otherwise see.

create function current_app_user_id() returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id
  from public.app_users
  where auth_user_id = auth.uid();
$$;

comment on function current_app_user_id() is
  'app_users.id for the currently authenticated Supabase user, or null before Day 3 auth exists / if unlinked.';

create function current_organization_id() returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select organization_id
  from public.app_users
  where auth_user_id = auth.uid();
$$;

comment on function current_organization_id() is
  'organizations.id the currently authenticated user belongs to. Every isolation policy in this migration is ultimately anchored to this value, never to a value the client supplies.';

create function current_user_has_role(role_key text) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    join public.roles on public.roles.id = public.user_roles.role_id
    join public.app_users on public.app_users.id = public.user_roles.user_id
    where public.app_users.auth_user_id = auth.uid()
      and public.roles.code = role_key
  );
$$;

comment on function current_user_has_role(text) is
  'True when the current user holds the given role code (owner, administrator, salesperson, manager, operational). Roles are accumulable (docs/DOMAIN.md 3.1), so this can be true for several role_key values at once for the same person.';

create function current_user_is_owner() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_has_role('owner');
$$;

create function current_user_is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_has_role('administrator');
$$;

create function current_user_is_owner_or_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_is_owner() or public.current_user_is_admin();
$$;

comment on function current_user_is_owner_or_admin() is
  'The Rosa/Proprietario and Administrador policy shortcut. Backed by a real role assignment in user_roles (docs/DOMAIN.md 5.12: "deve ser modelado como um papel explicito, nao como excecao hardcoded"), never a hardcoded user id or email.';

create function current_user_can_access_project(target_project_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects
    where public.projects.id = target_project_id
      and public.projects.organization_id = public.current_organization_id()
      and (
        public.current_user_is_owner_or_admin()
        or exists (
          select 1
          from public.project_assignments
          join public.manager_profiles
            on public.manager_profiles.id = public.project_assignments.manager_id
          where public.project_assignments.project_id = target_project_id
            and public.project_assignments.is_current
            and public.manager_profiles.user_id = public.current_app_user_id()
        )
        or (
          -- A salesperson can see a project they (or a colleague) just
          -- registered, up to the point it is handed off to operations.
          -- Once it moves past 'draft' this clause stops matching, and
          -- visibility narrows to the assigned manager / admins only.
          public.current_user_has_role('salesperson')
          and public.projects.stage = 'draft'
        )
      )
  );
$$;

comment on function current_user_can_access_project(uuid) is
  'Read-scope check: owner/admin see any project in their organization; a manager/operational sees only projects they are the current assignment for (project_assignments.is_current); a salesperson additionally sees their organization''s draft (pre-handoff) projects. Always organization-scoped first, so this can never leak a project belonging to a different organization even if the role checks below it pass.';

create function current_user_can_manage_project(target_project_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_can_access_project(target_project_id);
$$;

comment on function current_user_can_manage_project(uuid) is
  'Write-scope check for ongoing project management (onboarding records, design briefs, day-to-day project updates). Same rule as read access today; kept as its own function because the two are conceptually different decisions (who may look vs. who may change) and are expected to diverge once role-specific write limits are implemented (see trg_projects_restrict_salesperson_fields below for the one case that already diverges: a salesperson may reach a draft project but not touch its stage/health/manager).';

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------

alter table organizations enable row level security;

create policy organizations_select_own
on organizations
for select
to authenticated
using (id = current_organization_id());

create policy organizations_update_owner_or_admin
on organizations
for update
to authenticated
using (id = current_organization_id() and current_user_is_owner_or_admin())
with check (id = current_organization_id() and current_user_is_owner_or_admin());

-- No insert/delete policy: organizations are provisioned by
-- migration/seed (service role, bypasses RLS), never by the app itself
-- in the MVP — there is no "create a new organization" feature.

-- ---------------------------------------------------------------------------
-- app_users
-- ---------------------------------------------------------------------------

alter table app_users enable row level security;

create policy app_users_select_same_org
on app_users
for select
to authenticated
using (organization_id = current_organization_id());

create policy app_users_insert_owner_or_admin
on app_users
for insert
to authenticated
with check (
  organization_id = current_organization_id()
  and current_user_is_owner_or_admin()
);

create policy app_users_update_owner_or_admin
on app_users
for update
to authenticated
using (
  organization_id = current_organization_id()
  and current_user_is_owner_or_admin()
)
with check (
  organization_id = current_organization_id()
  and current_user_is_owner_or_admin()
);

-- No delete policy: employees are deactivated (is_active = false), never
-- hard-deleted, matching docs/DOMAIN.md ("codigo de gestor... permanece
-- associado ao historico" — the same principle applies to the person).

-- ---------------------------------------------------------------------------
-- roles — static system catalog, not organization-scoped. Read is
-- intentionally open to any authenticated user (role names/descriptions
-- carry no sensitive data); write is left to migrations only, since no
-- policy below grants insert/update/delete to any application role.
-- ---------------------------------------------------------------------------

alter table roles enable row level security;

create policy roles_select_authenticated
on roles
for select
to authenticated
using (true);

-- ---------------------------------------------------------------------------
-- user_roles
-- ---------------------------------------------------------------------------

alter table user_roles enable row level security;

create policy user_roles_select_self_or_admin
on user_roles
for select
to authenticated
using (
  exists (
    select 1
    from app_users
    where app_users.id = user_roles.user_id
      and app_users.organization_id = current_organization_id()
      and (app_users.id = current_app_user_id() or current_user_is_owner_or_admin())
  )
);

create policy user_roles_insert_owner_or_admin
on user_roles
for insert
to authenticated
with check (
  current_user_is_owner_or_admin()
  and exists (
    select 1
    from app_users
    where app_users.id = user_roles.user_id
      and app_users.organization_id = current_organization_id()
  )
);

create policy user_roles_delete_owner_or_admin
on user_roles
for delete
to authenticated
using (
  current_user_is_owner_or_admin()
  and exists (
    select 1
    from app_users
    where app_users.id = user_roles.user_id
      and app_users.organization_id = current_organization_id()
  )
);

-- No update policy: a role assignment is either present or not — role
-- changes are modeled as insert/delete of user_roles rows, never as an
-- update of one (assigned_at should never be back-dated).

-- ---------------------------------------------------------------------------
-- manager_profiles
-- ---------------------------------------------------------------------------

alter table manager_profiles enable row level security;

create policy manager_profiles_select_self_or_admin
on manager_profiles
for select
to authenticated
using (
  organization_id = current_organization_id()
  and (user_id = current_app_user_id() or current_user_is_owner_or_admin())
);

create policy manager_profiles_insert_owner_or_admin
on manager_profiles
for insert
to authenticated
with check (
  organization_id = current_organization_id()
  and current_user_is_owner_or_admin()
);

-- No update/delete policy: manager_code is immutable by trigger since
-- Day 2 Session 1 (trg_manager_profiles_immutable_code) and a manager
-- profile, once granted, is never removed (docs/DOMAIN.md 5.1: "nunca
-- reutilizado"). RLS does not need to re-forbid what the trigger already
-- forbids unconditionally, but no permissive update/delete policy exists
-- either, so there is no path through the app to attempt it.

-- ---------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------

alter table companies enable row level security;

create policy companies_select_scoped
on companies
for select
to authenticated
using (
  organization_id = current_organization_id()
  and (
    current_user_is_owner_or_admin()
    or current_user_has_role('salesperson')
    or exists (
      select 1
      from projects
      where projects.company_id = companies.id
        and current_user_can_access_project(projects.id)
    )
  )
);

create policy companies_insert_scoped
on companies
for insert
to authenticated
with check (
  organization_id = current_organization_id()
  and (current_user_is_owner_or_admin() or current_user_has_role('salesperson'))
);

create policy companies_update_scoped
on companies
for update
to authenticated
using (
  organization_id = current_organization_id()
  and (
    current_user_is_owner_or_admin()
    or current_user_has_role('salesperson')
    or exists (
      select 1
      from projects
      where projects.company_id = companies.id
        and current_user_can_manage_project(projects.id)
    )
  )
)
with check (organization_id = current_organization_id());

-- No delete policy: a company with projects attached should never be
-- removable through the common path (docs/DOMAIN.md: clients persist as
-- history even after a project ends).

-- ---------------------------------------------------------------------------
-- decision_makers — no organization_id of its own (Day 2 Session 2
-- decision: isolate via the company it belongs to, see DATA_MODEL.md
-- "Preparacao para RLS").
-- ---------------------------------------------------------------------------

alter table decision_makers enable row level security;

create policy decision_makers_select_scoped
on decision_makers
for select
to authenticated
using (
  exists (
    select 1
    from companies
    where companies.id = decision_makers.company_id
      and companies.organization_id = current_organization_id()
      and (
        current_user_is_owner_or_admin()
        or current_user_has_role('salesperson')
        or exists (
          select 1
          from projects
          where projects.company_id = companies.id
            and current_user_can_access_project(projects.id)
        )
      )
  )
);

create policy decision_makers_insert_scoped
on decision_makers
for insert
to authenticated
with check (
  exists (
    select 1
    from companies
    where companies.id = decision_makers.company_id
      and companies.organization_id = current_organization_id()
      and (current_user_is_owner_or_admin() or current_user_has_role('salesperson'))
  )
);

create policy decision_makers_update_scoped
on decision_makers
for update
to authenticated
using (
  exists (
    select 1
    from companies
    where companies.id = decision_makers.company_id
      and companies.organization_id = current_organization_id()
      and (
        current_user_is_owner_or_admin()
        or current_user_has_role('salesperson')
        or exists (
          select 1
          from projects
          where projects.company_id = companies.id
            and current_user_can_manage_project(projects.id)
        )
      )
  )
)
with check (
  exists (
    select 1
    from companies
    where companies.id = decision_makers.company_id
      and companies.organization_id = current_organization_id()
  )
);

-- No delete policy, same reasoning as companies.

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------

alter table projects enable row level security;

create policy projects_select_scoped
on projects
for select
to authenticated
using (current_user_can_access_project(id));

create policy projects_insert_owner_admin_or_salesperson
on projects
for insert
to authenticated
with check (
  organization_id = current_organization_id()
  and (current_user_is_owner_or_admin() or current_user_has_role('salesperson'))
);

create policy projects_update_scoped
on projects
for update
to authenticated
using (
  current_user_can_manage_project(id)
  or (
    organization_id = current_organization_id()
    and current_user_has_role('salesperson')
    and stage = 'draft'
  )
)
with check (organization_id = current_organization_id());

-- No delete policy: a project is archived (stage = 'archived'), never
-- removed — the project_code must never be freed for reuse
-- (docs/DOMAIN.md 5.1).

-- Column-level guard on top of the row-level policy above: the update
-- policy lets a salesperson reach a draft project (e.g. to fix a
-- company/decision-maker typo before handoff), but that must never
-- extend to reassigning the manager or moving the operational
-- stage/health — those are the assigned manager's or an admin's call
-- (docs/THREAT_MODEL.md T-03). RLS alone cannot express a column-level
-- restriction, hence the trigger.

create function prevent_salesperson_project_field_changes() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.current_user_is_owner_or_admin() then
    return NEW;
  end if;

  if exists (
    select 1
    from public.project_assignments
    join public.manager_profiles
      on public.manager_profiles.id = public.project_assignments.manager_id
    where public.project_assignments.project_id = NEW.id
      and public.project_assignments.is_current
      and public.manager_profiles.user_id = public.current_app_user_id()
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

create trigger trg_projects_restrict_salesperson_fields
before update on projects
for each row execute function prevent_salesperson_project_field_changes();

-- ---------------------------------------------------------------------------
-- project_assignments — history stays owner/admin-only to write, on top
-- of the append-only triggers already in place since Day 2 Session 2
-- (trg_project_assignments_append_only, trg_project_assignments_no_delete).
-- ---------------------------------------------------------------------------

alter table project_assignments enable row level security;

create policy project_assignments_select_scoped
on project_assignments
for select
to authenticated
using (current_user_can_access_project(project_id));

create policy project_assignments_insert_owner_or_admin
on project_assignments
for insert
to authenticated
with check (
  current_user_is_owner_or_admin()
  and exists (
    select 1
    from projects
    where projects.id = project_assignments.project_id
      and projects.organization_id = current_organization_id()
  )
);

create policy project_assignments_update_owner_or_admin
on project_assignments
for update
to authenticated
using (
  current_user_is_owner_or_admin()
  and exists (
    select 1
    from projects
    where projects.id = project_assignments.project_id
      and projects.organization_id = current_organization_id()
  )
)
with check (current_user_is_owner_or_admin());

-- No delete policy — and even if one were added by mistake, the Session
-- 2 trigger trg_project_assignments_no_delete rejects every DELETE
-- unconditionally, at the table level, regardless of RLS.

-- ---------------------------------------------------------------------------
-- onboarding_records / design_brief_versions
-- ---------------------------------------------------------------------------

alter table onboarding_records enable row level security;

create policy onboarding_records_select_scoped
on onboarding_records
for select
to authenticated
using (current_user_can_access_project(project_id));

create policy onboarding_records_insert_scoped
on onboarding_records
for insert
to authenticated
with check (current_user_can_manage_project(project_id));

create policy onboarding_records_update_scoped
on onboarding_records
for update
to authenticated
using (current_user_can_manage_project(project_id))
with check (current_user_can_manage_project(project_id));

-- No delete policy: onboarding is versioned, never removed
-- (docs/RETENTION.md section 1).

alter table design_brief_versions enable row level security;

create policy design_brief_versions_select_scoped
on design_brief_versions
for select
to authenticated
using (current_user_can_access_project(project_id));

create policy design_brief_versions_insert_scoped
on design_brief_versions
for insert
to authenticated
with check (current_user_can_manage_project(project_id));

create policy design_brief_versions_update_scoped
on design_brief_versions
for update
to authenticated
using (current_user_can_manage_project(project_id))
with check (current_user_can_manage_project(project_id));

-- No delete policy: versioned, never removed (docs/RETENTION.md section 2).

-- ---------------------------------------------------------------------------
-- audit_logs — insertable by any authenticated org member (that is how
-- an event gets recorded at all), but a caller can only attribute an
-- event to themselves or leave it system-authored (actor_user_id null);
-- forging another person's actor_user_id is rejected. No update/delete
-- policy is defined at all — even a misconfigured policy could not
-- reopen this, because trg_audit_logs_no_update/trg_audit_logs_no_delete
-- (Day 2 Session 1) reject those operations unconditionally, before RLS
-- is even consulted.
-- ---------------------------------------------------------------------------

alter table audit_logs enable row level security;

create policy audit_logs_select_scoped
on audit_logs
for select
to authenticated
using (
  organization_id = current_organization_id()
  and (
    current_user_is_owner_or_admin()
    or actor_user_id = current_app_user_id()
    or (related_project_id is not null and current_user_can_access_project(related_project_id))
  )
);

create policy audit_logs_insert_scoped
on audit_logs
for insert
to authenticated
with check (
  organization_id = current_organization_id()
  and (actor_user_id is null or actor_user_id = current_app_user_id())
);

comment on policy audit_logs_insert_scoped on audit_logs is
  'Any authenticated org member can write an audit event (that is how the app records one at all — see docs/RLS.md), but only as themselves or as a system event (actor_user_id null); nobody can attribute an action to another user. Preferably this insert path is superseded by a dedicated backend/service-role function once one exists (see docs/THREAT_MODEL.md T-04) — this policy is the safe default until then, not the final design.';
