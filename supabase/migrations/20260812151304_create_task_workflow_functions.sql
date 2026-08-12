-- Day 6, Session 1: transaction boundaries for the task workflow.
--
-- Same deliberate pattern as Day 5, Session 3
-- (20260812124559_create_project_workflow_functions.sql): every function
-- here is `security invoker`, never `security definer` — running as the
-- real caller means RLS from the previous migration is still the actual
-- barrier; the explicit checks below are defense in depth, not a
-- replacement. `search_path` pinned to '' with fully schema-qualified
-- references, same reasoning as every other function in this project.

-- ---------------------------------------------------------------------------
-- create_task — atomic task + audit event. Whitelisted fields only; the
-- browser never supplies organization_id, created_by, status or
-- source/source_reference_id/idempotency_key (those are exclusively
-- server-derived or reserved for automated callers like
-- generate_task_occurrence below).
-- ---------------------------------------------------------------------------

create function public.create_task(
  p_title text,
  p_description text,
  p_project_id uuid,
  p_responsible_user_id uuid,
  p_due_date date,
  p_due_time time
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

  -- Deny by default for a linked user with no recognized role — same
  -- helper already used by app_users_select_same_org (Day 5, Session 2).
  if not private.current_user_has_any_recognized_role() then
    raise exception 'não autorizado a criar tarefas';
  end if;

  v_title := nullif(btrim(p_title), '');
  if v_title is null then
    raise exception 'título da tarefa é obrigatório';
  end if;

  -- A task can only be attached to a project the caller can actually
  -- manage — never a project merely visible to them, and never a project
  -- from another organization (current_user_can_manage_project already
  -- checks organization_id first).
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

  insert into public.tasks (
    organization_id, project_id, title, description,
    responsible_user_id, created_by, due_date, due_time
  ) values (
    v_org_id, p_project_id, v_title, nullif(btrim(p_description), ''),
    p_responsible_user_id, v_actor_id, p_due_date, p_due_time
  )
  returning id into v_task_id;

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
  'Fronteira transacional única para criação de tarefa: insert + auditoria, tudo ou nada. security invoker deliberado. Rejeita projeto fora do escopo do chamador e responsável de outra organização antes de qualquer insert.';

revoke execute on function public.create_task(text, text, uuid, uuid, date, time) from public;
revoke execute on function public.create_task(text, text, uuid, uuid, date, time) from anon;
grant execute on function public.create_task(text, text, uuid, uuid, date, time) to authenticated;

-- ---------------------------------------------------------------------------
-- update_task_status — the only path allowed to change `tasks.status`.
-- Enforces exactly the transition graph approved for this session:
--   pendente -> em_andamento -> concluida
--   pendente | em_andamento -> cancelada
--   concluida -> em_andamento (reabrir)
-- Any other pair (e.g. cancelada -> anything, pendente -> concluida
-- directly) is rejected — this is not a placeholder list, widening it is
-- a product decision for a future session, not an implementation detail.
-- ---------------------------------------------------------------------------

create function public.update_task_status(
  p_task_id uuid,
  p_new_status text,
  p_reason text default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_old_status text;
  v_allowed boolean;
  v_action_type text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  if p_new_status not in ('pendente', 'em_andamento', 'concluida', 'cancelada') then
    raise exception 'estado de tarefa inválido';
  end if;

  if not private.current_user_can_manage_task(p_task_id) then
    raise exception 'tarefa não encontrada';
  end if;

  -- Locks the row for the rest of this transaction, so two concurrent
  -- transition attempts on the same task serialize instead of racing past
  -- the allowed-transition check below.
  select status into v_old_status from public.tasks where id = p_task_id for update;

  if v_old_status is null then
    raise exception 'tarefa não encontrada';
  end if;

  v_allowed := (v_old_status, p_new_status) in (
    ('pendente', 'em_andamento'),
    ('em_andamento', 'concluida'),
    ('pendente', 'cancelada'),
    ('em_andamento', 'cancelada'),
    ('concluida', 'em_andamento')
  );

  if not v_allowed then
    raise exception 'transição de estado não permitida';
  end if;

  update public.tasks
  set
    status = p_new_status,
    completed_at = case when p_new_status = 'concluida' then now() else null end,
    completed_by = case when p_new_status = 'concluida' then v_actor_id else null end,
    updated_at = now()
  where id = p_task_id;

  v_action_type := case
    when p_new_status = 'concluida' then 'task_completed'
    when p_new_status = 'cancelada' then 'task_cancelled'
    when v_old_status = 'concluida' and p_new_status = 'em_andamento' then 'task_reopened'
    else 'task_status_changed'
  end;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    previous_value, new_value, justification, result
  ) values (
    v_org_id, v_actor_id, v_action_type, 'tasks', p_task_id,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_new_status),
    p_reason,
    'success'
  );
end;
$$;

comment on function public.update_task_status(uuid, text, text) is
  'Único caminho para mudar tasks.status. Bloqueia a linha (select ... for update) antes de checar a transição, para segurança de concorrência. Só aceita exatamente o grafo de transições aprovado nesta sessão.';

revoke execute on function public.update_task_status(uuid, text, text) from public;
revoke execute on function public.update_task_status(uuid, text, text) from anon;
grant execute on function public.update_task_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- update_task_assignment — changes the responsible person.
-- ---------------------------------------------------------------------------

