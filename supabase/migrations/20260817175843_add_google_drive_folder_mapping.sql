-- Dia 7, Sessão 2: mapeamento seguro e idempotente de pastas do Google
-- Drive. Só metadados operacionais — nenhuma coluna aqui guarda conteúdo
-- de arquivo, token ou segredo. Mesmo padrão de toda a integração:
-- `security invoker`, `set search_path = ''`, `EXECUTE` revogado de
-- `PUBLIC`/`anon`, RLS como a barreira real, auditoria gravada na mesma
-- transação da mutação, gestão restrita a `owner`
-- (`private.require_google_owner()`, Dia 7 Sessão 1) — administrador só
-- enxerga a saúde segura, nunca gerencia.
--
-- Modelo de "uma linha lógica por vaga, reutilizada para sempre" — mesmo
-- princípio já usado em `google_connections` (Dia 7, Sessão 1): reservar/
-- reautorizar/verificar sempre atualiza a mesma linha, nunca cria uma
-- segunda para a mesma vaga lógica (raiz da organização, coleção de
-- clientes, raiz do projeto, cada subpasta do projeto). Índices únicos
-- parciais reforçam isso no banco, não só por disciplina de aplicação.

create table public.google_drive_folders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  google_connection_id uuid not null references public.google_connections (id),
  project_id uuid references public.projects (id),
  folder_kind text not null check (folder_kind in (
    'root', 'client_collection', 'project_root',
    'onboarding', 'briefing', 'creatives', 'campaigns', 'meetings', 'reports', 'documents'
  )),
  parent_mapping_id uuid references public.google_drive_folders (id),
  external_folder_id text,
  application_marker text not null,
  expected_name text not null,
  actual_last_known_name text,
  provisioning_state text not null default 'reserved' check (provisioning_state in (
    'reserved', 'provisioning', 'active', 'error', 'ambiguous', 'missing', 'archived'
  )),
  last_verification_status text,
  external_created_at timestamptz,
  external_modified_at timestamptz,
  last_verified_at timestamptz,
  last_error_category text,
  operation_id uuid,
  reservation_expires_at timestamptz,
  created_by uuid not null references public.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint google_drive_folders_project_required check (
    (folder_kind = 'root' and project_id is null and parent_mapping_id is null)
    or (folder_kind = 'client_collection' and project_id is null and parent_mapping_id is not null)
    or (folder_kind not in ('root', 'client_collection') and project_id is not null and parent_mapping_id is not null)
  )
);

comment on table public.google_drive_folders is
  'Mapeamento seguro AV <-> Drive: cada linha é uma pasta lógica (raiz, coleção de clientes, raiz de projeto ou uma das sete subpastas), reutilizada para sempre pela mesma vaga — nunca duplicada. Nenhum conteúdo de arquivo, token ou segredo é guardado aqui.';

comment on column public.google_drive_folders.application_marker is
  'Marcador opaco e não sensível gravado também em appProperties no Drive (nunca nome de cliente/dado sensível) — usado para reencontrar a pasta certa depois de uma resposta perdida, sem depender só do nome visível.';

comment on column public.google_drive_folders.operation_id is
  'Identifica a tentativa de provisionamento em curso (lease), mesmo padrão de claim/lease já usado em task_trello_outbox — permite recuperar uma reserva travada por um processo que caiu, sem duas tentativas concorrentes criarem duas pastas.';

create index idx_google_drive_folders_organization_id on public.google_drive_folders (organization_id);
create index idx_google_drive_folders_project_id on public.google_drive_folders (project_id);
create index idx_google_drive_folders_google_connection_id on public.google_drive_folders (google_connection_id);
create index idx_google_drive_folders_parent_mapping_id on public.google_drive_folders (parent_mapping_id);

create unique index uq_google_drive_folders_external_id
  on public.google_drive_folders (external_folder_id)
  where external_folder_id is not null;

create unique index uq_google_drive_folders_marker
  on public.google_drive_folders (application_marker);

-- Uma única raiz por conexão — nunca duas árvores para a mesma organização.
create unique index uq_google_drive_folders_root_per_connection
  on public.google_drive_folders (google_connection_id)
  where folder_kind = 'root';

-- Uma única coleção "Clientes" por raiz.
create unique index uq_google_drive_folders_collection_per_root
  on public.google_drive_folders (parent_mapping_id)
  where folder_kind = 'client_collection';

-- Uma única pasta-raiz por projeto.
create unique index uq_google_drive_folders_project_root_per_project
  on public.google_drive_folders (project_id)
  where folder_kind = 'project_root';

-- Uma única subpasta de cada tipo por raiz de projeto.
create unique index uq_google_drive_folders_subfolder_per_project_kind
  on public.google_drive_folders (parent_mapping_id, folder_kind)
  where folder_kind in ('onboarding', 'briefing', 'creatives', 'campaigns', 'meetings', 'reports', 'documents');

