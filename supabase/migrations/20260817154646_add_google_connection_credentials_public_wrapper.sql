-- Correção da própria Sessão (Dia 7, Sessão 1): PostgREST/Data API só
-- alcança os schemas listados em [api].schemas (public/graphql_public,
-- docs/RLS.md, RUNBOOK.md seção "Funções privilegiadas vivem no schema
-- private") — o cliente Supabase JS do servidor (src/server/google/*)
-- nunca conseguiria chamar private.get_google_credential_envelope
-- diretamente. Esta migration aditiva expõe um wrapper fino em public,
-- security invoker, que só repassa para a função privilegiada real — o
-- mesmo padrão de indireção já usado por upsert_google_connection ao
-- chamar private.upsert_google_credential_envelope internamente. Nenhuma
-- migration já aplicada foi editada.

create function public.get_google_connection_credentials(p_connection_id uuid)
returns table (encrypted_refresh_token text, iv text, auth_tag text, key_version integer)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return query select * from private.get_google_credential_envelope(p_connection_id);
end;
$$;

comment on function public.get_google_connection_credentials(uuid) is
  'Wrapper security invoker chamável via Data API — a checagem real de owner + organização acontece dentro de private.get_google_credential_envelope (security definer), nunca aqui.';

revoke execute on function public.get_google_connection_credentials(uuid) from public;
revoke execute on function public.get_google_connection_credentials(uuid) from anon;
grant execute on function public.get_google_connection_credentials(uuid) to authenticated;

notify pgrst, 'reload schema';
