-- Dia 7, Sessão 3: fundação segura de provisionamento de Google Forms
-- (formulário de onboarding). Mesma disciplina de toda a integração
-- Google: `security invoker`, `set search_path = ''`, `EXECUTE` revogado
-- de `PUBLIC`/`anon`, RLS como a barreira real, auditoria gravada na
-- mesma transação da mutação, gestão restrita a `owner`
-- (`private.require_google_owner()`, Dia 7 Sessão 1) — administrador só
-- enxerga a saúde segura, nunca gerencia. Nenhuma linha aqui guarda
-- resposta de formulário, e-mail de respondente ou segredo — só
-- metadados operacionais de provisionamento.
--
-- Diferença deliberada em relação a `google_drive_folders` (Dia 7,
-- Sessão 2): o Google Forms não aceita um ID pré-gerado pela aplicação
-- (docs/GOOGLE_FORMS.md, "Por que Forms não reaproveita a idempotência
-- por ID pré-gerado do Drive") — `forms.create` sempre devolve um ID novo
-- do lado do Google, então a reconciliação de uma criação ambígua nunca
-- pode reusar o mesmo truque de "recriar com o mesmo ID"; ela depende só
-- do nome temporário único e do marcador opaco (mesma estratégia de
-- busca por marcador já usada no Drive, nunca por ID).
--
-- Padrão de "uma linha lógica por vaga, reutilizada para sempre": no
-- máximo um formulário de onboarding ativo por projeto — mesmo princípio
-- de `google_connections`/`google_drive_folders`, reforçado aqui por
-- índice único não parcial (nenhuma reserva secundária concorrente para
-- o mesmo projeto).

create table public.google_forms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  google_connection_id uuid not null references public.google_connections (id),
  project_id uuid not null references public.projects (id),
  destination_folder_mapping_id uuid not null references public.google_drive_folders (id),
  form_kind text not null check (form_kind in ('onboarding')),
  template_key text not null,
  template_version integer not null,
  template_digest text not null,
  approved_title text not null,
  expected_drive_file_name text not null,
  actual_last_known_drive_file_name text,
  external_form_id text,
  external_drive_file_id text,
  application_marker text not null,
  operation_id uuid,
  temporary_document_name text not null,
  provisioning_state text not null default 'reserved' check (provisioning_state in (
    'reserved', 'creating', 'created_unverified', 'configuring', 'moving',
    'active_unpublished', 'error', 'ambiguous', 'drifted', 'missing', 'archived'
  )),
  publish_state text not null default 'unpublished' check (publish_state in ('unpublished', 'published')),
  last_known_revision_id text,
  last_verification_status text,
  last_error_category text,
  external_created_at timestamptz,
  external_modified_at timestamptz,
  reservation_expires_at timestamptz,
  created_by uuid not null references public.app_users (id),
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

comment on table public.google_forms is
  'Mapeamento seguro AV <-> Google Forms: no máximo um formulário de onboarding por projeto, reutilizado para sempre pela mesma vaga lógica — nunca duplicado. Nenhuma resposta, e-mail de respondente, token ou segredo é guardado aqui — só metadados operacionais.';

comment on column public.google_forms.application_marker is
  'Marcador opaco e não sensível gravado também em appProperties no Drive do arquivo do Form (nunca nome de cliente/dado sensível) — usado para reencontrar o Form certo depois de uma criação ambígua, sem depender só do nome visível ou de um ID pré-gerado (Forms não aceita ID pré-gerado, diferente de pastas do Drive).';

comment on column public.google_forms.temporary_document_name is
  'Nome temporário único do documento no Drive, gravado em forms.create antes do nome final aprovado — contém o marcador opaco. Nunca inclui segredo, e-mail ou UUID interno de cliente.';

comment on column public.google_forms.operation_id is
  'Identifica a tentativa de provisionamento em curso (lease), mesmo padrão de claim/lease já usado em google_drive_folders — permite retomar uma reserva travada por um processo que caiu, sem duas tentativas concorrentes criarem dois formulários.';

comment on column public.google_forms.publish_state is
  'Sempre "unpublished" nesta sessão — nenhum código desta sessão publica um Form. Coluna existe para detecção de drift (um humano publicar manualmente pelo Google Forms é uma diferença detectável, nunca corrigida automaticamente).';

create index idx_google_forms_organization_id on public.google_forms (organization_id);
create index idx_google_forms_project_id on public.google_forms (project_id);
create index idx_google_forms_google_connection_id on public.google_forms (google_connection_id);
create index idx_google_forms_destination_folder_mapping_id on public.google_forms (destination_folder_mapping_id);

-- Uma única vaga lógica de formulário de onboarding por projeto — nunca
-- duas linhas para o mesmo projeto, em nenhum estado (não parcial:
-- diferente de google_connections, não existe aqui um estado equivalente
-- a "disconnected" que libere a vaga para reuso).
create unique index uq_google_forms_project_kind on public.google_forms (project_id, form_kind);

create unique index uq_google_forms_external_form_id
  on public.google_forms (external_form_id)
  where external_form_id is not null;

create unique index uq_google_forms_external_drive_file_id
  on public.google_forms (external_drive_file_id)
  where external_drive_file_id is not null;

create unique index uq_google_forms_marker on public.google_forms (application_marker);

create unique index uq_google_forms_operation_id
  on public.google_forms (operation_id)
  where operation_id is not null;

-- Busca de estado ativo/pendente é o caminho quente da tela e do
-- verificador — mesmo índice parcial dedicado já usado em
-- google_drive_folders/task_trello_outbox.
create index idx_google_forms_active_states
  on public.google_forms (organization_id, provisioning_state)
  where provisioning_state in (
    'reserved', 'creating', 'created_unverified', 'configuring', 'moving',
    'error', 'ambiguous', 'drifted', 'missing'
  );

alter table public.google_forms enable row level security;

create policy google_forms_select_owner_or_admin
  on public.google_forms
  for select
  to authenticated
  using (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner_or_admin()
  );

create policy google_forms_insert_owner
  on public.google_forms
  for insert
  to authenticated
  with check (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner()
  );

create policy google_forms_update_owner
  on public.google_forms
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

-- Nenhuma política de delete: apagar um mapeamento de Form real é sempre
-- uma decisão de produto futura, nunca uma ação de usuário comum (mesmo
-- princípio de google_drive_folders/google_connections).

grant select, insert, update on public.google_forms to authenticated;

-- ---------------------------------------------------------------------------
-- google_form_items — mapeamento estável entre a chave interna do
-- template (nunca o título visível da pergunta) e os IDs de item/pergunta
-- devolvidos pelo Google em forms.batchUpdate. Nenhuma resposta é
-- guardada aqui — só a estrutura.
-- ---------------------------------------------------------------------------

create table public.google_form_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  google_form_mapping_id uuid not null references public.google_forms (id),
  item_key text not null,
  section_key text not null,
  external_item_id text,
  external_question_id text,
  item_type text not null check (item_type in ('short_answer', 'paragraph', 'multiple_choice')),
  expected_index integer not null,
  required boolean not null default true,
  template_version integer not null,
  structural_digest text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint google_form_items_unique_key_per_form unique (google_form_mapping_id, item_key)
);

