-- Somente leitura. Usado por scripts/verify-drive.mjs através de
-- `supabase db query --linked` (mesma autenticação de CLI já exigida por
-- verify:rls/verify:google) — não pelo aplicativo, que sempre passa pela
-- RLS/RPCs normais. Devolve só metadados seguros, nunca segredo.
select
  g.id,
  g.folder_kind,
  g.parent_mapping_id,
  g.external_folder_id,
  g.application_marker,
  g.expected_name,
  g.actual_last_known_name,
  g.provisioning_state
from public.google_drive_folders g
join public.google_connections gc on gc.id = g.google_connection_id
where gc.status <> 'disconnected'
  and g.provisioning_state <> 'archived'
order by g.created_at asc;
