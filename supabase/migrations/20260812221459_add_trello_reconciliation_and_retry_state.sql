-- Dia 6, Sessão 3: reconciliação real, taxonomia de drift e política de
-- retry limitada proposta para confirmação de Caio (no máximo 3
-- tentativas, backoff persistido, "tentar agora" sempre manual).
-- Estritamente aditivo — nenhuma
-- migração já aplicada é editada. Mesmo padrão de toda a integração:
-- `security invoker`, `set search_path = ''`, `EXECUTE` revogado de
-- `PUBLIC`/`anon`, RLS como a barreira real por trás de cada RPC.

-- ---------------------------------------------------------------------------
-- Novas colunas — estado de retry e de última checagem de reconciliação.
-- Nenhuma delas guarda credencial, corpo de resposta bruto ou URL completa.
-- ---------------------------------------------------------------------------

alter table task_trello_outbox
  add column next_eligible_retry_at timestamptz;

comment on column task_trello_outbox.next_eligible_retry_at is
  'Backoff persistido: quando não nulo, claim_trello_outbox_batch só reivindica esta linha (status=pending) depois deste instante. Nulo = elegível imediatamente, ou falha não passível de retry automático (precisa de "tentar agora" manual via force_claim_trello_outbox_item).';

create index idx_task_trello_outbox_next_eligible_retry_at
  on task_trello_outbox (next_eligible_retry_at)
  where status = 'pending';

alter table task_trello_links
  add column last_reconciled_at timestamptz,
  add column last_reconciliation_status text;

alter table task_trello_links add constraint task_trello_links_reconciliation_status_check check (
  last_reconciliation_status is null or last_reconciliation_status in (
    'credentials_not_configured', 'board_missing_or_closed', 'list_missing_or_closed',
    'pending_sync', 'card_missing', 'card_stale_mapping', 'card_ambiguous',
    'auth_failure', 'retryable_failure', 'invalid_response', 'drift_detected', 'in_sync'
  )
);

comment on column task_trello_links.last_reconciliation_status is
  'Resultado da última checagem de reconciliação (comparação AV vs. Trello real) — metadado só da AV, nunca escrito por uma chamada real ao Trello dentro da própria função (record_task_reconciliation_check nunca faz I/O de rede, só registra o que o TypeScript já checou).';

-- ---------------------------------------------------------------------------
-- claim_trello_outbox_batch — passa a respeitar o backoff persistido.
-- ---------------------------------------------------------------------------

