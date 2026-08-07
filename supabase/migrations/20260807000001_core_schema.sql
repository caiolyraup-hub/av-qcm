-- Core schema: organizations, identity, projects, portfolio history,
-- onboarding/design-brief shells and audit log.
--
-- Scope (Day 2, Session 1): local, reproducible SQL for Supabase/Postgres.
-- No remote Supabase project, no RLS policies (Day 2 Session 3), no
-- authentication. Every table that needs organization isolation already
-- carries organization_id so RLS can be added later without a reshape.
--
-- Conventions: snake_case identifiers, uuid primary keys via
-- gen_random_uuid(), timestamptz for every instant, explicit CHECK
-- constraints instead of native enums (native enums are painful to widen
-- later; a CHECK can be replaced by a new migration without a type
-- rewrite).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------
-- Single tenant today (QCM Digital), but every organization-scoped table
-- below carries organization_id from the start so multi-tenant isolation
-- never requires a retrofit.

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- app_users — internal QCM employees (never QCM clients)
-- ---------------------------------------------------------------------------

create table app_users (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  full_name text not null,
  email text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_app_users_organization_id on app_users (organization_id);

-- ---------------------------------------------------------------------------
-- roles / user_roles — roles are accumulable per DOMAIN.md 3.1: one person
-- keeps a single manager_code even while holding several roles.
-- ---------------------------------------------------------------------------

create table roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  constraint roles_code_format check (code ~ '^[a-z_]+$')
);

create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users (id),
  role_id uuid not null references roles (id),
  assigned_at timestamptz not null default now(),
  unique (user_id, role_id)
);

create index idx_user_roles_user_id on user_roles (user_id);
create index idx_user_roles_role_id on user_roles (role_id);

-- ---------------------------------------------------------------------------
-- Manager code generation (3 digits, 001-999, 001 reserved for Caio by
-- being the first row seeded) and project code generation (5 digits,
-- 00001-99999). Sequences guarantee no two concurrent inserts can collide;
-- exhausting the range raises a controlled error instead of failing
-- silently or wrapping around into reuse.
-- ---------------------------------------------------------------------------

create sequence manager_code_seq as integer start with 1 increment by 1;
create sequence project_code_seq as integer start with 1 increment by 1;

create function next_manager_code() returns text
language plpgsql as $$
declare
  v_next integer;
begin
  v_next := nextval('manager_code_seq');
  if v_next > 999 then
    raise exception 'manager_code_seq exhausted: no codes left in the 001-999 range';
  end if;
  return lpad(v_next::text, 3, '0');
end;
$$;

create function next_project_code() returns text
language plpgsql as $$
declare
  v_next integer;
begin
  v_next := nextval('project_code_seq');
  if v_next > 99999 then
    raise exception 'project_code_seq exhausted: no codes left in the 00001-99999 range';
  end if;
  return lpad(v_next::text, 5, '0');
end;
$$;

-- Shared trigger function: blocks any UPDATE that changes an immutable
-- code column, regardless of which table it fires on.

create function prevent_code_update() returns trigger
language plpgsql as $$
begin
  if TG_TABLE_NAME = 'manager_profiles' and NEW.manager_code is distinct from OLD.manager_code then
    raise exception 'manager_code is immutable and cannot be changed after creation';
  end if;
  if TG_TABLE_NAME = 'projects' and NEW.project_code is distinct from OLD.project_code then
    raise exception 'project_code is immutable and cannot be changed after creation';
  end if;
  return NEW;
end;
$$;

-- ---------------------------------------------------------------------------
-- manager_profiles — one manager_code per person, regardless of how many
-- roles they hold (DOMAIN.md 5.1).
-- ---------------------------------------------------------------------------

create table manager_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  user_id uuid not null unique references app_users (id),
  manager_code text not null unique default next_manager_code(),
  created_at timestamptz not null default now(),
  constraint manager_profiles_code_format check (manager_code ~ '^[0-9]{3}$')
);

create index idx_manager_profiles_organization_id on manager_profiles (organization_id);
create index idx_manager_profiles_manager_code on manager_profiles (manager_code);

create trigger trg_manager_profiles_immutable_code
before update on manager_profiles
for each row execute function prevent_code_update();

