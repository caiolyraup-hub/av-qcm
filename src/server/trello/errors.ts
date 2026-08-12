/**
 * Allowlist mapping from a raised Postgres exception message (see
 * `supabase/migrations/20260812200907_extend_trello_provisioning_schema.sql`)
 * to itself — same pattern as `src/server/tasks/errors.ts`. Every message
 * here was authored to already be safe, controlled PT-BR text. Anything
 * not on this list falls back to a generic message instead of ever
 * reaching the user verbatim.
 */
const KNOWN_RPC_MESSAGES = [
  "sessão inválida: usuário não autenticado ou sem organização associada",
  "não autorizado a configurar ou sincronizar o trello",
  "projeto não encontrado",
  "tarefa não encontrada",
  "quadro não configurado",
  "mapeamento de quadro não encontrado",
  "mapeamento de card não encontrado",
  "estado inválido para esta operação",
  "limite de itens por lote inválido",
  "reivindicação não encontrada ou já expirada",
  "resultado inválido",
];

const FALLBACK_MESSAGE =
  "Não foi possível concluir a operação com o Trello. Tente novamente ou contate o suporte.";

export function mapTrelloRpcError(
  rawMessage: string | null | undefined,
): string {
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

/**
 * Safe, PT-BR text for a classified Trello API error category — never the
 * raw error message (which may embed a redacted-but-still-technical
 * `METHOD /path`), matching the session prompt's "no raw response body,
 * no raw error message shown to users."
 */
const CATEGORY_MESSAGES: Record<string, string> = {
  unauthorized:
    "O Trello recusou as credenciais configuradas (não autorizado).",
  forbidden:
    "O Trello recusou a operação para este token (sem permissão suficiente).",
  not_found: "O Trello não encontrou o recurso esperado.",
  rate_limited:
    "O Trello limitou temporariamente as requisições (limite de taxa).",
  network: "Falha de rede ao contatar o Trello.",
  timeout: "O Trello não respondeu a tempo.",
  server_error:
    "O Trello está indisponível no momento (erro do servidor deles).",
  invalid_response: "O Trello devolveu uma resposta em formato inesperado.",
  database: "Falha ao registrar o estado no banco de dados da AV.",
  unknown: "Falha desconhecida ao contatar o Trello.",
};

export function describeTrelloErrorCategory(
  category: string | null | undefined,
): string {
  if (!category) return CATEGORY_MESSAGES.unknown;
  return CATEGORY_MESSAGES[category] ?? CATEGORY_MESSAGES.unknown;
}