-- Buscas de estado ativo/pendente são o caminho quente da tela e do
-- verificador — índice parcial dedicado, mesmo padrão já usado em
-- task_trello_outbox.
create index idx_google_drive_folders_active_states
  on public.google_drive_folders (organization_id, provisioning_state)
  where provisioning_state in ('reserved', 'provisioning', 'active', 'error', 'ambiguous', 'missing');

alter table public.google_drive_folders enable row level security;

create policy google_drive_folders_select_owner_or_admin
  on public.google_drive_folders
  for select
  to authenticated
  using (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner_or_admin()
  );

create policy google_drive_folders_insert_owner
  on public.google_drive_folders
  for insert
  to authenticated
  with check (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner()
  );

create policy google_drive_folders_update_owner
  on public.google_drive_folders
  for update
  to authenticated
  using (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner()
  )
  with check (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner()
  );

-- Nenhuma política de delete: apagar uma pasta real é sempre uma decisão
-- de produto futura, nunca uma ação de usuário comum (session prompt,
-- seção "Retention behavior").

grant select, insert, update on public.google_drive_folders to authenticated;

-- ---------------------------------------------------------------------------
-- public.reserve_google_drive_folder — passo 1 do provisionamento
-- idempotente. Sempre localiza a linha lógica existente pela vaga (raiz
-- por conexão; coleção por raiz; raiz de projeto por projeto; subpasta
-- por raiz de projeto + tipo) antes de decidir criar ou reutilizar —
-- nunca insere uma segunda linha para a mesma vaga.
-- ---------------------------------------------------------------------------

create function public.reserve_google_drive_folder(
  p_google_connection_id uuid,
  p_project_id uuid,
  p_folder_kind text,
  p_parent_mapping_id uuid,
  p_expected_name text,
  p_external_folder_id text,
  p_application_marker text,
  p_operation_id uuid,
  p_lease_seconds integer default 120
) returns public.google_drive_folders
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_row public.google_drive_folders;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_folder_kind not in (
    'root', 'client_collection', 'project_root',
    'onboarding', 'briefing', 'creatives', 'campaigns', 'meetings', 'reports', 'documents'
  ) then
    raise exception 'tipo de pasta inválido';
  end if;

  if p_expected_name is null or length(trim(p_expected_name)) = 0 then
    raise exception 'nome esperado da pasta ausente';
  end if;

  if p_external_folder_id is null or p_application_marker is null or p_operation_id is null then
    raise exception 'identificadores de reserva incompletos';
  end if;

  -- Localiza a linha da vaga lógica, não por nome — cada tipo de vaga tem
  -- exatamente uma chave lógica diferente.
  select * into v_row
  from public.google_drive_folders g
  where g.organization_id = v_org_id
    and g.folder_kind = p_folder_kind
    and (p_folder_kind <> 'root' or g.google_connection_id = p_google_connection_id)
    and (p_folder_kind not in ('project_root') or g.project_id = p_project_id)
    and (
      p_folder_kind not in ('client_collection', 'onboarding', 'briefing', 'creatives', 'campaigns', 'meetings', 'reports', 'documents')
      or g.parent_mapping_id = p_parent_mapping_id
    )
  for update;

  if v_row.id is not null then
    if v_row.provisioning_state = 'active' then
      -- Já provisionada — devolve a linha existente, nunca cria de novo
      -- (idempotência: repetir o provisionamento devolve a árvore atual).
      return v_row;
    end if;

    if v_row.provisioning_state in ('reserved', 'provisioning')
       and v_row.operation_id is not null
       and v_row.operation_id <> p_operation_id
       and v_row.reservation_expires_at is not null
       and v_row.reservation_expires_at > now() then
      raise exception 'provisionamento desta pasta já está em andamento por outra operação';
    end if;

    if v_row.provisioning_state = 'ambiguous' then
      raise exception 'mapeamento ambíguo — resolução manual necessária antes de tentar novamente';
    end if;

    -- Retoma uma reserva própria, uma reserva com lease expirado (processo
    -- anterior caiu), ou tenta de novo depois de error/missing.
    update public.google_drive_folders
    set
      google_connection_id = p_google_connection_id,
      external_folder_id = p_external_folder_id,
      application_marker = p_application_marker,
      expected_name = p_expected_name,
      provisioning_state = 'reserved',
      operation_id = p_operation_id,
      reservation_expires_at = now() + make_interval(secs => p_lease_seconds),
      last_error_category = null,
      updated_at = now()
    where id = v_row.id
    returning * into v_row;

    return v_row;
  end if;

  insert into public.google_drive_folders (
    organization_id, google_connection_id, project_id, folder_kind, parent_mapping_id,
    external_folder_id, application_marker, expected_name, provisioning_state,
    operation_id, reservation_expires_at, created_by
  ) values (
    v_org_id, p_google_connection_id, p_project_id, p_folder_kind, p_parent_mapping_id,
    p_external_folder_id, p_application_marker, p_expected_name, 'reserved',
    p_operation_id, now() + make_interval(secs => p_lease_seconds), v_actor_id
  )
  returning * into v_row;

  return v_row;
end;
$$;

