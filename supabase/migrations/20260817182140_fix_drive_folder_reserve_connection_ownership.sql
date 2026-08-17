-- Correção real encontrada ao escrever os testes de persona cross-
-- organização desta sessão (Dia 7, Sessão 2), antes de qualquer dado
-- real existir: `reserve_google_drive_folder` gravava
-- `organization_id = v_org_id` (a organização de quem chama) mas nunca
-- validava que `p_google_connection_id` pertence a essa mesma
-- organização — um owner de outra organização podia, em tese, referenciar
-- a conexão Google de uma organização alheia numa linha gravada com o
-- `organization_id` dele mesmo (inconsistência de dados entre a linha e a
-- conexão referenciada, mesma classe de risco documentada em
-- `docs/THREAT_MODEL.md` T-15). Mesma assinatura de tipos da versão
-- anterior — `create or replace` é suficiente, sem precisar de `drop`.

create or replace function public.reserve_google_drive_folder(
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

  -- A conexão referenciada precisa pertencer à mesma organização de quem
  -- chama — nunca confia só no organization_id que a própria chamada vai
  -- gravar.
  if not exists (
    select 1 from public.google_connections gc
    where gc.id = p_google_connection_id and gc.organization_id = v_org_id
  ) then
    raise exception 'conexão do Google Workspace não encontrada';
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

  -- p_parent_mapping_id e p_project_id, quando informados, também
  -- precisam pertencer à mesma organização — mesma classe de checagem,
  -- evitando uma pasta filha ou um projeto referenciar dados de outra
  -- organização.
  if p_parent_mapping_id is not null and not exists (
    select 1 from public.google_drive_folders parent
    where parent.id = p_parent_mapping_id and parent.organization_id = v_org_id
  ) then
    raise exception 'pasta-mãe não encontrada';
  end if;

  if p_project_id is not null and not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.organization_id = v_org_id
  ) then
    raise exception 'projeto não encontrado';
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

notify pgrst, 'reload schema';
