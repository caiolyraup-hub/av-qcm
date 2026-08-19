import { createHash } from "node:crypto";

/**
 * The approved AV QCM onboarding Google Form template (Dia 7, Sessão 3 —
 * approved by Caio before any real mutation). Built from the
 * client-answerable subset of the 26-field onboarding contract already
 * approved in `DATA_MODEL.md` ("Onboarding completo") — internal/process
 * fields (project codes, internal deadlines, who ran the meeting,
 * transcript ingestion, manager confirmation) are never asked of the
 * client here; they stay in `onboarding_records` inside the AV, filled by
 * the gestor.
 *
 * Content lives only here — nowhere else hardcodes a question, option, or
 * section name, so a future approved adjustment only ever touches this
 * one file (same convention as `driveStructure.ts`). Bumping
 * `ONBOARDING_TEMPLATE_VERSION` is the only way to change the approved
 * structure; the digest below then changes too, and existing active Forms
 * are detected as `template-version mismatch` drift, never silently
 * rewritten.
 */

export type FormItemType = "short_answer" | "paragraph" | "multiple_choice";

export interface FormQuestionTemplate {
  /** Stable internal identity — never the visible title. Used to map to Google's returned item/question IDs. */
  key: string;
  sectionKey: string;
  title: string;
  helpText?: string;
  type: FormItemType;
  required: boolean;
  options?: readonly string[];
}

export interface FormSectionTemplate {
  key: string;
  title: string;
  description?: string;
}

export const ONBOARDING_TEMPLATE_KEY = "client_onboarding";
export const ONBOARDING_TEMPLATE_VERSION = 1;

export const ONBOARDING_FORM_SECTIONS: readonly FormSectionTemplate[] = [
  { key: "company", title: "Sobre a empresa" },
  { key: "decision_maker", title: "Decisor e contato" },
  { key: "goals_and_offers", title: "Objetivos e ofertas" },
  { key: "budget_and_campaign", title: "Orçamento e campanha" },
  { key: "access", title: "Acessos" },
];

export const ONBOARDING_FORM_QUESTIONS: readonly FormQuestionTemplate[] = [
  // Sobre a empresa — DATA_MODEL.md campos 2, 5, 6, 7, 16, 25
  {
    key: "company_name",
    sectionKey: "company",
    title: "Nome da empresa",
    type: "short_answer",
    required: true,
  },
  {
    key: "company_segment",
    sectionKey: "company",
    title: "Segmento do negócio",
    type: "short_answer",
    required: true,
  },
  {
    key: "business_model",
    sectionKey: "company",
    title: "Modelo do negócio",
    type: "multiple_choice",
    required: true,
    options: ["Barbearia", "Salão com agendamento", "Salão express", "Outro"],
  },
  {
    key: "service_area",
    sectionKey: "company",
    title: "Cidade, endereço ou área de atendimento",
    type: "paragraph",
    required: true,
  },
  {
    key: "business_differentiators",
    sectionKey: "company",
    title: "Diferenciais do negócio",
    helpText: "O que faz seu negócio se destacar da concorrência?",
    type: "paragraph",
    required: true,
  },
  {
    key: "owner_and_company_anniversary",
    sectionKey: "company",
    title: "Aniversário do sócio e da empresa",
    helpText: 'Se não quiser informar, responda "não informado".',
    type: "short_answer",
    required: true,
  },

  // Decisor e contato — DATA_MODEL.md campos 3, 4, 12, 13
  {
    key: "decision_maker_name",
    sectionKey: "decision_maker",
    title: "Nome do decisor",
    type: "short_answer",
    required: true,
  },
  {
    key: "decision_maker_contact",
    sectionKey: "decision_maker",
    title: "Contato do decisor (telefone e/ou e-mail)",
    type: "short_answer",
    required: true,
  },
  {
    key: "instagram_handle",
    sectionKey: "decision_maker",
    title: "Instagram",
    helpText: 'Se não houver, responda "não se aplica".',
    type: "short_answer",
    required: true,
  },
  {
    key: "whatsapp_target",
    sectionKey: "decision_maker",
    title: "WhatsApp de destino para o projeto",
    helpText: 'Se não houver, responda "não se aplica".',
    type: "short_answer",
    required: true,
  },

  // Objetivos e ofertas — DATA_MODEL.md campos 8, 9, 10, 11
  {
    key: "main_goal",
    sectionKey: "goals_and_offers",
    title: "Objetivo principal do projeto",
    type: "paragraph",
    required: true,
  },
  {
    key: "priority_offers",
    sectionKey: "goals_and_offers",
    title: "Serviços ou ofertas prioritárias",
    type: "paragraph",
    required: true,
  },
  {
    key: "price_range",
    sectionKey: "goals_and_offers",
    title: "Faixa de preços ou ticket relevante",
    type: "short_answer",
    required: true,
  },
  {
    key: "target_audience",
    sectionKey: "goals_and_offers",
    title: "Público-alvo",
    type: "paragraph",
    required: true,
  },

  // Orçamento e campanha — DATA_MODEL.md campos 14, 15, 17, 19
  {
    key: "media_budget",
    sectionKey: "budget_and_campaign",
    title: "Orçamento mensal ou diário disponível para mídia",
    type: "short_answer",
    required: true,
  },
  {
    key: "initial_campaign_strategy",
    sectionKey: "budget_and_campaign",
    title: "Estratégia inicial de campanha",
    helpText: 'Se ainda não tiver definido, responda "aguardando validação".',
    type: "paragraph",
    required: true,
  },
  {
    key: "campaign_and_sales_history",
    sectionKey: "budget_and_campaign",
    title: "Histórico conhecido de campanhas e vendas",
    helpText: 'Se não houver histórico, responda "não se aplica".',
    type: "paragraph",
    required: false,
  },
  {
    key: "desired_campaign_start_date",
    sectionKey: "budget_and_campaign",
    title: "Data pretendida para início da campanha",
    type: "short_answer",
    required: true,
  },

  // Acessos — DATA_MODEL.md campo 24
  {
    key: "access_status",
    sectionKey: "access",
    title:
      "Situação dos acessos necessários (Instagram, Facebook Business Manager, WhatsApp Business etc.)",
    type: "paragraph",
    required: true,
  },
] as const;