comment on table public.google_form_items is
  'Mapeamento estável item/pergunta do template <-> IDs reais devolvidos pelo Google em forms.batchUpdate. A reconciliação nunca usa só o título visível da pergunta (docs/GOOGLE_FORMS.md, "reordenação/edição manual quebrando mapeamento").';

create index idx_google_form_items_organization_id on public.google_form_items (organization_id);
create index idx_google_form_items_google_form_mapping_id on public.google_form_items (google_form_mapping_id);

alter table public.google_form_items enable row level security;

create policy google_form_items_select_owner_or_admin
  on public.google_form_items
  for select
  to authenticated
  using (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner_or_admin()
  );

create policy google_form_items_insert_owner
  on public.google_form_items
  for insert
  to authenticated
  with check (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner()
  );

create policy google_form_items_update_owner
  on public.google_form_items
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

grant select, insert, update on public.google_form_items to authenticated;

-- ---------------------------------------------------------------------------
-- public.reserve_google_form — passo 1/3 do provisionamento idempotente.
-- Sempre localiza a linha lógica existente pelo projeto antes de decidir
-- criar ou reutilizar — nunca insere uma segunda linha para o mesmo
-- projeto. Valida, na mesma checagem, que a conexão, o projeto e a pasta
-- de destino pertencem à organização de quem chama e que a pasta de
-- destino é realmente a "01 — Onboarding" já ativa (correção de
-- cross-organização do Drive, Dia 7 Sessão 2, aplicada aqui desde o
-- início, não como correção posterior).
-- ---------------------------------------------------------------------------

