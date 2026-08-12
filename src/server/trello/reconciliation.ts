import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { CardFieldDrift, ReconciliationPreview } from "@/types/trello";
import { TASK_STATUS_LIST_NAMES } from "@/types/trello";
import type { TaskStatus } from "@/types/tasks";
import type { TrelloCard, TrelloCredentials } from "./adapter";
import * as trello from "./adapter";
import {
  computeDesiredCardState,
  type CardFieldContractOptions,
  type CardSyncResult,
  type DesiredCardState,
} from "./provisioning";
import {
  getBoardStatusListMap,
  getTaskProjectionPreview,
  getTaskTrelloLink,
  getTrelloBoardLinkForContext,
} from "./queries";

/**
 * Compares the AV's current desired card state against the real Trello
 * card — read-only against Trello (only `GET`/`/search` calls), never a
 * mutation. Distinguishes every status in the taxonomy documented in
 * docs/TRELLO_INTEGRATION.md seção 9. Never picks between multiple
 * matching candidates on its own — `card_ambiguous` always requires a
 * human.
 */
type DbClient = SupabaseClient<Database>;

function categoryToPreview(error: unknown): ReconciliationPreview {
  const category = trello.isTrelloApiError(error) ? error.category : "unknown";

  if (category === "unauthorized" || category === "forbidden") {
    return { status: "auth_failure" };
  }
  if (
    category === "network" ||
    category === "timeout" ||
    category === "rate_limited" ||
    category === "server_error"
  ) {
    return { status: "retryable_failure", category };
  }
  if (category === "invalid_response") {
    return { status: "invalid_response" };
  }
  return { status: "retryable_failure", category: "unknown" };
}

/**
 * Pure comparison — every field the AV controls, nothing else. Fields
 * that live only in comments/attachments/checklists/labels/members are
 * never read by the adapter in the first place (see `TrelloCard`), so
 * they structurally cannot appear here as drift.
 */
export function compareDesiredToReal(params: {
  desired: DesiredCardState;
  desiredStatusLabel: string;
  card: Pick<TrelloCard, "name" | "desc" | "url" | "closed" | "idList" | "due">;
  marker: string;
  listNameById: Record<string, string>;
}): ReconciliationPreview {
  const { desired, card, marker, listNameById, desiredStatusLabel } = params;
  const drifts: CardFieldDrift[] = [];

  if (!card.desc.includes(marker)) {
    drifts.push({
      field: "marker_missing",
      avValue: marker,
      trelloValue: null,
    });
  }

  if (card.name !== desired.title) {
    drifts.push({
      field: "title",
      avValue: desired.title,
      trelloValue: card.name,
    });
  }

  if (card.idList !== desired.targetListId) {
    drifts.push({
      field: "list",
      avValue: desiredStatusLabel,
      trelloValue: listNameById[card.idList] ?? card.idList,
    });
  }

  const desiredDueMs = desired.due ? new Date(desired.due).getTime() : null;
  const trelloDueMs = card.due ? new Date(card.due).getTime() : null;
  if (desiredDueMs !== trelloDueMs) {
    drifts.push({ field: "due", avValue: desired.due, trelloValue: card.due });
  }

  if (card.closed !== desired.closed) {
    drifts.push({
      field: "archived",
      avValue: desired.closed ? "arquivada" : "ativa",
      trelloValue: card.closed ? "arquivado" : "aberto",
    });
  }

  if (drifts.length === 0) {
    return { status: "in_sync", cardUrl: card.url };
  }

  return { status: "drift_detected", cardUrl: card.url, drifts };
}

/**
 * The read-only reconciliation preview. Never creates, updates, moves or
 * archives anything on Trello — only `GET`/`/search`. Persisting the
 * result (`last_reconciled_at`/`last_reconciliation_status`) is the
 * caller's responsibility (`record_task_reconciliation_check`), kept out
 * of this function so it stays a pure read, easy to test without a real
 * Supabase client performing writes.
 */