-- ---------------------------------------------------------------------------
-- companies / decision_makers — clients, never system users
-- (PRODUCT.md: clients never have login or access).
-- ---------------------------------------------------------------------------

create table companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  name text not null,
  segment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_companies_organization_id on companies (organization_id);

create table decision_makers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies (id),
  full_name text not null,
  contact_info text,
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Composite unique key so `projects` can enforce, via its own composite
  -- FK below, that a project's decision_maker always belongs to that same
  -- project's company. Redundant with the primary key for uniqueness
  -- purposes, but required by Postgres to be the target of a composite FK.
  constraint decision_makers_id_company_unique unique (id, company_id)
);

create index idx_decision_makers_company_id on decision_makers (company_id);

-- ---------------------------------------------------------------------------
-- projects — internal uuid as primary key, 5-digit project_code as the
-- human identifier (DECISIONS.md: UUID interno dos projetos). Company and
-- decision-maker names stay mutable on their own tables; projects
-- reference them by id rather than duplicating the name.
-- ---------------------------------------------------------------------------

create table projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  project_code text not null unique default next_project_code(),
  company_id uuid not null references companies (id),
  decision_maker_id uuid references decision_makers (id),
  current_manager_id uuid references manager_profiles (id),
  stage text not null default 'draft',
  health text not null default 'healthy',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint projects_code_format check (project_code ~ '^[0-9]{5}$'),
  constraint projects_stage_check check (
    stage in (
      'draft',
      'onboarding',
      'production',
      'approval',
      'launch_window',
      'ramp_up',
      'delivery',
      'scale',
      'paused',
      'closed',
      'archived'
    )
  ),
  constraint projects_health_check check (
    health in ('healthy', 'attention', 'risk', 'critical')
  ),
  -- Composite FK against decision_makers(id, company_id): when a decision
  -- maker is set, it must belong to this project's own company. Without
  -- this, nothing stops a project from pointing at another company's
  -- decision maker. NULL decision_maker_id still passes (MATCH SIMPLE).
  constraint projects_decision_maker_company_fk foreign key (decision_maker_id, company_id) references decision_makers (id, company_id)
);

create index idx_projects_organization_id on projects (organization_id);
create index idx_projects_project_code on projects (project_code);
create index idx_projects_current_manager_id on projects (current_manager_id);
create index idx_projects_stage on projects (stage);
create index idx_projects_health on projects (health);

create trigger trg_projects_immutable_code
before update on projects
for each row execute function prevent_code_update();

-- ---------------------------------------------------------------------------
-- project_assignments — append-only assignment/transfer history
-- (DATA_MODEL.md: atribuição/transferência nunca sobrescreve, cada
-- transferência é um novo registro). A transfer closes the current row
-- (unassigned_at) and inserts a new one; it never updates manager_id in
-- place. This single table stands in for "project_transfer_events ou
-- histórico equivalente" — a transfer is simply an assignment row with a
-- predecessor.
-- ---------------------------------------------------------------------------

create table project_assignments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id),
  manager_id uuid not null references manager_profiles (id),
  assigned_by uuid references app_users (id),
  assigned_at timestamptz not null default now(),
  unassigned_at timestamptz,
  reason text,
  is_current boolean not null default true,
  constraint project_assignments_dates_check check (
    unassigned_at is null or unassigned_at >= assigned_at
  ),
  -- Couples is_current to unassigned_at so the two columns can never say
  -- different things about the same row (e.g. is_current = true on a row
  -- that was already closed out).
  constraint project_assignments_current_consistency check (
    (is_current and unassigned_at is null)
    or (not is_current and unassigned_at is not null)
  )
);

create index idx_project_assignments_project_id on project_assignments (project_id);
create index idx_project_assignments_manager_id on project_assignments (manager_id);

-- "Um projeto tem sempre um único gestor responsável em um dado instante"
-- (docs/DOMAIN.md invariantes, seção 8) — enforced here, not just assumed
-- by the application: at most one is_current row per project.
create unique index uq_project_assignments_one_current_per_project
  on project_assignments (project_id)
  where is_current;

-- Supports the Session 3 RLS pattern "gestor vê apenas os projetos que
-- gerencia atualmente" (WHERE manager_id = :current_manager AND is_current).
create index idx_project_assignments_manager_current
  on project_assignments (manager_id)
  where is_current;

