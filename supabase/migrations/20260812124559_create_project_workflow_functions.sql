-- Atomic transaction boundaries for the Day 5, Session 3 project workflow:
-- create a client/project, and assign/transfer a project between managers.
--
-- Both functions are `security invoker` (never `security definer`) — the
-- same lesson already learned twice in this project (harden_code_
-- allocation_boundary.sql, protect_owner_role_invariants.sql):
-- `security definer` would flip `current_user`/RLS evaluation to the
-- function owner, silently disabling the very authorization this session
-- adds. Running as invoker means every read/write below still goes through
-- the exact same RLS policies as a raw client request would — the explicit
-- role checks inside each function are a second, independent layer (defense
-- in depth), never a replacement for RLS.
--
-- `search_path` is pinned to '' and every object reference is schema-
-- qualified, for the same reason as every other function in this project
-- (search_path hijacking). Both functions live in `public` deliberately —
-- they are the intentional Data API surface the browser calls, unlike the
-- `private` helpers.

-- ---------------------------------------------------------------------------
-- create_client_project — atomic company + decision-maker + project +
-- audit event. Implements only the "new client" path (Fluxo 1 in
-- docs/FLOWS.md): registering a project against an *existing* company or
-- decision-maker is a distinct, not-yet-designed product flow (would need
-- a decision on how the UI disambiguates "new" vs "existing" without
-- ambiguity) — left open, tracked in docs/OPEN_QUESTIONS.md, not
-- implemented here (AGENTS.md seção 6: escopo mínimo, decisão registrada).
--
-- project_code is never accepted as a parameter — the existing
-- trg_projects_assign_code trigger (harden_code_allocation_boundary.sql)
-- remains the only path that calls next_project_code(), unchanged by this
-- migration. stage/health are never accepted either — both keep their
-- column defaults ('draft'/'healthy'), so a salesperson-created project
-- always starts in the pre-handoff state the RLS/trigger design already
-- expects (projects_update_scoped, trg_projects_restrict_salesperson_
-- fields). current_manager_id is left null: this session's schema
-- decision (T-16 in docs/THREAT_MODEL.md) is that a project is created
-- unassigned and picked up by the separate assignment flow
-- (transfer_project_manager below), not assigned inline at creation.
-- ---------------------------------------------------------------------------

create function public.create_client_project(
  p_company_name text,
  p_company_segment text,
  p_decision_maker_name text,
  p_decision_maker_contact text
) returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_company_name text;
  v_decision_maker_name text;
  v_company_id uuid;
  v_decision_maker_id uuid;
  v_project_id uuid;
  v_project_code text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  -- Mirrors projects_insert_owner_admin_or_salesperson exactly (same set of
  -- roles allowed to create a project) — checked here, before any insert,
  -- so an unauthorized call fails before touching companies/decision_makers
  -- at all, not just before the project row.
  if not (
    private.current_user_is_owner_or_admin()
    or private.current_user_has_role('salesperson')
  ) then
    raise exception 'não autorizado a criar projetos';
  end if;

  v_company_name := nullif(btrim(p_company_name), '');
  v_decision_maker_name := nullif(btrim(p_decision_maker_name), '');

  if v_company_name is null then
    raise exception 'nome da empresa é obrigatório';
  end if;

  if v_decision_maker_name is null then
    raise exception 'nome do decisor é obrigatório';
  end if;

  insert into public.companies (organization_id, name, segment)
  values (v_org_id, v_company_name, nullif(btrim(p_company_segment), ''))
  returning id into v_company_id;

  insert into public.decision_makers (company_id, full_name, contact_info)
  values (
    v_company_id,
    v_decision_maker_name,
    nullif(btrim(p_decision_maker_contact), '')
  )
  returning id into v_decision_maker_id;

  -- id/organization_id/company_id/decision_maker_id only — project_code,
  -- stage and health are deliberately absent from this insert list so the
  -- trigger/column defaults are what fill them, never a value threaded
  -- through from the browser.
  insert into public.projects (organization_id, company_id, decision_maker_id)
  values (v_org_id, v_company_id, v_decision_maker_id)
  returning id, project_code into v_project_id, v_project_code;

  insert into public.audit_logs (
    organization_id,
    actor_user_id,
    action_type,
    target_table,
    target_id,
    related_project_id,
    new_value,
    result
  ) values (
    v_org_id,
    v_actor_id,
    'project_created',
    'projects',
    v_project_id,
    v_project_id,
    jsonb_build_object(
      'project_code', v_project_code,
      'company_id', v_company_id,
      'decision_maker_id', v_decision_maker_id
    ),
    'success'
  );

  return v_project_code;
end;
$$;

comment on function public.create_client_project(text, text, text, text) is
  'Fronteira transacional única para o fluxo "novo cliente" (Fluxo 1, docs/FLOWS.md): empresa + decisor + projeto + evento de auditoria, tudo ou nada. security invoker deliberado — RLS e os triggers de alocação de código continuam sendo a barreira real; a checagem de papel aqui é defesa em profundidade, não substituição. Não aceita project_code, stage, health nem current_manager_id do chamador.';