create function public.reserve_google_form(
  p_google_connection_id uuid,
  p_project_id uuid,
  p_destination_folder_mapping_id uuid,
  p_template_key text,
  p_template_version integer,
  p_template_digest text,
  p_approved_title text,
  p_expected_drive_file_name text,
  p_application_marker text,
  p_temporary_document_name text,
  p_operation_id uuid,
  p_form_kind text default 'onboarding',
  p_lease_seconds integer default 120
) returns public.google_forms
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_row public.google_forms;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_form_kind <> 'onboarding' then
    raise exception 'tipo de formulário inválido';
  end if;

  if p_approved_title is null or length(trim(p_approved_title)) = 0 then
    raise exception 'título aprovado do formulário ausente';
  end if;

  if p_expected_drive_file_name is null or length(trim(p_expected_drive_file_name)) = 0 then
    raise exception 'nome esperado do arquivo no Drive ausente';
  end if;

  if p_application_marker is null or p_temporary_document_name is null or p_operation_id is null then
    raise exception 'identificadores de reserva incompletos';
  end if;

  if p_template_version is null or p_template_version < 1 then
    raise exception 'versão de template inválida';
  end if;

  if not exists (
    select 1 from public.google_connections gc
    where gc.id = p_google_connection_id and gc.organization_id = v_org_id
  ) then
    raise exception 'conexão do Google Workspace não encontrada';
  end if;

  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.organization_id = v_org_id
  ) then
    raise exception 'projeto não encontrado';
  end if;

  if not exists (
    select 1 from public.google_drive_folders f
    where f.id = p_destination_folder_mapping_id
      and f.organization_id = v_org_id
      and f.project_id = p_project_id
      and f.folder_kind = 'onboarding'
      and f.provisioning_state = 'active'
  ) then
    raise exception 'pasta de destino "01 — Onboarding" não encontrada, não pertence a este projeto ou ainda não está ativa';
  end if;

  select * into v_row
  from public.google_forms g
  where g.project_id = p_project_id and g.form_kind = p_form_kind
  for update;

  if v_row.id is not null then
    if v_row.provisioning_state = 'active_unpublished' then
      -- Já provisionado — devolve a linha existente, nunca cria de novo
      -- (idempotência: repetir o provisionamento devolve o Form atual).
      return v_row;
    end if;

    if v_row.provisioning_state not in ('error', 'missing')
       and v_row.operation_id is not null
       and v_row.operation_id <> p_operation_id
       and v_row.reservation_expires_at is not null
       and v_row.reservation_expires_at > now() then
      raise exception 'provisionamento deste formulário já está em andamento por outra operação';
    end if;

    if v_row.provisioning_state in ('ambiguous', 'drifted') then
      raise exception 'mapeamento ambíguo ou com diferença detectada — resolução manual necessária antes de tentar novamente';
    end if;

    if v_row.provisioning_state = 'archived' then
      raise exception 'mapeamento arquivado — reprovisionamento não suportado nesta sessão';
    end if;

    -- Retoma uma reserva própria, uma reserva com lease expirado (processo
    -- anterior caiu), ou tenta de novo depois de error/missing. Nunca
    -- reatribui external_form_id/external_drive_file_id já persistidos
    -- por uma tentativa anterior de criação bem-sucedida (só
    -- transition_google_form_state grava esses campos).
    update public.google_forms
    set
      google_connection_id = p_google_connection_id,
      destination_folder_mapping_id = p_destination_folder_mapping_id,
      template_key = p_template_key,
      template_version = p_template_version,
      template_digest = p_template_digest,
      approved_title = p_approved_title,
      expected_drive_file_name = p_expected_drive_file_name,
      application_marker = p_application_marker,
      temporary_document_name = p_temporary_document_name,
      provisioning_state = 'reserved',
      operation_id = p_operation_id,
      reservation_expires_at = now() + make_interval(secs => p_lease_seconds),
      last_error_category = null,
      updated_at = now()
    where id = v_row.id
    returning * into v_row;

    return v_row;
  end if;

  insert into public.google_forms (
    organization_id, google_connection_id, project_id, destination_folder_mapping_id,
    form_kind, template_key, template_version, template_digest, approved_title,
    expected_drive_file_name, application_marker, temporary_document_name,
    provisioning_state, operation_id, reservation_expires_at, created_by
  ) values (
    v_org_id, p_google_connection_id, p_project_id, p_destination_folder_mapping_id,
    p_form_kind, p_template_key, p_template_version, p_template_digest, p_approved_title,
    p_expected_drive_file_name, p_application_marker, p_temporary_document_name,
    'reserved', p_operation_id, now() + make_interval(secs => p_lease_seconds), v_actor_id
  )
  returning * into v_row;

  return v_row;
