-- Dia 7, Sessão 1: fundação segura da conexão OAuth com o Google Workspace
-- (Drive/Forms, escopo drive.file). Esta sessão não cria pasta, arquivo,
-- formulário, resposta, watch ou recurso do Pub/Sub — só a conexão em si.
--
-- Modelo, decidido com Caio antes desta migration:
-- * conta Google: pessoal de Caio (risco de continuidade documentado em
--   docs/RISKS.md e docs/GOOGLE_WORKSPACE.md);
-- * projeto Google Cloud: dedicado ao AV QCM;
-- * quem gerencia (conectar/reautorizar/desconectar/verificar): só `owner`;
-- * `owner` e `administrator` podem ver o status seguro da conexão;
-- * escopo concedido: só `https://www.googleapis.com/auth/drive.file`.
--
-- Mesmo padrão de toda a integração: `security invoker` nas funções
-- chamáveis pela aplicação, `set search_path = ''`, `EXECUTE` revogado de
-- `PUBLIC`/`anon`, RLS como a barreira real por trás de cada RPC, auditoria
-- gravada na mesma transação da mutação. Diferença deliberada em relação ao
-- Trello: o Trello nunca guarda credencial em tabela (par chave+token fica
-- só em `.env.local`); o Google exige refresh token persistido no banco
-- (token de acesso expira em ~1h), então esta migration introduz a primeira
-- tabela do projeto que guarda um segredo — sempre cifrado, nunca em texto
-- puro, isolado em `private` sem nenhum GRANT direto a `authenticated`.

-- ---------------------------------------------------------------------------
-- google_connections — metadados seguros, sem segredo nenhum. Uma linha por
-- organização, sempre a mesma linha lógica ao longo do ciclo de vida
-- (conectar → verificar → reautorizar → desconectar → reconectar), nunca
-- duplicada.
-- ---------------------------------------------------------------------------

create table public.google_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  google_account_email text not null,
  google_account_id text not null,
  granted_scopes text[] not null,
  status text not null check (status in ('connected', 'needs_reauth', 'disconnected', 'error')),
  connected_by uuid not null references public.app_users (id),
  connected_at timestamptz not null default now(),
  reauthorized_by uuid references public.app_users (id),
  reauthorized_at timestamptz,
  last_verified_at timestamptz,
  last_verification_result text check (last_verification_result is null or last_verification_result in ('success', 'failure')),
  last_error_category text,
  disconnected_by uuid references public.app_users (id),
  disconnected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint google_connections_granted_scopes_not_empty check (array_length(granted_scopes, 1) > 0)
);

comment on table public.google_connections is
  'Metadados seguros da conexão OAuth com o Google Workspace da organização. Nenhuma coluna aqui guarda token, código de autorização ou segredo — ver private.google_connection_credentials para o envelope cifrado.';

comment on column public.google_connections.google_account_id is
  'Identificador estável da conta Google (Drive about.get -> user.permissionId), não é segredo, usado para confirmar que a identidade autenticada continua a mesma entre verificações.';

comment on column public.google_connections.granted_scopes is
  'Escopos efetivamente concedidos pelo Google na última troca de código/verificação (nunca assumidos a partir do que foi solicitado) — ver docs/GOOGLE_WORKSPACE.md.';

create index idx_google_connections_organization_id on public.google_connections (organization_id);

-- Uma única conexão ativa (não desconectada) por organização — reautorizar
-- atualiza a linha existente; desconectar libera o espaço para uma futura
-- reconexão sem deixar duas linhas "vivas" ao mesmo tempo.
create unique index uq_google_connections_active_per_org
  on public.google_connections (organization_id)
  where status <> 'disconnected';

alter table public.google_connections enable row level security;

create policy google_connections_select_owner_or_admin
  on public.google_connections
  for select
  to authenticated
  using (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner_or_admin()
  );

create policy google_connections_insert_owner
  on public.google_connections
  for insert
  to authenticated
  with check (
    organization_id = private.current_organization_id()
    and private.current_user_is_owner()
  );

create policy google_connections_update_owner
  on public.google_connections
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

