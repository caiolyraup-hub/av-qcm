/**
 * Pure form validation for the project workflow — no Supabase, no
 * network, testable in isolation (AGENTS.md seção 8). Whitelists exactly
 * the fields the creation/transfer forms are allowed to submit; nothing
 * here ever forwards an arbitrary form payload into a database call.
 */

export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

const MAX_NAME_LENGTH = 200;
const MAX_CONTACT_LENGTH = 200;
const MAX_REASON_LENGTH = 500;

export const PROJECT_CODE_PATTERN = /^[0-9]{5}$/;
export const MANAGER_CODE_PATTERN = /^[0-9]{3}$/;

export function isValidProjectCode(value: string): boolean {
  return PROJECT_CODE_PATTERN.test(value);
}

export function isValidManagerCode(value: string): boolean {
  return MANAGER_CODE_PATTERN.test(value);
}

function normalize(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

export interface ProjectCreationFormInput {
  companyName: FormDataEntryValue | null;
  companySegment: FormDataEntryValue | null;
  decisionMakerName: FormDataEntryValue | null;
  decisionMakerContact: FormDataEntryValue | null;
}

export interface ValidatedProjectCreation {
  companyName: string;
  companySegment: string | null;
  decisionMakerName: string;
  decisionMakerContact: string | null;
}

/**
 * Only requires non-blank company/decision-maker names — the schema does
 * not document a contact-info format (free text, `decision_makers.
 * contact_info`), so this deliberately does not invent an email/phone
 * pattern that isn't already documented (session prompt Scope 3: "reject
 * malformed contact fields only according to already documented rules").
 */
export function validateProjectCreationInput(
  input: ProjectCreationFormInput,
): ValidationResult<ValidatedProjectCreation> {
  const companyName = normalize(input.companyName);
  const companySegment = normalize(input.companySegment);
  const decisionMakerName = normalize(input.decisionMakerName);
  const decisionMakerContact = normalize(input.decisionMakerContact);

  if (!companyName) {
    return { ok: false, error: "Informe o nome da empresa." };
  }
  if (companyName.length > MAX_NAME_LENGTH) {
    return { ok: false, error: "O nome da empresa é muito longo." };
  }
  if (!decisionMakerName) {
    return { ok: false, error: "Informe o nome do decisor." };
  }
  if (decisionMakerName.length > MAX_NAME_LENGTH) {
    return { ok: false, error: "O nome do decisor é muito longo." };
  }
  if (companySegment.length > MAX_NAME_LENGTH) {
    return { ok: false, error: "O segmento informado é muito longo." };
  }
  if (decisionMakerContact.length > MAX_CONTACT_LENGTH) {
    return { ok: false, error: "O contato informado é muito longo." };
  }

  return {
    ok: true,
    data: {
      companyName,
      companySegment: companySegment || null,
      decisionMakerName,
      decisionMakerContact: decisionMakerContact || null,
    },
  };
}

export interface ProjectTransferFormInput {
  projectCode: FormDataEntryValue | null;
  managerCode: FormDataEntryValue | null;
  reason: FormDataEntryValue | null;
  confirm: FormDataEntryValue | null;
}

export interface ValidatedProjectTransfer {
  projectCode: string;
  managerCode: string;
  reason: string | null;
}

export function validateProjectTransferInput(
  input: ProjectTransferFormInput,
): ValidationResult<ValidatedProjectTransfer> {
  const projectCode = normalize(input.projectCode);
  const managerCode = normalize(input.managerCode);
  const reason = normalize(input.reason);

  if (!isValidProjectCode(projectCode)) {
    return { ok: false, error: "Código de projeto inválido." };
  }
  if (!isValidManagerCode(managerCode)) {
    return { ok: false, error: "Selecione um gestor válido." };
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return { ok: false, error: "O motivo informado é muito longo." };
  }
  if (input.confirm !== "true") {
    return {
      ok: false,
      error: "Confirme explicitamente a atribuição antes de continuar.",
    };
  }

  return {
    ok: true,
    data: { projectCode, managerCode, reason: reason || null },
  };
}