end;
$$;

comment on function public.reserve_google_form(uuid, uuid, uuid, text, integer, text, text, text, text, text, uuid, text, integer) is
  'Passo 1/3 do provisionamento idempotente. Nunca cria uma segunda linha para o mesmo projeto — reutiliza, retoma ou devolve a linha ativa existente. Valida conexão, projeto e pasta de destino (kind=onboarding, ativa) na mesma organização de quem chama.';

revoke execute on function public.reserve_google_form(uuid, uuid, uuid, text, integer, text, text, text, text, text, uuid, text, integer) from public;
revoke execute on function public.reserve_google_form(uuid, uuid, uuid, text, integer, text, text, text, text, text, uuid, text, integer) from anon;
grant execute on function public.reserve_google_form(uuid, uuid, uuid, text, integer, text, text, text, text, text, uuid, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- public.transition_google_form_state — passo 2/3: grava o resultado de
-- uma fase real já executada em TypeScript (forms.create, Drive
-- files.update para mover/renomear, forms.batchUpdate). Nunca faz I/O de
-- rede em si. Só quem reivindicou a reserva (mesmo operation_id) pode
-- avançar o estado — mesma regra de finalize_google_drive_folder_attempt.
-- Transições para um estado terminal (active_unpublished/error/ambiguous)
-- liberam o lease; transições intermediárias mantêm o operation_id e
-- estendem o lease, permitindo que a mesma operação continue a saga.
-- ---------------------------------------------------------------------------

create function public.transition_google_form_state(
  p_id uuid,
  p_operation_id uuid,
  p_next_state text,
  p_external_form_id text default null,
  p_external_drive_file_id text default null,
  p_actual_drive_file_name text default null,
  p_last_known_revision_id text default null,
  p_error_category text default null,
  p_lease_seconds integer default 120
) returns public.google_forms
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_row public.google_forms;
  v_is_terminal boolean;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_next_state not in (
    'creating', 'created_unverified', 'configuring', 'moving',
    'active_unpublished', 'error', 'ambiguous', 'missing'
  ) then
    raise exception 'estado de transição inválido';
  end if;

  select * into v_row
  from public.google_forms
  where id = p_id and organization_id = v_org_id
  for update;

  if v_row.id is null then
    raise exception 'mapeamento de formulário não encontrado';
  end if;

  if v_row.operation_id is distinct from p_operation_id then
    raise exception 'reserva não encontrada ou já expirada';
  end if;

  v_is_terminal := p_next_state in ('active_unpublished', 'error', 'ambiguous');

  update public.google_forms
  set
    provisioning_state = p_next_state,
    external_form_id = coalesce(p_external_form_id, external_form_id),
    external_drive_file_id = coalesce(p_external_drive_file_id, external_drive_file_id),
    actual_last_known_drive_file_name = coalesce(p_actual_drive_file_name, actual_last_known_drive_file_name),
    last_known_revision_id = coalesce(p_last_known_revision_id, last_known_revision_id),
    last_verified_at = case when p_next_state = 'active_unpublished' then now() else last_verified_at end,
    last_verification_status = case when p_next_state = 'active_unpublished' then 'in_sync' else last_verification_status end,
    last_error_category = case when p_next_state in ('error', 'ambiguous', 'missing') then p_error_category else null end,
    operation_id = case when v_is_terminal then null else operation_id end,
    reservation_expires_at = case
      when v_is_terminal then null
      else now() + make_interval(secs => p_lease_seconds)
    end,
    updated_at = now()
  where id = p_id
  returning * into v_row;

  if v_is_terminal then
    insert into public.audit_logs (
      organization_id, actor_user_id, action_type, target_table, target_id,
      related_project_id, new_value, result
    ) values (
      v_org_id, v_actor_id,
      case when p_next_state = 'active_unpublished' then 'google_form_provisioned' else 'google_form_provisioning_failed' end,
      'google_forms', p_id, v_row.project_id,
      jsonb_build_object('form_kind', v_row.form_kind, 'result', p_next_state, 'error_category', p_error_category),
      case when p_next_state = 'active_unpublished' then 'success' else 'failure' end
    );
  end if;

  return v_row;
end;
$$;

comment on function public.transition_google_form_state(uuid, uuid, text, text, text, text, text, text, integer) is
  'Passo 2/3 do provisionamento idempotente. Só quem reivindicou a reserva (operation_id) pode avançar o estado. Grava auditoria só em transição para estado terminal — nunca guarda segredo em new_value.';

revoke execute on function public.transition_google_form_state(uuid, uuid, text, text, text, text, text, text, integer) from public;
revoke execute on function public.transition_google_form_state(uuid, uuid, text, text, text, text, text, text, integer) from anon;
grant execute on function public.transition_google_form_state(uuid, uuid, text, text, text, text, text, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- public.record_google_form_verification — checagem somente leitura já
-- feita em TypeScript (forms.get + Drive files.get real). Nunca cria,
-- publica, move, renomeia ou apaga nada — só registra o que foi
-- observado. Um formulário antes 'active_unpublished' que agora está com
-- drift vira 'drifted'/'missing', nunca corrigido automaticamente aqui.
-- ---------------------------------------------------------------------------

create function public.record_google_form_verification(
  p_id uuid,
  p_status text,
  p_actual_drive_file_name text default null,
  p_publish_state text default null,
  p_last_known_revision_id text default null,
  p_error_category text default null
) returns public.google_forms
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_row public.google_forms;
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

  if p_publish_state is not null and p_publish_state not in ('unpublished', 'published') then
    raise exception 'estado de publicação inválido';
  end if;

  update public.google_forms
  set
    last_verification_status = p_status,
    last_verified_at = now(),
    actual_last_known_drive_file_name = coalesce(p_actual_drive_file_name, actual_last_known_drive_file_name),
    publish_state = coalesce(p_publish_state, publish_state),
    last_known_revision_id = coalesce(p_last_known_revision_id, last_known_revision_id),
    provisioning_state = case
      when p_status = 'missing' then 'missing'
      when p_status = 'drift_detected' then 'drifted'
      when p_status = 'error' then provisioning_state
      else provisioning_state
    end,
    last_error_category = case when p_status in ('missing', 'error') then p_error_category else last_error_category end,
    updated_at = now()
  where id = p_id and organization_id = v_org_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'mapeamento de formulário não encontrado';
  end if;

  return v_row;
end;
$$;

revoke execute on function public.record_google_form_verification(uuid, text, text, text, text, text) from public;
revoke execute on function public.record_google_form_verification(uuid, text, text, text, text, text) from anon;
grant execute on function public.record_google_form_verification(uuid, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- public.upsert_google_form_item_mapping — persiste a relação estável
-- entre a chave interna do item do template e os IDs reais devolvidos
-- pelo Google em forms.batchUpdate. Upsert por (google_form_mapping_id,
-- item_key): repetir a persistência do mesmo item nunca duplica a linha.
-- ---------------------------------------------------------------------------

create function public.upsert_google_form_item_mapping(
  p_google_form_mapping_id uuid,
  p_item_key text,
  p_section_key text,
  p_item_type text,
  p_expected_index integer,
  p_required boolean,
  p_template_version integer,
  p_structural_digest text,
  p_external_item_id text default null,
  p_external_question_id text default null
) returns public.google_form_items
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_form_org_id uuid;
  v_row public.google_form_items;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_item_type not in ('short_answer', 'paragraph', 'multiple_choice') then
    raise exception 'tipo de item inválido';
  end if;

  select organization_id into v_form_org_id
  from public.google_forms
  where id = p_google_form_mapping_id;

  if v_form_org_id is null or v_form_org_id <> v_org_id then
    raise exception 'mapeamento de formulário não encontrado';
  end if;

  insert into public.google_form_items (
    organization_id, google_form_mapping_id, item_key, section_key,
    external_item_id, external_question_id, item_type, expected_index,
    required, template_version, structural_digest
  ) values (
    v_org_id, p_google_form_mapping_id, p_item_key, p_section_key,
    p_external_item_id, p_external_question_id, p_item_type, p_expected_index,
    p_required, p_template_version, p_structural_digest
  )
  on conflict (google_form_mapping_id, item_key) do update set
    section_key = excluded.section_key,
    external_item_id = excluded.external_item_id,
    external_question_id = excluded.external_question_id,
    item_type = excluded.item_type,
    expected_index = excluded.expected_index,
    required = excluded.required,
    template_version = excluded.template_version,
    structural_digest = excluded.structural_digest,
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.upsert_google_form_item_mapping(uuid, text, text, text, integer, boolean, integer, text, text, text) from public;
revoke execute on function public.upsert_google_form_item_mapping(uuid, text, text, text, integer, boolean, integer, text, text, text) from anon;
grant execute on function public.upsert_google_form_item_mapping(uuid, text, text, text, integer, boolean, integer, text, text, text) to authenticated;

notify pgrst, 'reload schema';
