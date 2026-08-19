-- Somente leitura. Usado por scripts/verify-forms.mjs através de
-- `supabase db query --linked` (mesma autenticação de CLI já exigida por
-- verify:rls/verify:google/verify:drive) — não pelo aplicativo, que sempre
-- passa pela RLS/RPCs normais. Devolve só metadados seguros, nunca
-- resposta, e-mail de respondente ou segredo.
select
  f.id,
  f.form_kind,
  f.template_key,
  f.template_version,
  f.template_digest,
  f.approved_title,
  f.expected_drive_file_name,
  f.actual_last_known_drive_file_name,
  f.external_form_id,
  f.external_drive_file_id,
  f.application_marker,
  f.provisioning_state,
  f.publish_state,
  d.external_folder_id as destination_folder_external_id
from public.google_forms f
join public.google_connections gc on gc.id = f.google_connection_id
join public.google_drive_folders d on d.id = f.destination_folder_mapping_id
where gc.status <> 'disconnected'
  and f.provisioning_state <> 'archived'
order by f.created_at asc;
