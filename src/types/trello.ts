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
  nextEligibleRetryAt: string | null;
}

// ---------------------------------------------------------------------------
// Reconciliation (Dia 6, Sessão 3) — comparing the AV's current desired
// card state against the real Trello card. A small, documented taxonomy,
// reusing existing sync_state values where the meaning already matches
// (see docs/TRELLO_INTEGRATION.md seção 9 for the full contract).
// ---------------------------------------------------------------------------

/** One field the AV controls, found to differ between the AV and the real Trello card. */
export interface CardFieldDrift {
  field: "title" | "list" | "due" | "archived" | "marker_missing";
  avValue: string | null;
  trelloValue: string | null;
}

export type ReconciliationStatus =
  | "credentials_not_configured"
  | "board_missing_or_closed"
  | "list_missing_or_closed"
  | "pending_sync"
  | "card_missing"
  | "card_stale_mapping"
  | "card_ambiguous"
  | "auth_failure"
  | "retryable_failure"
  | "invalid_response"
  | "drift_detected"
  | "in_sync";

export type ReconciliationPreview =
  | { status: "credentials_not_configured" }
  | { status: "board_missing_or_closed"; detail: string }
  | { status: "list_missing_or_closed"; detail: string }
  | { status: "pending_sync" }
  | { status: "card_missing" }
  | {
      status: "card_stale_mapping";
      candidateCardId: string;
      candidateCardUrl: string;
    }
  | { status: "card_ambiguous"; count: number }
  | { status: "auth_failure" }
  | { status: "retryable_failure"; category: string }
  | { status: "invalid_response" }
  | { status: "drift_detected"; cardUrl: string; drifts: CardFieldDrift[] }
  | { status: "in_sync"; cardUrl: string };

/** Aggregate counts for the integration-health panel — one query, reused by the UI. */
export interface TrelloHealthSummary {
  linkedCardCount: number;
  pendingOutboxCount: number;
  retryWaitingCount: number;
  blockedOrAmbiguousCount: number;
  lastReconciliationAt: string | null;
  lastSuccessfulSyncAt: string | null;
}