comment on function public.reserve_google_drive_folder(uuid, uuid, text, uuid, text, text, text, uuid, integer) is
  'Passo 1/3 do provisionamento idempotente. Nunca cria uma segunda linha para a mesma vaga lógica — reutiliza, retoma ou devolve a linha ativa existente.';

revoke execute on function public.reserve_google_drive_folder(uuid, uuid, text, uuid, text, text, text, uuid, integer) from public;
revoke execute on function public.reserve_google_drive_folder(uuid, uuid, text, uuid, text, text, text, uuid, integer) from anon;
grant execute on function public.reserve_google_drive_folder(uuid, uuid, text, uuid, text, text, text, uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- public.finalize_google_drive_folder_attempt — passo 3/3: grava o
-- resultado de uma tentativa real de criação/recuperação no Drive já
-- feita em TypeScript. Nunca faz I/O de rede em si.
-- ---------------------------------------------------------------------------

create function public.finalize_google_drive_folder_attempt(
  p_id uuid,
  p_operation_id uuid,
  p_result text,
  p_actual_name text default null,
  p_external_created_at timestamptz default null,
  p_external_modified_at timestamptz default null,
  p_error_category text default null
) returns public.google_drive_folders
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_row public.google_drive_folders;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_result not in ('active', 'error', 'ambiguous', 'missing') then
    raise exception 'resultado de finalização inválido';
  end if;

  select * into v_row
  from public.google_drive_folders
  where id = p_id and organization_id = v_org_id
  for update;

  if v_row.id is null then
    raise exception 'mapeamento de pasta não encontrado';
  end if;

  -- Só quem reivindicou a reserva (mesmo operation_id) pode finalizá-la —
  -- mesma regra já usada em finalize_trello_outbox_item.
  if v_row.operation_id is distinct from p_operation_id then
    raise exception 'reserva não encontrada ou já expirada';
  end if;

  update public.google_drive_folders
  set
    provisioning_state = p_result,
    actual_last_known_name = coalesce(p_actual_name, actual_last_known_name),
    external_created_at = coalesce(p_external_created_at, external_created_at),
    external_modified_at = coalesce(p_external_modified_at, external_modified_at),
    last_verified_at = case when p_result = 'active' then now() else last_verified_at end,
    last_verification_status = p_result,
    last_error_category = case when p_result in ('error', 'ambiguous', 'missing') then p_error_category else null end,
    operation_id = null,
    reservation_expires_at = null,
    updated_at = now()
  where id = p_id
  returning * into v_row;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    related_project_id, new_value, result
  ) values (
    v_org_id, v_actor_id,
    case when p_result = 'active' then 'google_drive_folder_provisioned' else 'google_drive_folder_provisioning_failed' end,
    'google_drive_folders', p_id, v_row.project_id,
    jsonb_build_object('folder_kind', v_row.folder_kind, 'result', p_result, 'error_category', p_error_category),
    case when p_result = 'active' then 'success' else 'failure' end
  );

  return v_row;
end;
$$;

revoke execute on function public.finalize_google_drive_folder_attempt(uuid, uuid, text, text, timestamptz, timestamptz, text) from public;
revoke execute on function public.finalize_google_drive_folder_attempt(uuid, uuid, text, text, timestamptz, timestamptz, text) from anon;
grant execute on function public.finalize_google_drive_folder_attempt(uuid, uuid, text, text, timestamptz, timestamptz, text) to authenticated;

-- ---------------------------------------------------------------------------
-- public.record_google_drive_folder_verification — checagem somente
-- leitura já feita em TypeScript (about/get real do Drive). Nunca cria,
-- move, renomeia ou apaga nada — só registra o que foi observado. Uma
-- pasta antes 'active' que agora está com drift vira 'error'/'missing',
-- nunca corrigida automaticamente aqui.
-- ---------------------------------------------------------------------------

create function public.record_google_drive_folder_verification(
  p_id uuid,
  p_status text,
  p_actual_name text default null,
  p_error_category text default null
) returns public.google_drive_folders
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_row public.google_drive_folders;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_status not in ('in_sync', 'drift_detected', 'missing', 'error') then
    raise exception 'status de verificação inválido';
  end if;

  update public.google_drive_folders
  set
    last_verification_status = p_status,
    last_verified_at = now(),
    actual_last_known_name = coalesce(p_actual_name, actual_last_known_name),
    provisioning_state = case
      when p_status = 'missing' then 'missing'
      when p_status = 'error' then 'error'
      else provisioning_state
    end,
    last_error_category = case when p_status in ('missing', 'error') then p_error_category else last_error_category end,
    updated_at = now()
  where id = p_id and organization_id = v_org_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'mapeamento de pasta não encontrado';
  end if;

  return v_row;
end;
$$;

revoke execute on function public.record_google_drive_folder_verification(uuid, text, text, text) from public;
revoke execute on function public.record_google_drive_folder_verification(uuid, text, text, text) from anon;
grant execute on function public.record_google_drive_folder_verification(uuid, text, text, text) to authenticated;

notify pgrst, 'reload schema';
