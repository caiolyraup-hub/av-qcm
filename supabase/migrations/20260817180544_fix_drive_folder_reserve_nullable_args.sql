-- Correção da própria Sessão (Dia 7, Sessão 2): `p_project_id`/
-- `p_parent_mapping_id` são genuinely opcionais (nulos para a pasta raiz
-- e para a coleção "Clientes"), mas sem `default` o gerador de tipos do
-- Supabase marca os dois como obrigatórios (`string`, não
-- `string | undefined`) — o código TypeScript não conseguia passar
-- `null` para eles. PostgreSQL só aceita `default` em parâmetros no
-- final da lista, então os dois foram movidos para o fim (antes de
-- `p_lease_seconds`, que já tinha default) — mesma função, mesmo
-- comportamento, só a ordem dos parâmetros mudou. Como isso troca a
-- assinatura de tipos, a função antiga precisa ser removida antes de
-- criar a nova (CREATE OR REPLACE não troca a lista de tipos de
-- parâmetros). Nenhuma migration já aplicada foi editada.

drop function if exists public.reserve_google_drive_folder(uuid, uuid, text, uuid, text, text, text, uuid, integer);

create function public.reserve_google_drive_folder(
  p_google_connection_id uuid,
  p_folder_kind text,
  p_expected_name text,
  p_external_folder_id text,
  p_application_marker text,
  p_operation_id uuid,
  p_project_id uuid default null,
  p_parent_mapping_id uuid default null,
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

comment on function public.reserve_google_drive_folder(uuid, text, text, text, text, uuid, uuid, uuid, integer) is
  'Passo 1/3 do provisionamento idempotente. Nunca cria uma segunda linha para a mesma vaga lógica — reutiliza, retoma ou devolve a linha ativa existente.';

revoke execute on function public.reserve_google_drive_folder(uuid, text, text, text, text, uuid, uuid, uuid, integer) from public;
revoke execute on function public.reserve_google_drive_folder(uuid, text, text, text, text, uuid, uuid, uuid, integer) from anon;
grant execute on function public.reserve_google_drive_folder(uuid, text, text, text, text, uuid, uuid, uuid, integer) to authenticated;

notify pgrst, 'reload schema';