/** Total question count — always 19 with the current approved template. */
export const ONBOARDING_TOTAL_QUESTIONS = ONBOARDING_FORM_QUESTIONS.length;
export const ONBOARDING_TOTAL_SECTIONS = ONBOARDING_FORM_SECTIONS.length;

/**
 * The mandatory data-minimization / privacy notice (session requirement):
 * operational use, no secrets, minimize sensitive data, non-response
 * validation state. Lives only here — the same text drives both the real
 * Form description and the AV preview shown to Caio before approval.
 */
export const ONBOARDING_FORM_INTRO_NOTICE =
  "Este formulário reúne as informações operacionais necessárias para o " +
  "onboarding do seu projeto com a QCM Digital. As respostas são usadas " +
  "internamente pela nossa equipe para planejar e executar as campanhas. " +
  "Por segurança, não inclua senhas, tokens, dados bancários ou outras " +
  "credenciais neste formulário — se for necessário compartilhar acessos, " +
  "nossa equipe indicará o canal seguro apropriado. Evite incluir " +
  "informações sensíveis que não sejam necessárias para a prestação do " +
  "serviço. Este formulário está sendo criado inicialmente em estado de " +
  "validação, sem coleta de respostas habilitada.";

const MAX_SAFE_FORM_NAME_LENGTH = 200;
const CONTROL_CHARACTER_PATTERN = new RegExp("[\\u0000-\\u001F\\u007F]", "g");

/** Same normalization discipline as `driveStructure.ts`'s folder names: never empty, bounded length, control characters stripped, accents preserved, never a UUID/marker/secret. */
export function normalizeFormDisplayName(raw: string): string {
  const stripped = raw
    .replace(CONTROL_CHARACTER_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();

  const safe = stripped.length > 0 ? stripped : "Sem nome";
  return safe.length > MAX_SAFE_FORM_NAME_LENGTH
    ? safe.slice(0, MAX_SAFE_FORM_NAME_LENGTH).trim()
    : safe;
}

/** "Onboarding QCM — 00001 — Empresa Exemplo" — the visible Form title, approved naming rule. */
export function buildOnboardingFormTitle(
  projectCode: string,
  companyName: string,
): string {
  return normalizeFormDisplayName(
    `Onboarding QCM — ${projectCode} — ${companyName}`,
  );
}

/** "00001 — Empresa Exemplo — Onboarding" — the final Drive file name, approved naming rule. */
export function buildOnboardingDriveFileName(
  projectCode: string,
  companyName: string,
): string {
  return normalizeFormDisplayName(
    `${projectCode} — ${companyName} — Onboarding`,
  );
}

/**
 * "AV QCM — provisório — [marker]" — the unique temporary document title
 * used for `forms.create`, before the file is renamed to the approved
 * final name. Never includes a customer secret or internal UUID beyond
 * the already-opaque, non-secret marker itself.
 */
export function buildTemporaryFormDocumentName(marker: string): string {
  return normalizeFormDisplayName(`AV QCM — provisório — ${marker}`);
}

/** Deterministic sha256 digest of the approved template content (sections + questions, in order) — never a secret, safe to store and compare. */
export function computeOnboardingTemplateDigest(): string {
  const canonical = JSON.stringify({
    templateKey: ONBOARDING_TEMPLATE_KEY,
    templateVersion: ONBOARDING_TEMPLATE_VERSION,
    introNotice: ONBOARDING_FORM_INTRO_NOTICE,
    sections: ONBOARDING_FORM_SECTIONS.map((section) => ({
      key: section.key,
      title: section.title,
    })),
    questions: ONBOARDING_FORM_QUESTIONS.map((question) => ({
      key: question.key,
      sectionKey: question.sectionKey,
      title: question.title,
      type: question.type,
      required: question.required,
      options: question.options ?? [],
    })),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

/** Per-question structural digest — used to detect a single question's type/required/options drifting independently of the rest of the template. */
export function computeQuestionStructuralDigest(
  question: FormQuestionTemplate,
): string {
  const canonical = JSON.stringify({
    key: question.key,
    sectionKey: question.sectionKey,
    title: question.title,
    type: question.type,
    required: question.required,
    options: question.options ?? [],
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export function questionExpectedIndex(key: string): number {
  const index = ONBOARDING_FORM_QUESTIONS.findIndex((q) => q.key === key);
  if (index === -1) {
    throw new Error(`Pergunta do template não encontrada: ${key}`);
  }
  return index;
}
