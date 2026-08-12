import { createClient } from "@/lib/supabase/server";
import type {
  TrelloBoardLinkSummary,
  TrelloHealthSummary,
  TrelloOutboxSummary,
} from "@/types/trello";

/**
 * Read-only Trello provisioning queries. Same convention as
 * `src/server/tasks/queries.ts`: authenticated server client only, every
 * result is exactly what RLS already scopes for the caller.
 */

interface BoardLinkRow {
  id: string;
  project_id: string | null;
  external_workspace_id: string | null;
  external_board_id: string | null;
  external_board_url: string | null;
  status_list_map: Record<string, string>;
  sync_state: string;
  last_error_category: string | null;
  last_verified_at: string | null;
  projects: { project_code: string; companies: { name: string } | null } | null;
}

const BOARD_LINK_SELECT =
  "id, project_id, external_workspace_id, external_board_id, external_board_url, status_list_map, sync_state, last_error_category, last_verified_at, projects(project_code, companies(name))";

function mapBoardLinkRow(row: BoardLinkRow): TrelloBoardLinkSummary {
  return {
    id: row.id,
    projectId: row.project_id,
    projectCode: row.projects?.project_code ?? null,
    companyName: row.projects?.companies?.name ?? null,
    externalWorkspaceId: row.external_workspace_id,
    externalBoardId: row.external_board_id,
    externalBoardUrl: row.external_board_url,
    syncState: row.sync_state as TrelloBoardLinkSummary["syncState"],
    lastErrorCategory: row.last_error_category,
    lastVerifiedAt: row.last_verified_at,
  };
}

/** Every board mapping visible to the current user (RLS-scoped) — org-wide first, then per project. */
export async function listTrelloBoardLinks(): Promise<
  TrelloBoardLinkSummary[]
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("trello_board_links")
    .select(BOARD_LINK_SELECT)
    .order("project_id", { ascending: true, nullsFirst: true })
    .returns<BoardLinkRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map(mapBoardLinkRow);
}

/** The mapping row for one context (a specific project, or the org-wide board when `projectId` is null). */
export async function getTrelloBoardLinkForContext(
  projectId: string | null,
): Promise<TrelloBoardLinkSummary | null> {
  const supabase = await createClient();

  let query = supabase.from("trello_board_links").select(BOARD_LINK_SELECT);
  query = projectId
    ? query.eq("project_id", projectId)
    : query.is("project_id", null);

  const { data, error } = await query.maybeSingle<BoardLinkRow>();

  if (error || !data) {
    return null;
  }

  return mapBoardLinkRow(data);
}

interface TaskLinkRow {
  id: string;
  task_id: string;
  board_link_id: string;
  external_card_id: string | null;
  external_card_url: string | null;
  sync_state: string;
  sync_marker: string;
  last_error_category: string | null;
  last_verified_at: string | null;
  last_synced_at: string | null;
  last_reconciled_at: string | null;
  last_reconciliation_status: string | null;
  tasks: { title: string; status: string } | null;
}

export interface TaskTrelloLinkDetail {
  id: string;
  taskId: string;
  boardLinkId: string;
  externalCardId: string | null;
  externalCardUrl: string | null;
  syncState: string;
  syncMarker: string;
  lastErrorCategory: string | null;
  lastVerifiedAt: string | null;
  lastSyncedAt: string | null;
  lastReconciledAt: string | null;
  lastReconciliationStatus: string | null;
  taskTitle: string | null;
  taskStatus: string | null;
}

const TASK_LINK_SELECT =
  "id, task_id, board_link_id, external_card_id, external_card_url, sync_state, sync_marker, last_error_category, last_verified_at, last_synced_at, last_reconciled_at, last_reconciliation_status, tasks(title, status)";