-- Append-only history: an assignment row may only be closed out
-- (unassigned_at/is_current set once) — never have its project, manager,
-- author, original timestamp or reason rewritten, and never deleted.
create function prevent_assignment_history_rewrite() returns trigger
language plpgsql as $$
begin
  if NEW.project_id is distinct from OLD.project_id
    or NEW.manager_id is distinct from OLD.manager_id
    or NEW.assigned_by is distinct from OLD.assigned_by
    or NEW.assigned_at is distinct from OLD.assigned_at
    or NEW.reason is distinct from OLD.reason then
    raise exception 'project_assignments rows are append-only: only unassigned_at/is_current may change, to close an assignment';
  end if;
  return NEW;
end;
$$;

create function prevent_assignment_delete() returns trigger
language plpgsql as $$
begin
  raise exception 'project_assignments is append-only: DELETE is not allowed';
end;
$$;

create trigger trg_project_assignments_append_only
before update on project_assignments
for each row execute function prevent_assignment_history_rewrite();

create trigger trg_project_assignments_no_delete
before delete on project_assignments
for each row execute function prevent_assignment_delete();

-- ---------------------------------------------------------------------------
-- onboarding_records / design_brief_versions — versioned shells only.
-- The 26-field onboarding contract and 17-field design brief contract
-- (DATA_MODEL.md) are not enforced as individual columns this session;
-- `data` holds the structured payload once the Day 11 workflow implements
-- it. Versioning exists now so the future 14-day-window rule (Q-MEM-01,
-- still open) has something to attach to without another migration.
-- ---------------------------------------------------------------------------

create table onboarding_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id),
  version integer not null default 1,
  status text not null default 'in_progress',
  data jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  confirmed_by uuid references app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version),
  constraint onboarding_records_status_check check (status in ('in_progress', 'completed')),
  constraint onboarding_records_completed_consistency check (
    (status = 'completed' and completed_at is not null)
    or (status = 'in_progress' and completed_at is null)
  )
);

create index idx_onboarding_records_project_id on onboarding_records (project_id);

create table design_brief_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id),
  version integer not null default 1,
  status text not null default 'in_progress',
  data jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version),
  constraint design_brief_versions_status_check check (status in ('in_progress', 'completed')),
  constraint design_brief_versions_completed_consistency check (
    (status = 'completed' and completed_at is not null)
    or (status = 'in_progress' and completed_at is null)
  )
);

create index idx_design_brief_versions_project_id on design_brief_versions (project_id);

-- ---------------------------------------------------------------------------
-- audit_logs — the eleven fields required by DOMAIN.md 5.12: actor,
-- assistant used, timestamp, action type, affected object, related
-- project/user, previous/new value, result, correlation id, justification.
-- Append-only at the database level: no UPDATE or DELETE is permitted
-- through any role, which is the strategy available before RLS exists
-- (Day 2 Session 3 adds who may SELECT).
-- ---------------------------------------------------------------------------

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  actor_user_id uuid references app_users (id),
  actor_assistant text,
  action_type text not null,
  target_table text,
  target_id uuid,
  related_project_id uuid references projects (id),
  related_user_id uuid references app_users (id),
  previous_value jsonb,
  new_value jsonb,
  result text not null default 'success',
  correlation_id uuid not null default gen_random_uuid(),
  justification text,
  created_at timestamptz not null default now(),
  constraint audit_logs_result_check check (result in ('success', 'failure'))
);

create index idx_audit_logs_organization_id on audit_logs (organization_id);
create index idx_audit_logs_related_project_id on audit_logs (related_project_id);
create index idx_audit_logs_actor_user_id on audit_logs (actor_user_id);
create index idx_audit_logs_action_type on audit_logs (action_type);
create index idx_audit_logs_created_at on audit_logs (created_at);

create function prevent_audit_log_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'audit_logs is append-only: % is not allowed', TG_OP;
end;
$$;

create trigger trg_audit_logs_no_update
before update on audit_logs
for each row execute function prevent_audit_log_mutation();

create trigger trg_audit_logs_no_delete
before delete on audit_logs
for each row execute function prevent_audit_log_mutation();
