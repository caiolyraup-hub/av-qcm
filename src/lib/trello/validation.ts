/**
 * Pure form validation for the Trello configuration screen — no
 * Supabase, no network, testable in isolation. Same shape as
 * `src/lib/projects/validation.ts`.
 */

import { PROJECT_CODE_PATTERN } from "@/lib/projects/validation";

export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

const MAX_BOARD_NAME_LENGTH = 100;
const MIN_BOARD_NAME_LENGTH = 3;

function normalize(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

export interface BoardProvisioningFormInput {
  projectCode: FormDataEntryValue | null;
  workspaceId: FormDataEntryValue | null;
  boardName: FormDataEntryValue | null;
  confirm: FormDataEntryValue | null;
}

export interface ValidatedBoardProvisioning {
  projectCode: string | null;
  workspaceId: string;
  boardName: string;
}

/**
 * Rejects a board name containing '@' or a long digit run as a
 * conservative guard against accidentally pasting an email or a
 * phone/document number into a field that becomes public text on a real
 * Trello board — not a claim of detecting every possible sensitive
 * value.
 */
function looksLikeContactInfo(value: string): boolean {
  return value.includes("@") || /\d{6,}/.test(value);
}

export function validateBoardProvisioningInput(
  input: BoardProvisioningFormInput,
): ValidationResult<ValidatedBoardProvisioning> {
  const projectCode = normalize(input.projectCode);
  const workspaceId = normalize(input.workspaceId);
  const boardName = normalize(input.boardName);

  if (projectCode && !PROJECT_CODE_PATTERN.test(projectCode)) {
    return { ok: false, error: "Código de projeto inválido." };
  }
  if (!workspaceId) {
    return { ok: false, error: "Selecione um workspace do Trello." };
  }
  if (boardName.length < MIN_BOARD_NAME_LENGTH) {
    return { ok: false, error: "O nome do quadro é muito curto." };
  }
  if (boardName.length > MAX_BOARD_NAME_LENGTH) {
    return { ok: false, error: "O nome do quadro é muito longo." };
  }
  if (looksLikeContactInfo(boardName)) {
    return {
      ok: false,
      error:
        "O nome do quadro não pode conter e-mail ou número longo (possível dado sensível).",
    };
  }
  if (input.confirm !== "true") {
    return {
      ok: false,
      error: "Confirme explicitamente a criação do quadro antes de continuar.",
    };
  }

  return {
    ok: true,
    data: { projectCode: projectCode || null, workspaceId, boardName },
  };
}

export interface TaskSyncFormInput {
  taskId: FormDataEntryValue | null;
  confirm: FormDataEntryValue | null;
}

export interface ValidatedTaskSync {
  taskId: string;
}

export function validateTaskSyncInput(
  input: TaskSyncFormInput,
): ValidationResult<ValidatedTaskSync> {
  const taskId = normalize(input.taskId);

  if (!taskId) {
    return { ok: false, error: "Selecione uma tarefa." };
  }
  if (input.confirm !== "true") {
    return {
      ok: false,
      error: "Confirme explicitamente a sincronização antes de continuar.",
    };
  }

  return { ok: true, data: { taskId } };
}

/**
 * Same {taskId, confirm} shape used by every reconciliation action
 * (aplicar correção, reparar mapeamento, recriar card, verificar agora)
 * — only the confirmation copy differs per action, so the caller passes
 * it in rather than this module guessing which action is asking.
 */
export function validateTaskIdWithConfirm(
  input: TaskSyncFormInput,
  confirmErrorMessage: string,
): ValidationResult<ValidatedTaskSync> {
  const taskId = normalize(input.taskId);

  if (!taskId) {
    return { ok: false, error: "Tarefa não informada." };
  }
  if (input.confirm !== "true") {
    return { ok: false, error: confirmErrorMessage };
  }

  return { ok: true, data: { taskId } };
}
