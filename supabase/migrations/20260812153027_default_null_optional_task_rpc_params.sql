-- Real gap found while wiring the Server Actions in this same session:
-- `create_task`, `update_task_assignment` and `update_task_due_date` had
-- optional parameters (p_description, p_project_id, p_responsible_user_id,
-- p_due_date, p_due_time) with no `default null` — unlike
-- `update_task_status.p_reason`, which already had one. Postgres happily
-- accepts an explicit NULL for a plain parameter either way, but
-- `npx supabase gen types typescript` only marks a function argument as
-- optional in the generated `Args` type when the SQL parameter itself
-- declares a default — without it, every one of these came back as a
-- required, non-nullable `string`/`uuid`/`date`/`time` in
-- src/types/database.ts, which `tsc` correctly rejected when the Server
-- Actions tried to pass `null` for a field the user left blank.
--
-- Fix: `create or replace function` with the exact same signature, only
-- adding `default null` to the parameters that were always meant to be
-- optional — never a broad `as any`/unsafe cast to silence the mismatch
-- (same principle already applied in Day 5, Session 3 to the project_code
-- Insert-type mismatch). `create or replace` preserves each function's
-- OID; grants/revokes from the previous migration are untouched.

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

create or replace function public.update_task_assignment(
  p_task_id uuid,
  p_responsible_user_id uuid default null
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

create or replace function public.update_task_due_date(
  p_task_id uuid,
  p_due_date date default null,
  p_due_time time default null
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

notify pgrst, 'reload schema';
