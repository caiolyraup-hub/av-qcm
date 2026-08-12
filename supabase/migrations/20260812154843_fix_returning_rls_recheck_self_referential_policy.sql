-- CRITICAL bug found and reproduced against the real remote Postgres while
-- extending the RLS persona verifier for tasks (Day 6, Session 1) — this
-- also affects `create_client_project` from Day 5, Session 3, already
-- live in production and never previously exercised end-to-end for a
-- successful call (the persona test only ever exercised the unauthorized-
-- rejection path, deliberately, to avoid consuming a real project_code).
--
-- Root cause, isolated with a minimal reproduction outside any of this
-- project's functions (a throwaway function doing nothing but the insert
-- itself): `INSERT ... RETURNING <col>` re-checks the table's SELECT RLS
-- policy against the newly inserted row before returning it (this part is
-- documented Postgres behavior). Where that SELECT policy is a plain
-- comparison against NEW's own columns (e.g. `organization_id = ...`), the
-- recheck works fine. But where the policy's USING clause calls a
-- function that re-queries the *same table* by id to decide visibility —
-- exactly what `current_user_can_access_project(id)` and this session's
-- new `current_user_can_access_task(id)` both do — that nested lookup
-- does not see the row the outer INSERT just created, even though the
-- exact same row is correctly visible to any subsequent, separate
-- statement in the same transaction. The failure surfaces as a generic
-- `new row violates row-level security policy`, with no indication of
-- which check failed, which is why it went unnoticed until reproduced in
-- isolation with a disposable temporary function outside any policy
-- machinery.
--
-- Fix: never rely on `RETURNING ... INTO` for a table whose SELECT policy
-- self-references the same table by id. Generate the primary key
-- explicitly (`gen_random_uuid()`) before the INSERT and use that known
-- value directly — the value was always available without needing to
-- read it back, so this removes the dependency on the broken RETURNING
-- recheck entirely rather than working around its symptom.
--
-- `companies`/`decision_makers` inserts inside create_client_project keep
-- their `RETURNING ... INTO` — their SELECT policies satisfy the caller's
-- role (`current_user_is_owner_or_admin()` or `current_user_has_role(
-- 'salesperson')`) directly against NEW's own columns / role state, never
-- through a nested self-referential subquery, so they were never affected
-- by this bug — verified by isolated reproduction before writing this
-- migration, not assumed.
--
-- `task_recurrence_occurrences` (created by generate_task_occurrence,
-- 20260812151304_create_task_workflow_functions.sql) keeps its
-- `RETURNING ... INTO` too — its SELECT policy checks
-- `task_recurrence_rules` (a different, already-existing table at insert
-- time), never itself, so it does not hit this bug either.

