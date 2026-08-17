/**
 * Safe, PT-BR text for Drive provisioning/drift error categories — never
 * the raw provider error body or a redacted-but-technical `METHOD /path`
 * string shown to end users. Same convention as `src/server/google/errors.ts`.
 */

const PROVISIONING_CATEGORY_MESSAGES: Record<string, string> = {
  not_configured:
    "A integração com o Google Workspace ainda não está configurada nesta instalação.",
  no_connection:
    "Nenhuma conexão com o Google Workspace foi encontrada para esta organização.",
  revoked:
    "O acesso foi revogado do lado do Google. Reautorize a conexão em /app/configuracoes/google.",
  parent_not_ready:
    "A pasta-mãe ainda não foi confirmada como criada — tente novamente em instantes.",
  reservation_in_progress:
    "Este provisionamento já está em andamento (possivelmente em outra aba). Aguarde e tente novamente.",
  ambiguous_mapping:
    "Foi encontrada mais de uma pasta correspondente no Drive — resolução manual necessária antes de continuar.",
  verification_failed:
    "A pasta criada não confere com o esperado (nome, tipo, pasta-mãe ou marcador). Resolução manual necessária.",
  duplicate_marker:
    "Mais de uma pasta no Drive tem o mesmo marcador interno — resolução manual necessária.",
  network_error: "Falha de rede ao contatar o Google Drive.",
  provider_error:
    "O Google Drive está indisponível ou recusou a operação no momento.",
  unknown: "Falha desconhecida ao provisionar a pasta no Google Drive.",
};

export function describeDriveProvisioningError(
  category: string | null | undefined,
): string {
  if (!category) return PROVISIONING_CATEGORY_MESSAGES.unknown;
  return (
    PROVISIONING_CATEGORY_MESSAGES[category] ??
    PROVISIONING_CATEGORY_MESSAGES.unknown
  );
}

const DRIFT_STATUS_MESSAGES: Record<string, string> = {
  in_sync: "Em sincronia com o Drive real.",
  drift_detected: "Diferença encontrada em relação ao Drive real.",
  missing:
    "A pasta não foi encontrada no Drive (pode ter sido apagada, movida para a lixeira ou o acesso foi revogado).",
  error: "Não foi possível verificar esta pasta no momento.",
};

export function describeDriftStatus(status: string | null | undefined): string {
  if (!status) return "Ainda não verificado.";
  return DRIFT_STATUS_MESSAGES[status] ?? "Estado de verificação desconhecido.";
}
