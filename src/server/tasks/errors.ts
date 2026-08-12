/**
 * Allowlist mapping from a raised Postgres exception message (see the
 * `raise exception` texts in supabase/migrations/20260812151304_create_
 * task_workflow_functions.sql) to itself — every message here was
 * authored to already be safe, controlled PT-BR text with no SQL, UUID or
 * internal policy name in it. Anything not on this list falls back to a
 * generic message instead of ever reaching the user verbatim (same
 * pattern as src/server/projects/errors.ts).
 */
const KNOWN_RPC_MESSAGES = [
  "sessão inválida: usuário não autenticado ou sem organização associada",
  "não autorizado a criar tarefas",
  "título da tarefa é obrigatório",
  "projeto não encontrado",
  "responsável não encontrado",
  "hora do prazo exige uma data de prazo",
  "tarefa não encontrada",
  "estado de tarefa inválido",
  "transição de estado não permitida",
  "tarefa já está arquivada",
  "regra de recorrência não encontrada",
  "não autorizado a gerar ocorrências desta regra",
  "regra de recorrência está pausada",
];

const FALLBACK_MESSAGE =
  "Não foi possível concluir a operação. Tente novamente ou contate o suporte.";

export function mapTaskRpcError(rawMessage: string | null | undefined): string {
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