create or replace function public.claim_trello_outbox_batch(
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
  with eligible as (
    select tto.id, tto.task_id, tto.created_at
    from public.task_trello_outbox tto
    join public.tasks t on t.id = tto.task_id
    where t.organization_id = v_org_id
      and (
        (
          tto.status = 'pending'
          and (tto.next_eligible_retry_at is null or tto.next_eligible_retry_at <= now())
        )
        or (tto.status = 'processing' and tto.claim_expires_at < now())
      )
      and not exists (
        select 1
        from public.task_trello_outbox active
        where active.task_id = tto.task_id
          and active.status = 'processing'
          and active.claim_expires_at >= now()
      )
  ),
  selected_tasks as (
    select eligible.task_id, min(eligible.created_at) as first_created_at
    from eligible
    group by eligible.task_id
    order by min(eligible.created_at)
    limit p_limit
  ),
  selected_rows as (
    select tto.id
    from public.task_trello_outbox tto
    join public.tasks t on t.id = tto.task_id
    join selected_tasks on selected_tasks.task_id = tto.task_id
    where t.organization_id = v_org_id
      and (
        (
          tto.status = 'pending'
          and (tto.next_eligible_retry_at is null or tto.next_eligible_retry_at <= now())
        )
        or (tto.status = 'processing' and tto.claim_expires_at < now())
      )
      and not exists (
        select 1
        from public.task_trello_outbox active
        where active.task_id = tto.task_id
          and active.status = 'processing'
          and active.claim_expires_at >= now()
      )
    order by selected_tasks.first_created_at, tto.created_at
    for update of tto skip locked
  )
  update public.task_trello_outbox
  set
    status = 'processing',
    claimed_by = v_actor_id,
    claimed_at = now(),
    claim_expires_at = now() + make_interval(secs => p_lease_seconds),
    attempt_count = task_trello_outbox.attempt_count + 1,
    last_attempted_at = now(),
    updated_at = now()
  where id in (select id from selected_rows)
  returning task_trello_outbox.*;
end;
$$;

comment on function public.claim_trello_outbox_batch(integer, integer) is
  'Reivindica até p_limit tarefas com linhas pendentes/elegíveis (ou com lease expirado) e coalesce todas as linhas elegíveis dessas tarefas no mesmo claim. Uma tarefa com qualquer lease processing ainda válido não é reivindicada por outro consumidor; uma falha aguardando backoff não é reivindicada de novo automaticamente.';

-- ---------------------------------------------------------------------------
-- finalize_trello_outbox_item — o resultado de uma falha agora depende de
-- uma decisão de retry calculada em TypeScript (src/server/trello/retry.ts,
-- categoria retryable + limite de 3 tentativas), não mais um "sempre volta
-- para pending" incondicional. Também limpa claimed_by/claim_expires_at em
-- todo resultado (antes só limpava em falha — uma linha succeeded ficava
-- com claimed_by preenchido para sempre, inofensivo mas desnecessário —
-- corrigido aqui de passagem).
-- ---------------------------------------------------------------------------

drop function if exists public.finalize_trello_outbox_item(uuid, text, text);

create or replace function public.finalize_trello_outbox_item(
  p_outbox_id uuid,
  p_result text,
  p_error_category text default null,
  p_next_eligible_retry_at timestamptz default null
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

  -- Só quem reivindicou a linha pode finalizá-la — mesma regra de sempre.
  update public.task_trello_outbox
  set
    status = case
      when p_result = 'succeeded' then 'succeeded'
      when p_next_eligible_retry_at is not null then 'pending'
      else 'failed'
    end,
    last_error_category = case when p_result = 'failed' then p_error_category else null end,
    next_eligible_retry_at = case when p_result = 'failed' then p_next_eligible_retry_at else null end,
    claimed_by = null,
    claimed_at = null,
    claim_expires_at = null,
    updated_at = now()
  where id = p_outbox_id and claimed_by = v_actor_id;

  if not found then
    raise exception 'reivindicação não encontrada ou já expirada';
  end if;
end;
$$;

comment on function public.finalize_trello_outbox_item(uuid, text, text, timestamptz) is
  'Falha retryable (rede/timeout/429/5xx) dentro do limite de 3 tentativas volta para pending com next_eligible_retry_at no futuro (backoff). Falha não-retryable ou que já esgotou as 3 tentativas fica failed — só um "tentar agora" explícito (force_claim_trello_outbox_item) reivindica de novo, nunca um loop automático.';

revoke execute on function public.finalize_trello_outbox_item(uuid, text, text, timestamptz) from public;
revoke execute on function public.finalize_trello_outbox_item(uuid, text, text, timestamptz) from anon;
grant execute on function public.finalize_trello_outbox_item(uuid, text, text, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- force_claim_trello_outbox_item — o "tentar agora" explícito do
-- proprietário/administrador, ignorando o backoff (next_eligible_retry_at)
-- e reivindicando mesmo uma linha já 'failed' — mas nunca uma linha
-- 'processing' com lease ainda válido (concorrência continua protegida).
-- ---------------------------------------------------------------------------

create function public.force_claim_trello_outbox_item(
  p_outbox_id uuid,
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

  return query
  update public.task_trello_outbox
  set
    status = 'processing',
    claimed_by = v_actor_id,
    claimed_at = now(),
    claim_expires_at = now() + make_interval(secs => p_lease_seconds),
    attempt_count = task_trello_outbox.attempt_count + 1,
    last_attempted_at = now(),
    next_eligible_retry_at = null,
    updated_at = now()
  where id in (
    select tto.id
    from public.task_trello_outbox tto
    join public.tasks t on t.id = tto.task_id
    where tto.id = p_outbox_id
      and t.organization_id = v_org_id
      and (
        tto.status in ('pending', 'failed')
        or (tto.status = 'processing' and tto.claim_expires_at < now())
      )
    for update of tto skip locked
  )
  returning task_trello_outbox.*;

  if not found then
    raise exception 'item de outbox não encontrado, de outra organização, ou já em processamento por outro usuário';
  end if;
end;
$$;

comment on function public.force_claim_trello_outbox_item(uuid, integer) is
  '"Tentar agora" explícito — nunca chamado automaticamente. Reivindica uma linha específica ignorando next_eligible_retry_at e o status failed, mas ainda respeita um lease processing não expirado de outro usuário (SKIP LOCKED continua a defesa real de concorrência).';

revoke execute on function public.force_claim_trello_outbox_item(uuid, integer) from public;
revoke execute on function public.force_claim_trello_outbox_item(uuid, integer) from anon;
grant execute on function public.force_claim_trello_outbox_item(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- record_task_reconciliation_check — só metadado da AV, nunca uma chamada
-- de rede em si (a checagem real acontece em TypeScript,
-- src/server/trello/reconciliation.ts; esta função só grava o resultado já
-- computado). Continua "leitura" do ponto de vista do Trello.
-- ---------------------------------------------------------------------------

create function public.record_task_reconciliation_check(
  p_task_link_id uuid,
  p_status text,
  p_checked_at timestamptz default now()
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

  update public.task_trello_links
  set last_reconciled_at = p_checked_at, last_reconciliation_status = p_status, updated_at = now()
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

revoke execute on function public.record_task_reconciliation_check(uuid, text, timestamptz) from public;
revoke execute on function public.record_task_reconciliation_check(uuid, text, timestamptz) from anon;
grant execute on function public.record_task_reconciliation_check(uuid, text, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- repair_task_trello_link_mapping — adota um external_card_id diferente
-- depois que Caio confirma explicitamente a proposta de reparo (o
-- id armazenado parou de resolver, a busca por marcador achou exatamente
-- um card real candidato). Nunca chamado automaticamente. Auditado.
-- ---------------------------------------------------------------------------

create function public.repair_task_trello_link_mapping(
  p_task_link_id uuid,
  p_new_external_card_id text,
  p_new_external_card_url text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_task_id uuid;
  v_project_id uuid;
  v_old_external_card_id text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_trello_owner_or_admin();

  select task_trello_links.task_id, task_trello_links.external_card_id
    into v_task_id, v_old_external_card_id
  from public.task_trello_links
  where task_trello_links.id = p_task_link_id
    and exists (
      select 1 from public.tasks
      where tasks.id = task_trello_links.task_id and tasks.organization_id = v_org_id
    )
  for update;

  if not found then
    raise exception 'mapeamento de card não encontrado';
  end if;

  select tasks.project_id into v_project_id from public.tasks where tasks.id = v_task_id;

  update public.task_trello_links
  set
    external_card_id = p_new_external_card_id,
    external_card_url = p_new_external_card_url,
    sync_state = 'synced',
    last_synced_at = now(),
    last_verified_at = now(),
    last_error_category = null,
    updated_at = now()
  where id = p_task_link_id;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, new_value, result
  ) values (
    v_org_id, v_actor_id, 'trello_card_mapping_repaired', 'task_trello_links', p_task_link_id,
    v_project_id,
    jsonb_build_object(
      'old_external_card_id', v_old_external_card_id,
      'new_external_card_id', p_new_external_card_id
    ),
    'success'
  );
end;
$$;

comment on function public.repair_task_trello_link_mapping(uuid, text, text) is
  'Reparo administrativo explícito: adota um external_card_id diferente do armazenado, só depois de confirmação de Caio na UI (a proposta já mostrou exatamente um card candidato encontrado pelo marcador). Nunca escolhe automaticamente entre múltiplos candidatos — isso continua ambiguous.';

revoke execute on function public.repair_task_trello_link_mapping(uuid, text, text) from public;
revoke execute on function public.repair_task_trello_link_mapping(uuid, text, text) from anon;
grant execute on function public.repair_task_trello_link_mapping(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
