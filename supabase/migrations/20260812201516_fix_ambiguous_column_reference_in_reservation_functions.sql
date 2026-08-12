-- Real bug found while verifying reserve_trello_board against the linked
-- project's real Postgres, in a rolled-back transaction, immediately
-- after applying 20260812200907_extend_trello_provisioning_schema.sql:
--
--   ERROR: 42702: column reference "provisioning_marker" is ambiguous
--   DETAIL: It could refer to either a PL/pgSQL variable or a table column.
--
-- `RETURNS TABLE (board_link_id uuid, provisioning_marker text,
-- sync_state text, is_new boolean)` implicitly declares
-- `provisioning_marker`/`sync_state` as OUT parameters, in scope for the
-- entire function body — colliding with the identically-named columns on
-- `trello_board_links` referenced by the plain `select provisioning_marker,
-- sync_state from trello_board_links` used to look up an existing
-- reservation. Same bug, same root cause, in `reserve_task_trello_link`
-- (`sync_marker`/`sync_state` OUT parameters colliding with
-- `task_trello_links` columns of the same name).
--
-- Fix: qualify every column reference to the table with the table name
-- inside both functions, so Postgres never has to guess between the OUT
-- parameter and the column. `create or replace function` preserves each
-- function's OID and existing grants/revokes from the previous migration.

create or replace function public.reserve_trello_board(
  p_project_id uuid default null,
  p_external_workspace_id text default null
) returns table (
  board_link_id uuid,
  provisioning_marker text,
  sync_state text,
  is_new boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_existing_id uuid;
  v_existing_marker text;
  v_existing_state text;
  v_new_id uuid;
  v_new_marker text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  if p_project_id is not null and not private.current_user_can_manage_project(p_project_id) then
    raise exception 'projeto não encontrado';
  end if;

  if p_project_id is null then
    select trello_board_links.id, trello_board_links.provisioning_marker, trello_board_links.sync_state
      into v_existing_id, v_existing_marker, v_existing_state
      from public.trello_board_links
      where trello_board_links.organization_id = v_org_id and trello_board_links.project_id is null;
  else
    select trello_board_links.id, trello_board_links.provisioning_marker, trello_board_links.sync_state
      into v_existing_id, v_existing_marker, v_existing_state
      from public.trello_board_links
      where trello_board_links.organization_id = v_org_id and trello_board_links.project_id = p_project_id;
  end if;

  if v_existing_id is not null then
    return query select v_existing_id, v_existing_marker, v_existing_state, false;
    return;
  end if;

  v_new_marker := 'av-board:' || gen_random_uuid()::text;

  insert into public.trello_board_links (
    organization_id, project_id, external_workspace_id,
    provisioning_marker, sync_state, provisioning_started_at, created_by
  ) values (
    v_org_id, p_project_id, p_external_workspace_id,
    v_new_marker, 'pending', now(), v_actor_id
  )
  returning trello_board_links.id into v_new_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, new_value, result
  ) values (
    v_org_id, v_actor_id, 'trello_board_reserved', 'trello_board_links', v_new_id,
    p_project_id, jsonb_build_object('provisioning_marker', v_new_marker), 'success'
  );

  return query select v_new_id, v_new_marker, 'pending'::text, true;
end;
$$;

create or replace function public.reserve_task_trello_link(
  p_task_id uuid,
  p_board_link_id uuid
) returns table (
  task_link_id uuid,
  sync_marker text,
  sync_state text,
  is_new boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_existing_id uuid;
  v_existing_marker text;
  v_existing_state text;
  v_new_id uuid;
  v_new_marker text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  if not private.current_user_can_manage_task(p_task_id) then
    raise exception 'tarefa não encontrada';
  end if;

  if not exists (
    select 1 from public.trello_board_links
    where trello_board_links.id = p_board_link_id and trello_board_links.organization_id = v_org_id
  ) then
    raise exception 'quadro não configurado';
  end if;

  select task_trello_links.id, task_trello_links.sync_marker, task_trello_links.sync_state
    into v_existing_id, v_existing_marker, v_existing_state
    from public.task_trello_links
    where task_trello_links.task_id = p_task_id;

  if v_existing_id is not null then
    return query select v_existing_id, v_existing_marker, v_existing_state, false;
    return;
  end if;

  v_new_marker := 'av-task:' || gen_random_uuid()::text;

  insert into public.task_trello_links (task_id, board_link_id, sync_marker, sync_state)
  values (p_task_id, p_board_link_id, v_new_marker, 'pending')
  returning task_trello_links.id into v_new_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id, result
  ) values (
    v_org_id, v_actor_id, 'trello_card_reserved', 'task_trello_links', v_new_id, 'success'
  );

  return query select v_new_id, v_new_marker, 'pending'::text, true;
end;
$$;

notify pgrst, 'reload schema';