create or replace function public.create_client_project(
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

  -- Explicit id, no RETURNING — see migration header. project_code and
  -- id/organization_id/company_id/decision_maker_id are still the only
  -- columns this insert ever sets: stage/health/project_code remain
  -- entirely trigger/column-default driven, never threaded from the
  -- browser.
  v_project_id := gen_random_uuid();

  insert into public.projects (id, organization_id, company_id, decision_maker_id)
  values (v_project_id, v_org_id, v_company_id, v_decision_maker_id);

  select project_code into v_project_code
  from public.projects
  where id = v_project_id;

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
  'Fronteira transacional única para o fluxo "novo cliente" (Fluxo 1, docs/FLOWS.md): empresa + decisor + projeto + evento de auditoria, tudo ou nada. security invoker deliberado — RLS e os triggers de alocação de código continuam sendo a barreira real; a checagem de papel aqui é defesa em profundidade, não substituição. Não aceita project_code, stage, health nem current_manager_id do chamador. project_code é lido de volta por um SELECT comum após o insert (não por RETURNING) — ver 20260812154843_fix_returning_rls_recheck_self_referential_policy.sql para o motivo.';

create or replace function public.create_task(
  p_title text,
  p_description text default null,
  p_project_id uuid default null,
  p_responsible_user_id uuid default null,
  p_due_date date default null,
  p_due_time time default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_title text;
  v_task_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  if not private.current_user_has_any_recognized_role() then
    raise exception 'não autorizado a criar tarefas';
  end if;

  v_title := nullif(btrim(p_title), '');
  if v_title is null then
    raise exception 'título da tarefa é obrigatório';
  end if;

  if p_project_id is not null and not private.current_user_can_manage_project(p_project_id) then
    raise exception 'projeto não encontrado';
  end if;

  if p_responsible_user_id is not null and not exists (
    select 1 from public.app_users
    where id = p_responsible_user_id and organization_id = v_org_id
  ) then
    raise exception 'responsável não encontrado';
  end if;

  if p_due_time is not null and p_due_date is null then
    raise exception 'hora do prazo exige uma data de prazo';
  end if;

  -- Explicit id, no RETURNING — see migration header:
  -- current_user_can_access_task(id) re-queries `tasks` by id, and that
  -- nested lookup does not see a row still being returned by the very
  -- statement that created it.
  v_task_id := gen_random_uuid();

  insert into public.tasks (
    id, organization_id, project_id, title, description,
    responsible_user_id, created_by, due_date, due_time
  ) values (
    v_task_id, v_org_id, p_project_id, v_title, nullif(btrim(p_description), ''),
    p_responsible_user_id, v_actor_id, p_due_date, p_due_time
  );

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, related_user_id, new_value, result
  ) values (
    v_org_id, v_actor_id, 'task_created', 'tasks', v_task_id,
    p_project_id, p_responsible_user_id,
    jsonb_build_object('title', v_title, 'status', 'pendente'),
    'success'
  );

  return v_task_id;
end;
$$;

comment on function public.create_task(text, text, uuid, uuid, date, time) is
  'Fronteira transacional única para criação de tarefa: insert + auditoria, tudo ou nada. security invoker deliberado. Rejeita projeto fora do escopo do chamador e responsável de outra organização antes de qualquer insert. id gerado explicitamente antes do insert, sem RETURNING — ver 20260812154843_fix_returning_rls_recheck_self_referential_policy.sql.';

create or replace function public.generate_task_occurrence(
  p_rule_id uuid,
  p_occurrence_date date
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_rule record;
  v_existing_task_id uuid;
  v_new_task_id uuid;
  v_occurrence_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  select * into v_rule from public.task_recurrence_rules where id = p_rule_id for update;

  if v_rule is null or v_rule.organization_id is distinct from v_org_id then
    raise exception 'regra de recorrência não encontrada';
  end if;

  if not (
    private.current_user_is_owner_or_admin()
    or (v_rule.project_id is not null and private.current_user_can_manage_project(v_rule.project_id))
  ) then
    raise exception 'não autorizado a gerar ocorrências desta regra';
  end if;

  if v_rule.is_paused then
    raise exception 'regra de recorrência está pausada';
  end if;

  select task_id into v_existing_task_id
  from public.task_recurrence_occurrences
  where rule_id = p_rule_id and occurrence_date = p_occurrence_date;

  if v_existing_task_id is not null then
    return v_existing_task_id;
  end if;

  -- Explicit id, no RETURNING on the tasks insert — same reason as
  -- create_task above.
  v_new_task_id := gen_random_uuid();

  insert into public.tasks (
    id, organization_id, project_id, title, description,
    responsible_user_id, created_by, due_date, source
  ) values (
    v_new_task_id, v_org_id, v_rule.project_id, v_rule.title_template, v_rule.description_template,
    v_rule.responsible_user_id, v_actor_id, p_occurrence_date, 'recurrence'
  );

  insert into public.task_recurrence_occurrences (rule_id, occurrence_date, task_id)
  values (p_rule_id, p_occurrence_date, v_new_task_id)
  returning id into v_occurrence_id;

  update public.tasks
  set source_reference_id = v_occurrence_id
  where id = v_new_task_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, related_user_id, new_value, result
  ) values (
    v_org_id, v_actor_id, 'task_created', 'tasks', v_new_task_id,
    v_rule.project_id, v_rule.responsible_user_id,
    jsonb_build_object(
      'title', v_rule.title_template, 'status', 'pendente',
      'source', 'recurrence', 'rule_id', p_rule_id
    ),
    'success'
  );

  return v_new_task_id;
end;
$$;

comment on function public.generate_task_occurrence(uuid, date) is
  'Ponto de entrada determinístico e idempotente da recorrência: chamar duas vezes para o mesmo (rule_id, occurrence_date) sempre devolve a mesma tarefa, nunca cria uma segunda. task id gerado explicitamente antes do insert, sem RETURNING nessa tabela — ver 20260812154843_fix_returning_rls_recheck_self_referential_policy.sql. A RETURNING em task_recurrence_occurrences permanece: sua policy de SELECT não se autorreferencia.';

notify pgrst, 'reload schema';