function mapTaskLinkRow(row: TaskLinkRow): TaskTrelloLinkDetail {
  return {
    id: row.id,
    taskId: row.task_id,
    boardLinkId: row.board_link_id,
    externalCardId: row.external_card_id,
    externalCardUrl: row.external_card_url,
    syncState: row.sync_state,
    syncMarker: row.sync_marker,
    lastErrorCategory: row.last_error_category,
    lastVerifiedAt: row.last_verified_at,
    lastSyncedAt: row.last_synced_at,
    lastReconciledAt: row.last_reconciled_at,
    lastReconciliationStatus: row.last_reconciliation_status,
    taskTitle: row.tasks?.title ?? null,
    taskStatus: row.tasks?.status ?? null,
  };
}

/** The card mapping for one task, if a reservation/projection has ever been attempted. */
export async function getTaskTrelloLink(
  taskId: string,
): Promise<TaskTrelloLinkDetail | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("task_trello_links")
    .select(TASK_LINK_SELECT)
    .eq("task_id", taskId)
    .maybeSingle<TaskLinkRow>();

  if (error || !data) {
    return null;
  }

  return mapTaskLinkRow(data);
}

/** Every card mapping visible to the current user (RLS-scoped) — the base data set for the health panel. */
export async function listTaskTrelloLinks(): Promise<TaskTrelloLinkDetail[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("task_trello_links")
    .select(TASK_LINK_SELECT)
    .returns<TaskLinkRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map(mapTaskLinkRow);
}

interface OutboxRow {
  id: string;
  task_id: string;
  operation: string;
  status: string;
  attempt_count: number;
  last_error_category: string | null;
  next_eligible_retry_at: string | null;
  tasks: { title: string } | null;
}

/** Outbox rows pending or failed manual sync, for the "sincronização pendente" panel — never the succeeded backlog. */
export async function listActionableTrelloOutbox(): Promise<
  TrelloOutboxSummary[]
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("task_trello_outbox")
    .select(
      "id, task_id, operation, status, attempt_count, last_error_category, next_eligible_retry_at, tasks(title)",
    )
    .in("status", ["pending", "processing", "failed"])
    .order("created_at", { ascending: true })
    .returns<OutboxRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    taskTitle: row.tasks?.title ?? "(tarefa não encontrada)",
    operation: row.operation as TrelloOutboxSummary["operation"],
    status: row.status as TrelloOutboxSummary["status"],
    attemptCount: row.attempt_count,
    lastErrorCategory: row.last_error_category,
    nextEligibleRetryAt: row.next_eligible_retry_at,
  }));
}

/** The full status_list_map for a board link — used by the reconciliation engine to resolve target lists. */
export async function getBoardStatusListMap(
  boardLinkId: string,
): Promise<Record<string, string>> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("trello_board_links")
    .select("status_list_map")
    .eq("id", boardLinkId)
    .maybeSingle();

  return (data?.status_list_map ?? {}) as Record<string, string>;
}

interface TaskPreviewRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  due_date: string | null;
  due_time: string | null;
  project_id: string | null;
  archived_at: string | null;
  projects: { project_code: string } | null;
}

export interface TaskProjectionPreview {
  id: string;
  title: string;
  description: string | null;
  status: string;
  dueDate: string | null;
  dueTime: string | null;
  projectId: string | null;
  projectCode: string | null;
  archivedAt: string | null;
}

interface CandidateTaskRow {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
  due_time: string | null;
  project_id: string | null;
  projects: { project_code: string } | null;
}

export interface TrelloCandidateTask {
  id: string;
  title: string;
  status: string;
  dueDate: string | null;
  dueTime: string | null;
  projectId: string | null;
  projectCode: string | null;
}

/**
 * Active tasks that have never had a card reservation attempted — the
 * pool offered to Caio for the "escolher UMA tarefa real" first-card
 * gate. Deliberately excludes archived tasks and anything already
 * mapped, so the same task can't accidentally be picked twice through
 * this screen.
 */
export async function listTasksWithoutTrelloLink(): Promise<
  TrelloCandidateTask[]
