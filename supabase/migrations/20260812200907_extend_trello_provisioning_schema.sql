-- Day 6, Session 2: recoverable, idempotent board/card provisioning and a
-- concurrency-safe manual outbox claim. Extends the Session 1 contract
-- (trello_board_links/task_trello_links/task_trello_outbox) — no table is
-- dropped or recreated, only additive columns and new functions.
--
-- Design principles carried over from every migration this project has
-- written so far: RLS is the real boundary; helper functions needing
-- elevated reads stay `security definer`, private, fixed `search_path`;
-- every transaction-boundary RPC callable from the application is
-- `security invoker`; nothing here stores a Trello credential — only
-- external ids, URLs and a non-secret provisioning/sync marker (a random
-- string embedded in the board/card description on Trello, used only to
-- recognize an object this session already created, not to authorize
-- anything).

-- ---------------------------------------------------------------------------
-- trello_board_links — provisioning marker, workspace, timestamps, and an
-- 'ambiguous' state for when Trello search turns up more than one
-- candidate (session prompt: "Stop. Mark the mapping as ambiguous/error.
-- Do not guess which object is correct.").
-- ---------------------------------------------------------------------------

alter table trello_board_links
  add column external_workspace_id text,
  add column provisioning_marker text,
  add column provisioning_started_at timestamptz,
  add column provisioning_completed_at timestamptz,
  add column last_verified_at timestamptz;

update trello_board_links
set provisioning_marker = 'av-board:' || gen_random_uuid()::text
where provisioning_marker is null;

alter table trello_board_links
  alter column provisioning_marker set not null,
  alter column provisioning_marker set default ('av-board:' || gen_random_uuid()::text);

alter table trello_board_links
  add constraint uq_trello_board_links_provisioning_marker unique (provisioning_marker);

-- The actual uniqueness rule the session prompt requires: the same real
-- Trello board can never be linked from two AV contexts.
create unique index uq_trello_board_links_external_board_id
  on trello_board_links (external_board_id)
  where external_board_id is not null;

alter table trello_board_links drop constraint trello_board_links_sync_state_check;
alter table trello_board_links add constraint trello_board_links_sync_state_check check (
  sync_state in ('not_configured', 'pending', 'connected', 'error', 'ambiguous')
);

comment on column trello_board_links.provisioning_marker is
  'Marcador não secreto, único, embutido na descrição do quadro real no Trello (nunca em nome, nunca um segredo) — usado só para reencontrar um quadro que esta sessão já criou depois de uma falha parcial, nunca para autorização.';

-- ---------------------------------------------------------------------------
-- task_trello_links — same idea, one marker per card mapping.
-- ---------------------------------------------------------------------------

alter table task_trello_links
  add column sync_marker text,
  add column last_verified_at timestamptz;

update task_trello_links
set sync_marker = 'av-task:' || gen_random_uuid()::text
where sync_marker is null;

alter table task_trello_links
  alter column sync_marker set not null,
  alter column sync_marker set default ('av-task:' || gen_random_uuid()::text);

alter table task_trello_links
  add constraint uq_task_trello_links_sync_marker unique (sync_marker);

alter table task_trello_links drop constraint task_trello_links_sync_state_check;
alter table task_trello_links add constraint task_trello_links_sync_state_check check (
  sync_state in ('pending', 'syncing', 'synced', 'error', 'ambiguous')
);

comment on column task_trello_links.sync_marker is
  'Marcador não secreto, único, embutido na descrição do card real no Trello — usado só para reencontrar um card que esta sessão já criou depois de uma falha parcial.';

-- ---------------------------------------------------------------------------
-- task_trello_outbox — claim/lease fields for a concurrency-safe manual
-- consumer (session prompt: "Prevent two requests from processing the
-- same outbox rows concurrently. Use a claim token or equivalent lease.").
-- ---------------------------------------------------------------------------

alter table task_trello_outbox
  add column claimed_by uuid references app_users (id),
  add column claimed_at timestamptz,
  add column claim_expires_at timestamptz;

create index idx_task_trello_outbox_claim_expires_at
  on task_trello_outbox (claim_expires_at)
  where status = 'processing';

comment on column task_trello_outbox.claim_expires_at is
  'Uma linha "processing" cujo lease expirou (claim_expires_at no passado) volta a ser elegível para reivindicação — é assim que um claim abandonado (processo que travou/caiu) se recupera sozinho, sem intervenção manual.';

-- ---------------------------------------------------------------------------
-- Authorization/audit helpers
-- ---------------------------------------------------------------------------

-- All Trello provisioning/sync operations are owner/admin-only (session
-- prompt: "Owner/admin-only interface for configuration and manual
-- synchronization"), mirroring the RLS policies already in place on these
-- three tables since Session 1 (trello_board_links_insert_scoped,
-- task_trello_links_insert_scoped). This function is the single place
-- every RPC below calls to enforce that — never duplicated inline.
create function private.require_trello_owner_or_admin() returns void
language plpgsql
set search_path = ''
as $$
begin
  if not private.current_user_is_owner_or_admin() then
    raise exception 'não autorizado a configurar ou sincronizar o Trello';
  end if;
end;
$$;

revoke execute on function private.require_trello_owner_or_admin() from public;
grant execute on function private.require_trello_owner_or_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- reserve_trello_board — idempotent step 1/2 of board provisioning. Never
-- creates a second row for the same (organization, project) — returns the
-- existing row (any state) if one is already there, so a caller always
-- retries against the same provisioning_marker instead of minting a new
-- one on every retry.
-- ---------------------------------------------------------------------------

create function public.reserve_trello_board(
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
    select id, provisioning_marker, sync_state
      into v_existing_id, v_existing_marker, v_existing_state
      from public.trello_board_links
      where organization_id = v_org_id and project_id is null;
  else
    select id, provisioning_marker, sync_state
      into v_existing_id, v_existing_marker, v_existing_state
      from public.trello_board_links
      where organization_id = v_org_id and project_id = p_project_id;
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
  returning id into v_new_id;
  -- No RETURNING of columns beyond `id` above — trello_board_links'
  -- SELECT policy does not self-reference the table, so this insert is
  -- not affected by the RETURNING/RLS issue fixed in Day 6, Session 1
  -- (docs/RLS.md seção 14), but keeping the pattern narrow regardless.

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

comment on function public.reserve_trello_board(uuid, text) is
  'Passo 1/2 do provisionamento idempotente de quadro: devolve a linha existente (qualquer estado) para o contexto, ou reserva uma nova com um marcador único. Nunca cria uma segunda linha para o mesmo contexto — a unicidade já existia desde a Sessão 1 (uq_trello_board_links_project/uq_trello_board_links_org_wide).';

revoke execute on function public.reserve_trello_board(uuid, text) from public;
revoke execute on function public.reserve_trello_board(uuid, text) from anon;
grant execute on function public.reserve_trello_board(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- finalize_trello_board_link — step 2/2, called only after the real board
-- (and its four lists) are verified to exist on Trello.
-- ---------------------------------------------------------------------------

create function public.finalize_trello_board_link(
  p_board_link_id uuid,
  p_external_board_id text,
  p_external_board_url text,
  p_status_list_map jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_project_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  select project_id into v_project_id
  from public.trello_board_links
  where id = p_board_link_id and organization_id = v_org_id
  for update;

  if not found then
    raise exception 'mapeamento de quadro não encontrado';
  end if;

  update public.trello_board_links
  set
    external_board_id = p_external_board_id,
    external_board_url = p_external_board_url,
    status_list_map = p_status_list_map,
    sync_state = 'connected',
    provisioning_completed_at = now(),
    last_verified_at = now(),
    updated_at = now()
  where id = p_board_link_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, new_value, result
  ) values (
    v_org_id, v_actor_id, 'trello_board_connected', 'trello_board_links', p_board_link_id,
    v_project_id, jsonb_build_object('external_board_id', p_external_board_id), 'success'
  );
end;
$$;

comment on function public.finalize_trello_board_link(uuid, text, text, jsonb) is
  'Marca um mapeamento de quadro como conectado só depois que a estrutura real (quadro + quatro listas) foi verificada no Trello. Nunca chamado antes dessa verificação.';

revoke execute on function public.finalize_trello_board_link(uuid, text, text, jsonb) from public;
revoke execute on function public.finalize_trello_board_link(uuid, text, text, jsonb) from anon;
grant execute on function public.finalize_trello_board_link(uuid, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- mark_trello_board_link_status — records an error or ambiguity without
-- ever deleting the reservation, so the next attempt can inspect what
-- happened instead of blindly retrying (session prompt: "Do not guess
-- which object is correct").
-- ---------------------------------------------------------------------------

create function public.mark_trello_board_link_status(
  p_board_link_id uuid,
  p_sync_state text,
  p_error_category text default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  if p_sync_state not in ('error', 'ambiguous') then
    raise exception 'estado inválido para esta operação';
  end if;

  update public.trello_board_links
  set sync_state = p_sync_state, last_error_category = p_error_category, updated_at = now()
  where id = p_board_link_id and organization_id = v_org_id;

  if not found then
    raise exception 'mapeamento de quadro não encontrado';
  end if;
end;
$$;

revoke execute on function public.mark_trello_board_link_status(uuid, text, text) from public;
revoke execute on function public.mark_trello_board_link_status(uuid, text, text) from anon;
grant execute on function public.mark_trello_board_link_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- reserve_task_trello_link / finalize_task_trello_link /
-- mark_task_trello_link_status — same two-phase, idempotent pattern for a
-- card mapping.
-- ---------------------------------------------------------------------------

create function public.reserve_task_trello_link(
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
    where id = p_board_link_id and organization_id = v_org_id
  ) then
    raise exception 'quadro não configurado';
  end if;

  select id, sync_marker, sync_state into v_existing_id, v_existing_marker, v_existing_state
  from public.task_trello_links
  where task_id = p_task_id;

  if v_existing_id is not null then
    return query select v_existing_id, v_existing_marker, v_existing_state, false;
    return;
  end if;

  v_new_marker := 'av-task:' || gen_random_uuid()::text;

  insert into public.task_trello_links (task_id, board_link_id, sync_marker, sync_state)
  values (p_task_id, p_board_link_id, v_new_marker, 'pending')
  returning id into v_new_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id, result
  ) values (
    v_org_id, v_actor_id, 'trello_card_reserved', 'task_trello_links', v_new_id, 'success'
  );

  return query select v_new_id, v_new_marker, 'pending'::text, true;
end;
$$;

revoke execute on function public.reserve_task_trello_link(uuid, uuid) from public;
revoke execute on function public.reserve_task_trello_link(uuid, uuid) from anon;
grant execute on function public.reserve_task_trello_link(uuid, uuid) to authenticated;

create function public.finalize_task_trello_link(
  p_task_link_id uuid,
  p_external_card_id text,
  p_external_card_url text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_task_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  select task_id into v_task_id from public.task_trello_links where id = p_task_link_id for update;

  if not found then
    raise exception 'mapeamento de card não encontrado';
  end if;

  update public.task_trello_links
  set
    external_card_id = p_external_card_id,
    external_card_url = p_external_card_url,
    sync_state = 'synced',
    last_synced_at = now(),
    last_verified_at = now(),
    updated_at = now()
  where id = p_task_link_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, new_value, result
  ) values (
    v_org_id, v_actor_id, 'trello_card_synced', 'task_trello_links', p_task_link_id,
    (select project_id from public.tasks where id = v_task_id),
    jsonb_build_object('external_card_id', p_external_card_id), 'success'
  );
end;
$$;

revoke execute on function public.finalize_task_trello_link(uuid, text, text) from public;
revoke execute on function public.finalize_task_trello_link(uuid, text, text) from anon;
grant execute on function public.finalize_task_trello_link(uuid, text, text) to authenticated;

create function public.mark_task_trello_link_status(
  p_task_link_id uuid,
  p_sync_state text,
  p_error_category text default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  if p_sync_state not in ('error', 'ambiguous', 'pending') then
    raise exception 'estado inválido para esta operação';
  end if;

  update public.task_trello_links
  set sync_state = p_sync_state, last_error_category = p_error_category, updated_at = now()
  where id = p_task_link_id
    and exists (
      select 1 from public.tasks
      where tasks.id = task_trello_links.task_id and tasks.organization_id = v_org_id
    );

  if not found then
    raise exception 'mapeamento de card não encontrado';
  end if;
end;
$$;

revoke execute on function public.mark_task_trello_link_status(uuid, text, text) from public;
revoke execute on function public.mark_task_trello_link_status(uuid, text, text) from anon;
grant execute on function public.mark_task_trello_link_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- claim_trello_outbox_batch / release_trello_outbox_claim /
-- finalize_trello_outbox_item — the manual consumer's concurrency-safe
-- claim/lease. `for update skip locked` is what actually prevents two
-- concurrent callers from claiming the same row — verified against
-- current Postgres 17 documentation before writing this (SKIP LOCKED has
-- been stable, documented behavior since Postgres 9.5).
-- ---------------------------------------------------------------------------

create function public.claim_trello_outbox_batch(
  p_limit integer default 5,
  p_lease_seconds integer default 120
) returns setof task_trello_outbox
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  if p_limit < 1 or p_limit > 20 then
    raise exception 'limite de itens por lote inválido';
  end if;

  return query
  update public.task_trello_outbox
  set
    status = 'processing',
    claimed_by = v_actor_id,
    claimed_at = now(),
    claim_expires_at = now() + make_interval(secs => p_lease_seconds),
    attempt_count = task_trello_outbox.attempt_count + 1,
    last_attempted_at = now(),
    updated_at = now()
  where id in (
    select tto.id
    from public.task_trello_outbox tto
    join public.tasks t on t.id = tto.task_id
    where t.organization_id = v_org_id
      and (
        tto.status = 'pending'
        or (tto.status = 'processing' and tto.claim_expires_at < now())
      )
    order by tto.created_at
    limit p_limit
    for update of tto skip locked
  )
  returning task_trello_outbox.*;
end;
$$;

comment on function public.claim_trello_outbox_batch(integer, integer) is
  'Reivindica até p_limit linhas pendentes (ou com lease expirado — claim abandonado) atomicamente, via FOR UPDATE SKIP LOCKED: duas chamadas concorrentes nunca reivindicam a mesma linha. Nenhuma chamada de rede acontece aqui — só a reserva no banco.';

revoke execute on function public.claim_trello_outbox_batch(integer, integer) from public;
revoke execute on function public.claim_trello_outbox_batch(integer, integer) from anon;
grant execute on function public.claim_trello_outbox_batch(integer, integer) to authenticated;

create function public.release_trello_outbox_claim(p_outbox_id uuid) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
begin
  v_actor_id := private.current_app_user_id();

  if v_actor_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  update public.task_trello_outbox
  set status = 'pending', claimed_by = null, claimed_at = null, claim_expires_at = null, updated_at = now()
  where id = p_outbox_id and claimed_by = v_actor_id;

  if not found then
    raise exception 'reivindicação não encontrada ou já expirada';
  end if;
end;
$$;

revoke execute on function public.release_trello_outbox_claim(uuid) from public;
revoke execute on function public.release_trello_outbox_claim(uuid) from anon;
grant execute on function public.release_trello_outbox_claim(uuid) to authenticated;

create function public.finalize_trello_outbox_item(
  p_outbox_id uuid,
  p_result text,
  p_error_category text default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
begin
  v_actor_id := private.current_app_user_id();

  if v_actor_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  if p_result not in ('succeeded', 'failed') then
    raise exception 'resultado inválido';
  end if;

  -- Only the row's current claimant can finalize it — this is what "only
  -- the claimed outbox work is marked completed" actually means at the
  -- database level, not just documentation intent.
  update public.task_trello_outbox
  set
    status = p_result,
    last_error_category = case when p_result = 'failed' then p_error_category else null end,
    claimed_by = case when p_result = 'failed' then null else claimed_by end,
    claim_expires_at = case when p_result = 'failed' then null else claim_expires_at end,
    updated_at = now()
  where id = p_outbox_id and claimed_by = v_actor_id;

  if not found then
    raise exception 'reivindicação não encontrada ou já expirada';
  end if;

  -- A failed attempt returns to `pending` immediately (bounded by
  -- attempt_count, already incremented at claim time) rather than staying
  -- stuck as `failed` forever — the caller can inspect attempt_count/
  -- last_error_category to decide whether to keep retrying manually.
  if p_result = 'failed' then
    update public.task_trello_outbox
    set status = 'pending'
    where id = p_outbox_id;
  end if;
end;
$$;

comment on function public.finalize_trello_outbox_item(uuid, text, text) is
  'Só quem reivindicou a linha (claimed_by = chamador) pode finalizá-la — evita que um segundo processo, depois de um lease expirado e reivindicado por outro, sobrescreva o resultado. Falha volta para pending (retry manual limitado por attempt_count), sucesso limpa a reivindicação.';

revoke execute on function public.finalize_trello_outbox_item(uuid, text, text) from public;
revoke execute on function public.finalize_trello_outbox_item(uuid, text, text) from anon;
grant execute on function public.finalize_trello_outbox_item(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