-- Nenhuma política de delete: ninguém apaga uma conexão pela aplicação
-- comum, só marca como 'disconnected' — histórico preservado, mesmo
-- princípio já usado em audit_logs/project_assignments.

grant select, insert, update on public.google_connections to authenticated;

-- ---------------------------------------------------------------------------
-- private.google_connection_credentials — envelope cifrado do refresh
-- token. Nenhum GRANT de tabela para authenticated/anon: o único caminho de
-- acesso são as três funções security definer abaixo, cada uma validando
-- owner + organização antes de tocar a linha. RLS habilitada mesmo assim,
-- sem nenhuma política — nega tudo por padrão, mesmo se um GRANT futuro for
-- adicionado por engano.
-- ---------------------------------------------------------------------------

create table private.google_connection_credentials (
  connection_id uuid primary key references public.google_connections (id),
  encrypted_refresh_token text not null,
  iv text not null,
  auth_tag text not null,
  key_version integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table private.google_connection_credentials is
  'Envelope cifrado (AES-256-GCM) do refresh token do Google. Ciphertext/IV/tag em base64, cada um em coluna própria. Decifrar só acontece em Node (src/server/google/crypto.ts), nunca em SQL. Uma chave errada, um ciphertext alterado ou uma tag inválida falham fechado (GOOGLE_TOKEN_ENCRYPTION_KEY).';

alter table private.google_connection_credentials enable row level security;

revoke all on table private.google_connection_credentials from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- private.require_google_owner — só o proprietário gerencia a conexão
-- Google (decisão explícita de Caio; diferente de
-- private.require_trello_owner_or_admin, que também libera administrador).
-- ---------------------------------------------------------------------------

create function private.require_google_owner() returns void
language plpgsql
set search_path = ''
as $$
begin
  if not private.current_user_is_owner() then
    raise exception 'não autorizado a gerenciar a conexão com o Google Workspace';
  end if;
end;
$$;

revoke execute on function private.require_google_owner() from public;
grant execute on function private.require_google_owner() to authenticated;

-- ---------------------------------------------------------------------------
-- private.upsert_google_credential_envelope / get / clear — únicos pontos de
-- escrita/leitura/remoção do segredo. Cada uma revalida owner + organização
-- por conta própria (nunca confia no chamador já ter validado), porque têm
-- EXECUTE concedido a authenticated e podem ser chamadas diretamente.
-- ---------------------------------------------------------------------------

create function private.upsert_google_credential_envelope(
  p_connection_id uuid,
  p_encrypted_refresh_token text,
  p_iv text,
  p_auth_tag text,
  p_key_version integer
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  if not private.current_user_is_owner() then
    raise exception 'não autorizado a gerenciar a conexão com o Google Workspace';
  end if;

  select organization_id into v_org_id
  from public.google_connections
  where id = p_connection_id;

  if v_org_id is null or v_org_id <> private.current_organization_id() then
    raise exception 'conexão do Google Workspace não encontrada';
  end if;

  if p_encrypted_refresh_token is null or p_iv is null or p_auth_tag is null or p_key_version is null then
    raise exception 'envelope de credencial incompleto';
  end if;

  insert into private.google_connection_credentials (
    connection_id, encrypted_refresh_token, iv, auth_tag, key_version
  ) values (
    p_connection_id, p_encrypted_refresh_token, p_iv, p_auth_tag, p_key_version
  )
  on conflict (connection_id) do update set
    encrypted_refresh_token = excluded.encrypted_refresh_token,
    iv = excluded.iv,
    auth_tag = excluded.auth_tag,
    key_version = excluded.key_version,
    updated_at = now();
end;
$$;

revoke execute on function private.upsert_google_credential_envelope(uuid, text, text, text, integer) from public;
revoke execute on function private.upsert_google_credential_envelope(uuid, text, text, text, integer) from anon;
grant execute on function private.upsert_google_credential_envelope(uuid, text, text, text, integer) to authenticated;

create function private.get_google_credential_envelope(p_connection_id uuid)
returns table (encrypted_refresh_token text, iv text, auth_tag text, key_version integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  if not private.current_user_is_owner() then
    raise exception 'não autorizado a gerenciar a conexão com o Google Workspace';
  end if;

  select organization_id into v_org_id
  from public.google_connections
  where id = p_connection_id;

  if v_org_id is null or v_org_id <> private.current_organization_id() then
    raise exception 'conexão do Google Workspace não encontrada';
  end if;

  return query
  select c.encrypted_refresh_token, c.iv, c.auth_tag, c.key_version
  from private.google_connection_credentials c
  where c.connection_id = p_connection_id;
end;
$$;

revoke execute on function private.get_google_credential_envelope(uuid) from public;
revoke execute on function private.get_google_credential_envelope(uuid) from anon;
grant execute on function private.get_google_credential_envelope(uuid) to authenticated;

create function private.clear_google_credential_envelope(p_connection_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  if not private.current_user_is_owner() then
    raise exception 'não autorizado a gerenciar a conexão com o Google Workspace';
  end if;

  select organization_id into v_org_id
  from public.google_connections
  where id = p_connection_id;

  if v_org_id is null or v_org_id <> private.current_organization_id() then
    raise exception 'conexão do Google Workspace não encontrada';
  end if;

  delete from private.google_connection_credentials where connection_id = p_connection_id;
end;
$$;

revoke execute on function private.clear_google_credential_envelope(uuid) from public;
revoke execute on function private.clear_google_credential_envelope(uuid) from anon;
grant execute on function private.clear_google_credential_envelope(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- public.upsert_google_connection — chamada pelo callback OAuth depois de
-- uma troca de código bem-sucedida e de about.get confirmar a identidade.
-- Primeira chamada para a organização = conectar; chamada seguinte = sempre
-- reautorizar a mesma linha lógica (nunca cria uma segunda linha ativa —
-- a `uq_google_connections_active_per_org` também barra isso no banco).
-- ---------------------------------------------------------------------------

create function public.upsert_google_connection(
  p_google_account_email text,
  p_google_account_id text,
  p_granted_scopes text[],
  p_encrypted_refresh_token text,
  p_iv text,
  p_auth_tag text,
  p_key_version integer
) returns public.google_connections
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_connection public.google_connections;
  v_is_first_connection boolean;
  v_action_type text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_google_account_email is null or length(trim(p_google_account_email)) = 0 then
    raise exception 'e-mail da conta Google ausente';
  end if;

  if p_google_account_id is null or length(trim(p_google_account_id)) = 0 then
    raise exception 'identificador da conta Google ausente';
  end if;

  if p_granted_scopes is null or array_length(p_granted_scopes, 1) is null then
    raise exception 'nenhum escopo concedido informado';
  end if;

  select * into v_connection
  from public.google_connections
  where organization_id = v_org_id
  for update;

  v_is_first_connection := v_connection.id is null;
  v_action_type := case when v_is_first_connection then 'google_connection_connected' else 'google_connection_reauthorized' end;

  if v_is_first_connection then
    insert into public.google_connections (
      organization_id, google_account_email, google_account_id, granted_scopes,
      status, connected_by, connected_at
    ) values (
      v_org_id, p_google_account_email, p_google_account_id, p_granted_scopes,
      'connected', v_actor_id, now()
    )
    returning * into v_connection;
  else
    update public.google_connections
    set
      google_account_email = p_google_account_email,
      google_account_id = p_google_account_id,
      granted_scopes = p_granted_scopes,
      status = 'connected',
      reauthorized_by = v_actor_id,
      reauthorized_at = now(),
      last_error_category = null,
      disconnected_by = null,
      disconnected_at = null,
      updated_at = now()
    where id = v_connection.id
    returning * into v_connection;
  end if;

  perform private.upsert_google_credential_envelope(
    v_connection.id, p_encrypted_refresh_token, p_iv, p_auth_tag, p_key_version
  );

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    new_value, result
  ) values (
    v_org_id, v_actor_id, v_action_type, 'google_connections', v_connection.id,
    jsonb_build_object(
      'google_account_email', p_google_account_email,
      'granted_scopes', p_granted_scopes
    ),
    'success'
  );

  return v_connection;
end;
$$;

comment on function public.upsert_google_connection(text, text, text[], text, text, text, integer) is
  'Único ponto de escrita para conectar/reautorizar. Nunca cria uma segunda linha ativa para a mesma organização (uq_google_connections_active_per_org). Só owner (private.require_google_owner) — decisão explícita de Caio, diferente do modelo owner/admin do Trello.';

revoke execute on function public.upsert_google_connection(text, text, text[], text, text, text, integer) from public;
revoke execute on function public.upsert_google_connection(text, text, text[], text, text, text, integer) from anon;
grant execute on function public.upsert_google_connection(text, text, text[], text, text, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- public.record_google_verification — grava o resultado de uma checagem
-- somente leitura já feita em TypeScript (about.get). Nunca faz I/O de rede
-- em si, mesmo princípio de record_task_reconciliation_check do Trello.
-- ---------------------------------------------------------------------------

create function public.record_google_verification(
  p_connection_id uuid,
  p_result text,
  p_granted_scopes text[] default null,
  p_error_category text default null
) returns public.google_connections
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_connection public.google_connections;
  v_next_status text;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  if p_result not in ('success', 'failure') then
    raise exception 'resultado de verificação inválido';
  end if;

  select * into v_connection
  from public.google_connections
  where id = p_connection_id and organization_id = v_org_id
  for update;

  if v_connection.id is null then
    raise exception 'conexão do Google Workspace não encontrada';
  end if;

  v_next_status := case
    when p_result = 'success' then 'connected'
    when p_error_category = 'needs_reauth' then 'needs_reauth'
    else 'error'
  end;

  update public.google_connections
  set
    last_verified_at = now(),
    last_verification_result = p_result,
    last_error_category = case when p_result = 'failure' then p_error_category else null end,
    status = v_next_status,
    granted_scopes = coalesce(p_granted_scopes, granted_scopes),
    updated_at = now()
  where id = p_connection_id
  returning * into v_connection;

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    new_value, result
  ) values (
    v_org_id, v_actor_id, 'google_connection_verified', 'google_connections', p_connection_id,
    jsonb_build_object('error_category', p_error_category),
    p_result
  );

  return v_connection;
end;
$$;

revoke execute on function public.record_google_verification(uuid, text, text[], text) from public;
revoke execute on function public.record_google_verification(uuid, text, text[], text) from anon;
grant execute on function public.record_google_verification(uuid, text, text[], text) to authenticated;

-- ---------------------------------------------------------------------------
-- public.disconnect_google_connection — desconexão explícita, sempre com
-- confirmação na UI antes de chamar esta função. Apaga o envelope cifrado
-- (private.clear_google_credential_envelope) mas preserva a linha de
-- metadados e o histórico de auditoria — nunca apaga silenciosamente.
-- ---------------------------------------------------------------------------

create function public.disconnect_google_connection(p_connection_id uuid) returns public.google_connections
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_org_id uuid;
  v_connection public.google_connections;
begin
  v_actor_id := private.current_app_user_id();
  v_org_id := private.current_organization_id();

  if v_actor_id is null or v_org_id is null then
    raise exception 'sessão inválida: usuário não autenticado ou sem organização associada';
  end if;

  perform private.require_google_owner();

  update public.google_connections
  set
    status = 'disconnected',
    disconnected_by = v_actor_id,
    disconnected_at = now(),
    updated_at = now()
  where id = p_connection_id and organization_id = v_org_id and status <> 'disconnected'
  returning * into v_connection;

  if v_connection.id is null then
    raise exception 'conexão do Google Workspace não encontrada ou já desconectada';
  end if;

  perform private.clear_google_credential_envelope(p_connection_id);

  insert into public.audit_logs (
    organization_id, actor_user_id, action_type, target_table, target_id,
    new_value, result
  ) values (
    v_org_id, v_actor_id, 'google_connection_disconnected', 'google_connections', p_connection_id,
    jsonb_build_object('google_account_email', v_connection.google_account_email),
    'success'
  );

  return v_connection;
end;
$$;

revoke execute on function public.disconnect_google_connection(uuid) from public;
revoke execute on function public.disconnect_google_connection(uuid) from anon;
grant execute on function public.disconnect_google_connection(uuid) to authenticated;

notify pgrst, 'reload schema';
