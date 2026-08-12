/**
 * Shapes returned by `src/server/tasks/queries.ts`. `id` is the task's
 * internal UUID — kept here (never rendered as a URL segment) only to
 * round-trip through hidden form fields for the inline action forms; the
 * server re-validates authorization on every action regardless of what id
 * is submitted (session prompt: "Never trust hidden form fields as
 * authority").
 */

export type TaskStatus =
  "pendente" | "em_andamento" | "concluida" | "cancelada";

export interface TaskListItem {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  dueDate: string | null;
  dueTime: string | null;
  responsibleUserId: string | null;
  responsibleName: string | null;
  projectCode: string | null;
  companyName: string | null;
  archivedAt: string | null;
  createdAt: string;
}

export interface AssignableUser {
  id: string;
  fullName: string;
}

export interface AssignableProject {
  projectCode: string;
  companyName: string;
}