revoke execute on function public.create_client_project(text, text, text, text) from public;
revoke execute on function public.create_client_project(text, text, text, text) from anon;
grant execute on function public.create_client_project(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- transfer_project_manager — atomic assignment/transfer.
--
-- Covers both "first assignment" (project has no current row in
-- project_assignments) and "transfer" (project already has one) with the
-- same function, exactly mirroring the schema decision already documented
-- in DECISIONS.md: project_assignments is a single append-only table, a
-- transfer is just an assignment with a predecessor, never a distinct
-- table or code path. Identifies the project and the target manager by
-- their public codes (project_code / manager_code) — never a UUID from the
-- browser — and returns nothing the caller doesn't already know.
--
-- Restricted, like the existing project_assignments RLS policies
-- (project_assignments_insert_owner_or_admin /
-- project_assignments_update_owner_or_admin, 20260807000002_rls_
-- isolation.sql), to owner/administrator — matches docs/PERMISSIONS.md
-- `projects.transfer` (only Proprietário/Administrador) and Fluxo 17
-- (docs/FLOWS.md: transferência sempre por decisão humana do
-- Proprietário/Rosa, nunca automática).
-- ---------------------------------------------------------------------------

create function public.transfer_project_manager(
  p_project_code text,
  p_manager_code text,
  p_reason text default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_project_id uuid;
  v_current_assignment_id uuid;
  v_current_manager_profile_id uuid;
  v_new_manager_profile_id uuid;
  v_new_manager_user_id uuid;
  v_new_manager_active boolean;
  v_new_manager_is_manager boolean;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  if not private.current_user_is_owner_or_admin() then
    raise exception 'não autorizado a atribuir ou transferir projetos';
  end if;

  -- Locks the project row for the rest of this transaction, so a second
  -- concurrent transfer attempt on the same project blocks here until this
  -- one commits or rolls back, instead of racing past the current-
  -- assignment check below. RLS (projects_select_scoped) still applies —
  -- an owner/admin only ever locks a row inside their own organization,
  -- which is also why a cross-organization or nonexistent project_code
  -- produces the exact same "not found" outcome (zero rows), never a
  -- different error that would confirm the row exists elsewhere.
  select id into v_project_id
  from public.projects
  where project_code = p_project_code
  for update;

  if v_project_id is null then
    raise exception 'projeto não encontrado';
  end if;

  select id, user_id into v_new_manager_profile_id, v_new_manager_user_id
  from public.manager_profiles
  where manager_code = p_manager_code
    and organization_id = v_org_id;

  if v_new_manager_profile_id is null then
    raise exception 'gestor não encontrado';
  end if;

  select is_active into v_new_manager_active
  from public.app_users
  where id = v_new_manager_user_id;

  if not coalesce(v_new_manager_active, false) then
    raise exception 'o gestor indicado está inativo e não pode receber projetos';
  end if;

  select private.user_has_role_code(v_new_manager_user_id, 'manager')
    into v_new_manager_is_manager;

  if not coalesce(v_new_manager_is_manager, false) then
    raise exception 'o usuário indicado não tem o papel de gestor';
  end if;

  -- Locks the current assignment row (if any) too, so nothing else can
  -- close/insert around it between this read and the writes below.
  select id, manager_id into v_current_assignment_id, v_current_manager_profile_id
  from public.project_assignments
  where project_id = v_project_id
    and is_current
  for update;

  if v_current_manager_profile_id = v_new_manager_profile_id then
    raise exception 'o projeto já está atribuído a este gestor';
  end if;

  if v_current_assignment_id is not null then
    update public.project_assignments
    set unassigned_at = now(), is_current = false
    where id = v_current_assignment_id;
  end if;

  insert into public.project_assignments (project_id, manager_id, assigned_by, reason)
  values (v_project_id, v_new_manager_profile_id, v_actor_id, nullif(btrim(p_reason), ''));

  update public.projects
  set current_manager_id = v_new_manager_profile_id
  where id = v_project_id;

  insert into public.audit_logs (
    organization_id,
    actor_user_id,
    action_type,
    target_table,
    target_id,
    related_project_id,
    previous_value,
    new_value,
    result
  ) values (
    v_org_id,
    v_actor_id,
    case
      when v_current_assignment_id is null then 'project_assigned'
      else 'project_transferred'
    end,
    'project_assignments',
    v_project_id,
    v_project_id,
    case
      when v_current_manager_profile_id is null then null
      else jsonb_build_object('manager_id', v_current_manager_profile_id)
    end,
    jsonb_build_object('manager_id', v_new_manager_profile_id),
    'success'
  );
end;
$$;

comment on function public.transfer_project_manager(text, text, text) is
  'Fronteira transacional única para atribuição inicial e transferência (mesma operação, docs/DECISIONS.md: project_assignments é apensável e única). Bloqueia a linha do projeto e a atribuição atual (SELECT ... FOR UPDATE) para serializar transferências concorrentes. security invoker deliberado — RLS de project_assignments/projects continua sendo a barreira real. Restrito a owner/administrator, espelhando project_assignments_insert_owner_or_admin/project_assignments_update_owner_or_admin.';

revoke execute on function public.transfer_project_manager(text, text, text) from public;
revoke execute on function public.transfer_project_manager(text, text, text) from anon;
grant execute on function public.transfer_project_manager(text, text, text) to authenticated;

notify pgrst, 'reload schema';