export async function previewReconciliation(
  supabase: DbClient,
  credentials: TrelloCredentials,
  taskId: string,
  options: CardFieldContractOptions,
): Promise<ReconciliationPreview> {
  const task = await getTaskProjectionPreview(taskId);
  if (!task) {
    return { status: "pending_sync" };
  }

  const link = await getTaskTrelloLink(taskId);
  if (!link) {
    return { status: "pending_sync" };
  }

  const boardLink = await getTrelloBoardLinkForContext(task.projectId);
  if (
    !boardLink ||
    boardLink.syncState !== "connected" ||
    !boardLink.externalBoardId
  ) {
    return {
      status: "board_missing_or_closed",
      detail: "Quadro não configurado para este contexto.",
    };
  }

  let boardCheck;
  try {
    boardCheck = await trello.getBoard(credentials, boardLink.externalBoardId);
  } catch (error) {
    if (trello.isTrelloApiError(error) && error.category === "not_found") {
      return {
        status: "board_missing_or_closed",
        detail: "O quadro vinculado não existe mais no Trello.",
      };
    }
    return categoryToPreview(error);
  }
  if (boardCheck.data.closed) {
    return {
      status: "board_missing_or_closed",
      detail: "O quadro vinculado foi arquivado no Trello.",
    };
  }

  const statusListMap = await getBoardStatusListMap(boardLink.id);
  const marker = link.syncMarker;

  const desired = computeDesiredCardState({
    task,
    statusListMap,
    marker,
    options,
  });
  if (!desired.ok) {
    return { status: "list_missing_or_closed", detail: desired.message };
  }

  let lists;
  try {
    lists = await trello.listBoardLists(credentials, boardLink.externalBoardId);
  } catch (error) {
    return categoryToPreview(error);
  }

  const targetList = lists.data.find(
    (list) => list.id === desired.state.targetListId,
  );
  const desiredStatusLabel =
    TASK_STATUS_LIST_NAMES[task.status as TaskStatus] ?? task.status;

  if (!targetList || targetList.closed) {
    return {
      status: "list_missing_or_closed",
      detail: `A lista "${desiredStatusLabel}" está fechada ou não existe mais no quadro.`,
    };
  }

  const listNameById = Object.fromEntries(
    lists.data.map((list) => [list.id, list.name]),
  );

  async function resolveByMarkerSearch(): Promise<ReconciliationPreview> {
    try {
      const search = await trello.findCardByMarker(
        credentials,
        boardLink!.externalBoardId!,
        marker,
      );
      if (search.data.outcome === "none") {
        return { status: "card_missing" };
      }
      if (search.data.outcome === "ambiguous") {
        return { status: "card_ambiguous", count: search.data.count };
      }
      return {
        status: "card_stale_mapping",
        candidateCardId: search.data.object.id,
        candidateCardUrl: search.data.object.url,
      };
    } catch (error) {
      return categoryToPreview(error);
    }
  }

  if (!link.externalCardId) {
    return resolveByMarkerSearch();
  }

  try {
    const cardResult = await trello.getCard(credentials, link.externalCardId);
    return compareDesiredToReal({
      desired: desired.state,
      desiredStatusLabel,
      card: cardResult.data,
      marker,
      listNameById,
    });
  } catch (error) {
    if (trello.isTrelloApiError(error) && error.category === "not_found") {
      return resolveByMarkerSearch();
    }
    return categoryToPreview(error);
  }
}

export type RecoveryResult =
  | { outcome: "repaired"; cardId: string; cardUrl: string }
  | { outcome: "ambiguous"; message: string }
  | { outcome: "not_found" }
  | { outcome: "error"; message: string };

/**
 * Repairs a stale mapping: the stored `external_card_id` no longer
 * resolves, but a fresh marker search (run again here, immediately
 * before repairing — never reusing a possibly-stale preview result)
 * finds exactly one real candidate. Requires the caller to have already
 * obtained Caio's explicit confirmation of this exact candidate; never
 * called automatically.
 */
