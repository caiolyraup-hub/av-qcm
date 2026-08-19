/**
 * Safe, PT-BR text for Forms provisioning/drift error categories — never
 * the raw provider error body or a redacted-but-technical `METHOD /path`
 * string shown to end users. Same convention as
 * `src/server/google/driveErrors.ts`.
 */

const PROVISIONING_CATEGORY_MESSAGES: Record<string, string> = {
  not_configured:
    "A integração com o Google Workspace ainda não está configurada nesta instalação.",
  no_connection:
    "Nenhuma conexão com o Google Workspace foi encontrada para esta organização.",
  revoked:
    "O acesso foi revogado do lado do Google. Reautorize a conexão em /app/configuracoes/google.",
  folder_not_ready:
    'A pasta "01 — Onboarding" deste projeto ainda não está ativa no Drive. Provisione e verifique a árvore de pastas antes de criar o formulário.',
  reservation_in_progress:
    "Este provisionamento já está em andamento (possivelmente em outra aba). Aguarde e tente novamente.",
  ambiguous_mapping:
    "A criação anterior ficou ambígua (resposta perdida) e a busca por marcador não encontrou exatamente um formulário — resolução manual necessária.",
  duplicate_marker:
    "Mais de um formulário no Drive tem o mesmo marcador interno — resolução manual necessária.",
  verification_failed:
    "O formulário criado não confere com o esperado (título, tipo, pasta ou marcador). Resolução manual necessária.",
  archived:
    "O mapeamento deste formulário está arquivado — reprovisionamento não é suportado nesta sessão.",
  network_error: "Falha de rede ao contatar o Google.",
  provider_error:
    "O Google está indisponível ou recusou a operação no momento.",
  unknown: "Falha desconhecida ao provisionar o formulário no Google Forms.",
};

export function describeFormsProvisioningError(
  category: string | null | undefined,
): string {
  if (!category) return PROVISIONING_CATEGORY_MESSAGES.unknown;
  return (
    PROVISIONING_CATEGORY_MESSAGES[category] ??
    PROVISIONING_CATEGORY_MESSAGES.unknown
  );
}

const DRIFT_STATUS_MESSAGES: Record<string, string> = {
  in_sync: "Em sincronia com o Google Forms/Drive real.",
  drift_detected: "Diferença encontrada em relação ao formulário real.",
  missing:
    "O formulário não foi encontrado (pode ter sido apagado, movido para a lixeira ou o acesso foi revogado).",
  error: "Não foi possível verificar este formulário no momento.",
};

export function describeFormsDriftStatus(
  status: string | null | undefined,
): string {
  if (!status) return "Ainda não verificado.";
  return DRIFT_STATUS_MESSAGES[status] ?? "Estado de verificação desconhecido.";
}

const DRIFT_ISSUE_LABELS: Record<string, string> = {
  form_missing: "Formulário não encontrado no Google Forms",
  drive_file_missing: "Arquivo do formulário não encontrado no Drive",
  trashed: "Arquivo do formulário está na lixeira do Drive",
  wrong_mime_type: "Tipo de item diferente de formulário do Google",
  wrong_parent: 'Pasta-mãe diferente da esperada ("01 — Onboarding")',
  unexpected_drive_file_name: "Nome do arquivo no Drive diferente do esperado",
  unexpected_title: "Título visível do formulário diferente do aprovado",
  marker_mismatch: "Marcador de aplicativo não confere",
  unexpectedly_published:
    "Formulário está publicado (deveria estar não publicado)",
  section_mismatch: "Seções não conferem com o template aprovado",
  question_mismatch: "Perguntas não conferem com o template aprovado",
  template_version_mismatch:
    "Versão do template não confere com o mapeamento salvo",
};

export function describeFormsDriftIssue(issue: string): string {
  return DRIFT_ISSUE_LABELS[issue] ?? issue;
}
