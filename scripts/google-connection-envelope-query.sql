-- Somente leitura. Usado por scripts/verify-google-connection.mjs através
-- de `supabase db query --linked` (mesma autenticação de CLI já exigida por
-- verify:rls) — não pelo aplicativo, que sempre passa pelas funções
-- security definer com checagem de owner (private.get_google_credential_envelope).
-- Devolve o envelope ainda cifrado; a decifragem acontece só em Node,
-- usando GOOGLE_TOKEN_ENCRYPTION_KEY local (nunca em SQL).
select
  gc.id,
  gc.organization_id,
  gc.google_account_email,
  gc.status,
  gc.granted_scopes,
  gcc.encrypted_refresh_token,
  gcc.iv,
  gcc.auth_tag,
  gcc.key_version
from public.google_connections gc
join private.google_connection_credentials gcc on gcc.connection_id = gc.id
where gc.status <> 'disconnected'
order by gc.created_at desc
limit 1;