export async function recoverStaleTaskMapping(
  supabase: DbClient,
  credentials: TrelloCredentials,
  taskId: string,
): Promise<RecoveryResult> {
  const task = await getTaskProjectionPreview(taskId);
  const link = await getTaskTrelloLink(taskId);
  if (!task || !link) {
    return { outcome: "not_found" };
  }

  const boardLink = await getTrelloBoardLinkForContext(task.projectId);
  if (!boardLink?.externalBoardId) {
    return {
      outcome: "error",
      message: "Quadro não configurado para este contexto.",
    };
  }

  try {
    const search = await trello.findCardByMarker(
      credentials,
      boardLink.externalBoardId,
      link.syncMarker,
    );

    if (search.data.outcome === "none") {
      return { outcome: "not_found" };
    }
    if (search.data.outcome === "ambiguous") {
      await supabase.rpc("mark_task_trello_link_status", {
        p_task_link_id: link.id,
        p_sync_state: "ambiguous",
        p_error_category: "card_marker_ambiguous",
      });
      return {
        outcome: "ambiguous",
        message: `Encontrados ${search.data.count} cards com o mesmo marcador no quadro.`,
      };
    }

    const candidate = search.data.object;
    await supabase.rpc("repair_task_trello_link_mapping", {
      p_task_link_id: link.id,
      p_new_external_card_id: candidate.id,
      p_new_external_card_url: candidate.url,
    });

    return {
      outcome: "repaired",
      cardId: candidate.id,
      cardUrl: candidate.url,
    };
  } catch (error) {
    const category = trello.isTrelloApiError(error)
      ? error.category
      : "unknown";
    return {
      outcome: "error",
      message: `Falha ao reparar o mapeamento (${category}).`,
    };
  }
}

/**
 * "Recriar card": for a task whose mapping is genuinely missing (no
 * stored id, marker search found nothing). Reuses `syncTaskToCard`
 * exactly — it already searches by marker immediately before creating,
 * which is what keeps this idempotent even if called again after a
 * partial failure. Exposed under its own name so the Server Action layer
 * can require the explicit "recriar" confirmation this session's prompt
 * asks for, distinct from an ordinary sync.
 */
export async function recreateMissingCard(
  supabase: DbClient,
  credentials: TrelloCredentials,
  taskId: string,
  options: CardFieldContractOptions,
): Promise<CardSyncResult> {
  const task = await getTaskProjectionPreview(taskId);
  const link = await getTaskTrelloLink(taskId);
  if (!task || !link) {
    return {
      outcome: "error",
      message: "Mapeamento de card não encontrado para esta tarefa.",
      category: "not_found",
    };
  }

  if (task.archivedAt !== null) {
    return {
      outcome: "no_op",
    };
  }

  const boardLink = await getTrelloBoardLinkForContext(task.projectId);
  if (!boardLink?.externalBoardId) {
    return {
      outcome: "error",
      message: "Quadro não configurado para este contexto.",
      category: "board_not_configured",
    };
  }

  const statusListMap = await getBoardStatusListMap(boardLink.id);
  const desired = computeDesiredCardState({
    task,
    statusListMap,
    marker: link.syncMarker,
    options,
  });

  if (!desired.ok) {
    return {
      outcome: "error",
      message: desired.message,
      category: "list_missing_or_closed",
    };
  }

  try {
    const search = await trello.findCardByMarker(
      credentials,
      boardLink.externalBoardId,
      link.syncMarker,
    );

    if (search.data.outcome === "ambiguous") {
      await supabase.rpc("mark_task_trello_link_status", {
        p_task_link_id: link.id,
        p_sync_state: "ambiguous",
        p_error_category: "card_marker_ambiguous",
      });
      return {
        outcome: "ambiguous",
        message: `Encontrados ${search.data.count} cards com o mesmo marcador no quadro.`,
      };
    }

    if (search.data.outcome === "found") {
      return {
        outcome: "error",
        message:
          "Um card com o marcador foi encontrado. Repare o mapeamento em vez de criar outro card.",
        category: "card_stale_mapping",
      };
    }

    const created = await trello.createCard(credentials, {
      listId: desired.state.targetListId,
      name: desired.state.title,
      desc: desired.state.avDescriptionBlock,
      due: desired.state.due,
    });

    await supabase.rpc("finalize_task_trello_link", {
      p_task_link_id: link.id,
      p_external_card_id: created.data.id,
      p_external_card_url: created.data.url,
    });

    return {
      outcome: "synced",
      cardId: created.data.id,
      cardUrl: created.data.url,
    };
  } catch (error) {
    const category = trello.isTrelloApiError(error)
      ? error.category
      : "unknown";
    await supabase.rpc("mark_task_trello_link_status", {
      p_task_link_id: link.id,
      p_sync_state: "error",
      p_error_category: category,
    });
    return {
      outcome: "error",
      message: `Falha ao recriar o card (${category}).`,
      category,
    };
  }
}
