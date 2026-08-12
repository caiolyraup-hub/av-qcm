/**
 * Allowlist mapping from a raised Postgres exception message (see the
 * `raise exception` texts in supabase/migrations/20260812124559_create_
 * project_workflow_functions.sql) to itself — every message in this list
 * was authored specifically to already be safe, controlled PT-BR text with
 * no SQL, UUID or internal policy name in it. Anything NOT on this list
 * (an RLS "new row violates row-level security policy for table ..."
 * message, a connection error, a constraint name) falls back to a single
 * generic message instead of ever reaching the user verbatim (session
 * prompt Scope 2: "Do not expose raw PostgreSQL errors, SQL, UUIDs, or
 * internal policy names to the user").
 */
const KNOWN_RPC_MESSAGES = [
  "sessão inválida: usuário não autenticado ou sem organização associada",
  "não autorizado a criar projetos",
  "não autorizado a atribuir ou transferir projetos",
  "nome da empresa é obrigatório",
  "nome do decisor é obrigatório",
  "projeto não encontrado",
  "gestor não encontrado",
  "o gestor indicado está inativo e não pode receber projetos",
  "o usuário indicado não tem o papel de gestor",
  "o projeto já está atribuído a este gestor",
];

const FALLBACK_MESSAGE =
  "Não foi possível concluir a operação. Tente novamente ou contate o suporte.";

export function mapRpcError(rawMessage: string | null | undefined): string {
  if (rawMessage) {
    const match = KNOWN_RPC_MESSAGES.find((known) =>
      rawMessage.toLowerCase().includes(known),
    );

    if (match) {
      return `${match.charAt(0).toUpperCase()}${match.slice(1)}.`;
    }
  }

  return FALLBACK_MESSAGE;
}
