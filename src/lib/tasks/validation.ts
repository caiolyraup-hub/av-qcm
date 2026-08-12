import { isValidProjectCode } from "@/lib/projects/validation";

/**
 * Pure form validation for the task workflow — no Supabase, no network,
 * testable in isolation (AGENTS.md seção 8). Whitelists exactly the
 * fields the task forms are allowed to submit.
 */

export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_REASON_LENGTH = 500;

export const TASK_STATUSES = [
  "pendente",
  "em_andamento",
  "concluida",
  "cancelada",
] as const;

export type TaskStatusValue = (typeof TASK_STATUSES)[number];

export function isValidTaskStatus(value: string): value is TaskStatusValue {
  return (TASK_STATUSES as readonly string[]).includes(value);
}

/**
 * The exact transition graph approved for this session (Caio, Dia 6
 * Sessão 1) — mirrors public.update_task_status exactly, so an invalid
 * transition is rejected with a clear PT-BR message before ever reaching
 * the RPC, not just relying on the database error.
 */
const ALLOWED_TRANSITIONS: ReadonlySet<string> = new Set([
  "pendente>em_andamento",
  "em_andamento>concluida",
  "pendente>cancelada",
  "em_andamento>cancelada",
  "concluida>em_andamento",
]);

export function isAllowedTaskTransition(
  from: TaskStatusValue,
  to: TaskStatusValue,
): boolean {
  return ALLOWED_TRANSITIONS.has(`${from}>${to}`);
}

function normalize(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

export interface TaskCreationFormInput {
  title: FormDataEntryValue | null;
  description: FormDataEntryValue | null;
  projectCode: FormDataEntryValue | null;
  responsibleUserId: FormDataEntryValue | null;
  dueDate: FormDataEntryValue | null;
  dueTime: FormDataEntryValue | null;
}

export interface ValidatedTaskCreation {
  title: string;
  description: string | null;
  projectCode: string | null;
  responsibleUserId: string | null;
  dueDate: string | null;
  dueTime: string | null;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}(:\d{2})?$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function validateTaskCreationInput(
  input: TaskCreationFormInput,
): ValidationResult<ValidatedTaskCreation> {
  const title = normalize(input.title);
  const description = normalize(input.description);
  const projectCode = normalize(input.projectCode);
  const responsibleUserId = normalize(input.responsibleUserId);
  const dueDate = normalize(input.dueDate);
  const dueTime = normalize(input.dueTime);

  if (!title) {
    return { ok: false, error: "Informe o título da tarefa." };
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: "O título da tarefa é muito longo." };
  }
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return { ok: false, error: "A descrição é muito longa." };
  }
  if (projectCode && !isValidProjectCode(projectCode)) {
    return { ok: false, error: "Código de projeto inválido." };
  }
  if (responsibleUserId && !isValidUuid(responsibleUserId)) {
    return { ok: false, error: "Responsável inválido." };
  }
  if (dueDate && !DATE_PATTERN.test(dueDate)) {
    return { ok: false, error: "Data de prazo inválida." };
  }
  if (dueTime && !TIME_PATTERN.test(dueTime)) {
    return { ok: false, error: "Hora de prazo inválida." };
  }
  if (dueTime && !dueDate) {
    return {
      ok: false,
      error: "Informe a data do prazo antes de definir um horário.",
    };
  }

  return {
    ok: true,
    data: {
      title,
      description: description || null,
      projectCode: projectCode || null,
      responsibleUserId: responsibleUserId || null,
      dueDate: dueDate || null,
      dueTime: dueTime || null,
    },
  };
}

export interface TaskStatusFormInput {
  taskId: FormDataEntryValue | null;
  newStatus: FormDataEntryValue | null;
  reason: FormDataEntryValue | null;
}

export interface ValidatedTaskStatusChange {
  taskId: string;
  newStatus: TaskStatusValue;
  reason: string | null;
}

export function validateTaskStatusInput(
  input: TaskStatusFormInput,
): ValidationResult<ValidatedTaskStatusChange> {
  const taskId = normalize(input.taskId);
  const newStatus = normalize(input.newStatus);
  const reason = normalize(input.reason);

  if (!isValidUuid(taskId)) {
    return { ok: false, error: "Tarefa inválida." };
  }
  if (!isValidTaskStatus(newStatus)) {
    return { ok: false, error: "Estado de tarefa inválido." };
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return { ok: false, error: "O motivo informado é muito longo." };
  }

  return {
    ok: true,
    data: { taskId, newStatus, reason: reason || null },
  };
}

export interface TaskAssignmentFormInput {
  taskId: FormDataEntryValue | null;
  responsibleUserId: FormDataEntryValue | null;
}

export interface ValidatedTaskAssignment {
  taskId: string;
  responsibleUserId: string | null;
}

export function validateTaskAssignmentInput(
  input: TaskAssignmentFormInput,
): ValidationResult<ValidatedTaskAssignment> {
  const taskId = normalize(input.taskId);
  const responsibleUserId = normalize(input.responsibleUserId);

  if (!isValidUuid(taskId)) {
    return { ok: false, error: "Tarefa inválida." };
  }
  if (responsibleUserId && !isValidUuid(responsibleUserId)) {
    return { ok: false, error: "Responsável inválido." };
  }

  return {
    ok: true,
    data: { taskId, responsibleUserId: responsibleUserId || null },
  };
}

export interface TaskDueDateFormInput {
  taskId: FormDataEntryValue | null;
  dueDate: FormDataEntryValue | null;
  dueTime: FormDataEntryValue | null;
}

export interface ValidatedTaskDueDate {
  taskId: string;
  dueDate: string | null;
  dueTime: string | null;
}

export function validateTaskDueDateInput(
  input: TaskDueDateFormInput,
): ValidationResult<ValidatedTaskDueDate> {
  const taskId = normalize(input.taskId);
  const dueDate = normalize(input.dueDate);
  const dueTime = normalize(input.dueTime);

  if (!isValidUuid(taskId)) {
    return { ok: false, error: "Tarefa inválida." };
  }
  if (dueDate && !DATE_PATTERN.test(dueDate)) {
    return { ok: false, error: "Data de prazo inválida." };
  }
  if (dueTime && !TIME_PATTERN.test(dueTime)) {
    return { ok: false, error: "Hora de prazo inválida." };
  }
  if (dueTime && !dueDate) {
    return {
      ok: false,
      error: "Informe a data do prazo antes de definir um horário.",
    };
  }

  return {
    ok: true,
    data: { taskId, dueDate: dueDate || null, dueTime: dueTime || null },
  };
}

export interface TaskArchiveFormInput {
  taskId: FormDataEntryValue | null;
}

export function validateTaskArchiveInput(
  input: TaskArchiveFormInput,
): ValidationResult<{ taskId: string }> {
  const taskId = normalize(input.taskId);

  if (!isValidUuid(taskId)) {
    return { ok: false, error: "Tarefa inválida." };
  }

  return { ok: true, data: { taskId } };
}