> {
  const supabase = await createClient();

  const { data: linked } = await supabase
    .from("task_trello_links")
    .select("task_id");
  const linkedIds = (linked ?? []).map((row) => row.task_id);

  let query = supabase
    .from("tasks")
    .select(
      "id, title, status, due_date, due_time, project_id, projects(project_code)",
    )
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(50);

  if (linkedIds.length > 0) {
    query = query.not("id", "in", `(${linkedIds.join(",")})`);
  }

  const { data, error } = await query.returns<CandidateTaskRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    dueDate: row.due_date,
    dueTime: row.due_time,
    projectId: row.project_id,
    projectCode: row.projects?.project_code ?? null,
  }));
}

/**
 * Fields needed to preview or project a task to Trello — deliberately
 * excludes every internal identifier the session prompt says must never
 * leave AV without explicit approval (assignee UUID, org UUID). Includes
 * `description` because the card field contract conditionally sends it
 * (only when `TRELLO_SYNC_TASK_DESCRIPTION=true`) — the caller decides
 * whether to use it, this query just makes it available. Includes
 * archived tasks by default so the outbox consumer/reconciliation can
 * still see a task it needs to archive on Trello — callers that only
 * want active tasks (e.g. the "escolher tarefa" picker) should filter on
 * `archivedAt === null`.
 */
export async function getTaskProjectionPreview(
  taskId: string,
): Promise<TaskProjectionPreview | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, title, description, status, due_date, due_time, project_id, archived_at, projects(project_code)",
    )
    .eq("id", taskId)
    .maybeSingle<TaskPreviewRow>();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    title: data.title,
    description: data.description,
    status: data.status,
    dueDate: data.due_date,
    dueTime: data.due_time,
    projectId: data.project_id,
    projectCode: data.projects?.project_code ?? null,
    archivedAt: data.archived_at,
  };
}

/**
 * Aggregate counts for the integration-health panel — one round trip of
 * small `count`-only queries (RLS already scopes every one to the
 * caller's organization), never a full row fetch just to count.
 * "Pendente" and "aguardando retry" are disjoint: a pending row waiting
 * on `next_eligible_retry_at` counts as waiting, not as eligible-now.
 */
export async function getTrelloHealthSummary(): Promise<TrelloHealthSummary> {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [
    linkedCards,
    pendingEligible,
    retryWaiting,
    blockedLinks,
    blockedReconciliation,
    failedOutbox,
    lastReconciled,
    lastSynced,
  ] = await Promise.all([
    supabase
      .from("task_trello_links")
      .select("id", { count: "exact", head: true })
      .not("external_card_id", "is", null),
    supabase
      .from("task_trello_outbox")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .or(
        `next_eligible_retry_at.is.null,next_eligible_retry_at.lte.${nowIso}`,
      ),
    supabase
      .from("task_trello_outbox")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .not("next_eligible_retry_at", "is", null)
      .gt("next_eligible_retry_at", nowIso),
    supabase
      .from("task_trello_links")
      .select("id", { count: "exact", head: true })
      .in("sync_state", ["ambiguous", "error"]),
    supabase
      .from("task_trello_links")
      .select("id", { count: "exact", head: true })
      .in("last_reconciliation_status", [
        "card_missing",
        "card_stale_mapping",
        "card_ambiguous",
        "board_missing_or_closed",
        "list_missing_or_closed",
        "auth_failure",
        "invalid_response",
      ]),
    supabase
      .from("task_trello_outbox")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed"),
    supabase
      .from("task_trello_links")
      .select("last_reconciled_at")
      .not("last_reconciled_at", "is", null)
      .order("last_reconciled_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("task_trello_links")
      .select("last_synced_at")
      .not("last_synced_at", "is", null)
      .order("last_synced_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    linkedCardCount: linkedCards.count ?? 0,
    pendingOutboxCount: pendingEligible.count ?? 0,
    retryWaitingCount: retryWaiting.count ?? 0,
    blockedOrAmbiguousCount:
      (blockedLinks.count ?? 0) +
      (blockedReconciliation.count ?? 0) +
      (failedOutbox.count ?? 0),
    lastReconciliationAt: lastReconciled.data?.last_reconciled_at ?? null,
    lastSuccessfulSyncAt: lastSynced.data?.last_synced_at ?? null,
  };
}
