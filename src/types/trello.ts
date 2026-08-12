import type { TaskStatus } from "./tasks";

/**
 * The four approved lists, in the exact order Caio approved in Day 6,
 * Session 1 — never silently extended (session prompt: "Do not silently
 * add lists such as backlog, review, waiting for client or approval.").
 */
export const TASK_STATUS_LIST_NAMES: Record<TaskStatus, string> = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const TASK_STATUS_ORDER: TaskStatus[] = [
  "pendente",
  "em_andamento",
  "concluida",
  "cancelada",
];

export type BoardProvisioningOutcome =
  | { status: "connected"; boardUrl: string }
  | { status: "ambiguous"; detail: string }
  | { status: "error"; category: string };

export type CardSyncOutcome =
  | { status: "synced"; cardUrl: string }
  | { status: "ambiguous"; detail: string }
  | { status: "error"; category: string }
  | { status: "board_not_configured" };

export interface TrelloBoardLinkSummary {
  id: string;
  projectId: string | null;
  projectCode: string | null;
  companyName: string | null;
  externalWorkspaceId: string | null;
  externalBoardId: string | null;
  externalBoardUrl: string | null;
  syncState: "not_configured" | "pending" | "connected" | "error" | "ambiguous";
  lastErrorCategory: string | null;
  lastVerifiedAt: string | null;
}

export interface TrelloOutboxSummary {
  id: string;
  taskId: string;
  taskTitle: string;
  operation: "create_card" | "update_card" | "complete_card" | "archive_card";
  status: "pending" | "processing" | "succeeded" | "failed";
  attemptCount: number;
  lastErrorCategory: string | null;
}