create function public.update_task_assignment(
  p_task_id uuid,
  p_responsible_user_id uuid
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_old_responsible uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  if not private.current_user_can_manage_task(p_task_id) then
    raise exception 'tarefa não encontrada';
  end if;

  if p_responsible_user_id is not null and not exists (
    select 1 from public.app_users
    where id = p_responsible_user_id and organization_id = v_org_id
  ) then
    raise exception 'responsável não encontrado';
  end if;

  select responsible_user_id into v_old_responsible
  from public.tasks
  where id = p_task_id
  for update;

  update public.tasks
  set responsible_user_id = p_responsible_user_id, updated_at = now()
  where id = p_task_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_user_id, previous_value, new_value, result
  ) values (
    v_org_id, v_actor_id, 'task_responsible_changed', 'tasks', p_task_id,
    p_responsible_user_id,
    jsonb_build_object('responsible_user_id', v_old_responsible),
    jsonb_build_object('responsible_user_id', p_responsible_user_id),
    'success'
  );
end;
$$;

comment on function public.update_task_assignment(uuid, uuid) is
  'Muda tasks.responsible_user_id, auditando o valor anterior e o novo. Rejeita um responsável de outra organização antes de qualquer update.';

revoke execute on function public.update_task_assignment(uuid, uuid) from public;
revoke execute on function public.update_task_assignment(uuid, uuid) from anon;
grant execute on function public.update_task_assignment(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- update_task_due_date
-- ---------------------------------------------------------------------------

create function public.update_task_due_date(
  p_task_id uuid,
  p_due_date date,
  p_due_time time
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_old_due_date date;
  v_old_due_time time;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  if p_due_time is not null and p_due_date is null then
    raise exception 'hora do prazo exige uma data de prazo';
  end if;

  if not private.current_user_can_manage_task(p_task_id) then
    raise exception 'tarefa não encontrada';
  end if;

  select due_date, due_time into v_old_due_date, v_old_due_time
  from public.tasks
  where id = p_task_id
  for update;

  update public.tasks
  set due_date = p_due_date, due_time = p_due_time, updated_at = now()
  where id = p_task_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    previous_value, new_value, result
  ) values (
    v_org_id, v_actor_id, 'task_due_date_changed', 'tasks', p_task_id,
    jsonb_build_object('due_date', v_old_due_date, 'due_time', v_old_due_time),
    jsonb_build_object('due_date', p_due_date, 'due_time', p_due_time),
    'success'
  );
end;
$$;

comment on function public.update_task_due_date(uuid, date, time) is
  'Muda tasks.due_date/due_time, auditando o valor anterior e o novo.';

revoke execute on function public.update_task_due_date(uuid, date, time) from public;
revoke execute on function public.update_task_due_date(uuid, date, time) from anon;
grant execute on function public.update_task_due_date(uuid, date, time) to authenticated;

-- ---------------------------------------------------------------------------
-- archive_task — orthogonal to status (mirrors projects.archived_at
-- alongside projects.stage). A task in any status can be archived.
-- ---------------------------------------------------------------------------

create function public.archive_task(p_task_id uuid) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_already_archived timestamptz;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  if not private.current_user_can_manage_task(p_task_id) then
    raise exception 'tarefa não encontrada';
  end if;

  select archived_at into v_already_archived
  from public.tasks
  where id = p_task_id
  for update;

  if v_already_archived is not null then
    raise exception 'tarefa já está arquivada';
  end if;

  update public.tasks
  set archived_at = now(), updated_at = now()
  where id = p_task_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id, result
  ) values (
    v_org_id, v_actor_id, 'task_archived', 'tasks', p_task_id, 'success'
  );
end;
$$;

comment on function public.archive_task(uuid) is
  'Marca tasks.archived_at, independente do status. Nunca hard-delete (session prompt).';

revoke execute on function public.archive_task(uuid) from public;
revoke execute on function public.archive_task(uuid) from anon;
grant execute on function public.archive_task(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- generate_task_occurrence — the deterministic, idempotent recurrence
-- entry point. No scheduler calls this in this session (session prompt:
-- "avoid background jobs, cron deployment... in this session") — it exists
-- so the idempotency guarantee is real and testable now, not just
-- documented intent. A future scheduler (Day 6, Session 2/3 or later)
-- calls this once per rule per due occurrence date; calling it twice for
-- the same (rule, date) is always safe.
-- ---------------------------------------------------------------------------

create function public.generate_task_occurrence(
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

  -- Locks the rule row: every concurrent call for this same rule
  -- serializes here, so the existence check below and the insert that
  -- follows can never race against another call for the same occurrence.
  -- The UNIQUE constraint on task_recurrence_occurrences remains the
  -- ultimate database-level guarantee regardless.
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

  insert into public.tasks (
    organization_id, project_id, title, description,
    responsible_user_id, created_by, due_date, source
  ) values (
    v_org_id, v_rule.project_id, v_rule.title_template, v_rule.description_template,
    v_rule.responsible_user_id, v_actor_id, p_occurrence_date, 'recurrence'
  )
  returning id into v_new_task_id;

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
  'Ponto de entrada determinístico e idempotente da recorrência: chamar duas vezes para o mesmo (rule_id, occurrence_date) sempre devolve a mesma tarefa, nunca cria uma segunda. Nenhum agendador chama esta função nesta sessão — só prova que a garantia de idempotência é real.';

revoke execute on function public.generate_task_occurrence(uuid, date) from public;
revoke execute on function public.generate_task_occurrence(uuid, date) from anon;
grant execute on function public.generate_task_occurrence(uuid, date) to authenticated;

notify pgrst, 'reload schema';
