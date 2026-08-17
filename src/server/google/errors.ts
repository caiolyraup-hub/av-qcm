/**
 * Allowlist mapping from a raised Postgres exception message (see
 * `supabase/migrations/20260817142759_add_google_workspace_connection.sql`)
 * to itself — same pattern as `src/server/trello/errors.ts`. Every message
 * here was authored to already be safe, controlled PT-BR text. Anything not
 * on this list falls back to a generic message instead of ever reaching the
 * user verbatim (never a raw Postgres/provider error).
 */
const KNOWN_RPC_MESSAGES = [
  "sessão inválida: usuário não autenticado ou sem organização associada",
  "não autorizado a gerenciar a conexão com o google workspace",
  "e-mail da conta google ausente",
  "identificador da conta google ausente",
  "nenhum escopo concedido informado",
  "envelope de credencial incompleto",
  "conexão do google workspace não encontrada",
  "conexão do google workspace não encontrada ou já desconectada",
  "resultado de verificação inválido",
];

const FALLBACK_MESSAGE =
  "Não foi possível concluir a operação com o Google Workspace. Tente novamente ou contate o suporte.";

export function mapGoogleRpcError(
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
 * Safe, PT-BR text for a classified Google OAuth/API error category —
 * never the raw provider error body or a redacted-but-technical
 * `METHOD /path` string shown to end users.
 */
const CALLBACK_CATEGORY_MESSAGES: Record<string, string> = {
  access_denied:
    "Você cancelou a autorização no Google — nenhuma conexão foi criada ou alterada.",
  missing_code:
    "O Google não devolveu um código de autorização. Tente conectar novamente.",
  missing_state:
    "Não foi possível validar esta tentativa de conexão (parâmetro de segurança ausente). Tente novamente.",
  state_expired:
    "Esta tentativa de conexão expirou. Inicie a conexão novamente.",
  state_mismatch:
    "Não foi possível validar esta tentativa de conexão (parâmetro de segurança não confere). Tente novamente.",
  state_reused:
    "Esta tentativa de conexão já foi usada. Inicie a conexão novamente.",
  invalid_verifier:
    "Falha na validação de segurança da conexão (PKCE). Tente novamente.",
  token_exchange_failed:
    "O Google recusou a troca do código de autorização. Tente novamente.",
  missing_refresh_token:
    "O Google não devolveu uma credencial de acesso contínuo. Revogue o acesso da AV na sua conta Google e tente conectar novamente.",
  insufficient_scope:
    "O Google concedeu menos acesso do que o necessário (esperado: apenas Drive por arquivo). Tente novamente e aceite o escopo solicitado.",
  unexpected_scope:
    "O Google concedeu um acesso mais amplo do que o solicitado. Por segurança, a conexão não foi criada — contate o suporte.",
  identity_mismatch:
    "A conta Google confirmada é diferente da conta já conectada. Desconecte a conta atual antes de conectar uma conta diferente.",
  identity_check_failed:
    "Não foi possível confirmar a identidade da conta Google conectada.",
  session_mismatch:
    "Sua sessão mudou durante a conexão. Faça login novamente e repita a conexão.",
  malformed_response: "O Google devolveu uma resposta em formato inesperado.",
  not_configured:
    "A integração com o Google Workspace ainda não está configurada nesta instalação.",
};

export function describeGoogleCallbackError(
  category: string | null | undefined,
): string {
  if (!category) return FALLBACK_MESSAGE;
  return CALLBACK_CATEGORY_MESSAGES[category] ?? FALLBACK_MESSAGE;
}

const VERIFICATION_CATEGORY_MESSAGES: Record<string, string> = {
  not_configured:
    "A integração com o Google Workspace ainda não está configurada nesta instalação.",
  no_connection:
    "Nenhuma conexão com o Google Workspace foi encontrada para esta organização.",
  decryption_failed:
    "Não foi possível ler a credencial armazenada. Reautorize a conexão.",
  revoked: "O acesso foi revogado do lado do Google. Reautorize a conexão.",
  needs_reauth: "A conexão precisa ser reautorizada.",
  insufficient_scope:
    "O escopo concedido não é mais suficiente. Reautorize a conexão.",
  unexpected_scope:
    "Foi detectado um escopo mais amplo do que o esperado. Reautorize a conexão.",
  identity_mismatch:
    "A identidade confirmada no Google é diferente da conta registrada nesta conexão.",
  provider_error:
    "O Google está indisponível ou recusou a verificação no momento.",
  network_error: "Falha de rede ao contatar o Google.",
  malformed_response: "O Google devolveu uma resposta em formato inesperado.",
};

export function describeGoogleVerificationError(
  category: string | null | undefined,
): string {
  if (!category) return FALLBACK_MESSAGE;
  return VERIFICATION_CATEGORY_MESSAGES[category] ?? FALLBACK_MESSAGE;
}

/**
 * The settings page receives `?error=` from two different sources: the
 * OAuth callback route (a short category code, e.g. `state_mismatch`) and
 * Server Actions (an already-human PT-BR sentence, e.g. "Sua conta não tem
 * permissão..."). This resolves either into safe display text without the
 * page needing to know which source it came from.
 */
export function resolveGoogleErrorMessage(raw: string): string {
  return (
    CALLBACK_CATEGORY_MESSAGES[raw] ??
    VERIFICATION_CATEGORY_MESSAGES[raw] ??
    raw
  );
}
