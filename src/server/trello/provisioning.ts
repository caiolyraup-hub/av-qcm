import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { TrelloCredentials } from "./adapter";
import * as trello from "./adapter";
import { mapTrelloRpcError, describeTrelloErrorCategory } from "./errors";
import {
  getBoardStatusListMap,
  getTaskProjectionPreview,
  getTrelloBoardLinkForContext,
} from "./queries";
import { decideRetry } from "./retry";
import { TASK_STATUS_LIST_NAMES, TASK_STATUS_ORDER } from "@/types/trello";
import type { TaskStatus } from "@/types/tasks";

/**
 * Orchestration layer tying the two-phase Supabase RPCs (reserve →
 * external verify/create → finalize) to the real Trello adapter calls.
 * Every exported function here does real network I/O — never called from
 * a Server Component render, only from `actions.ts` behind an explicit
 * owner/admin-gated Server Action, after Caio has confirmed the exact
 * mutation (session prompt, "Required confirmation before first real
 * board/card").
 */

type DbClient = SupabaseClient<Database>;

export type ProvisionOutcome =
  | {
      outcome: "connected";
      boardId: string;
      boardUrl: string;
      boardLinkId: string;
    }
  | { outcome: "ambiguous"; message: string }
  | { outcome: "error"; message: string; category: string };

export type CardSyncResult =
  | { outcome: "synced"; cardId: string; cardUrl: string }
  | { outcome: "ambiguous"; message: string }
  | { outcome: "no_op" }
  | { outcome: "error"; message: string; category: string };

export interface CardSyncMode {
  /**
   * Ordinary projection/recreation may create a card after a fresh marker
   * search finds none. Reconciliation correction passes false: missing
   * cards are handled only by the separate "recriar card" action.
   */
  allowCreate: boolean;
}

function errorCategory(error: unknown): string {
  return trello.isTrelloApiError(error) ? error.category : "unknown";
}

function boardMarkerDescription(marker: string): string {
  return `Quadro gerenciado pela AV (QCM Digital). Não editar esta descrição.\n\n${marker}`;
}

/**
 * Step 1/2 + 2/2 of board provisioning. Idempotent and resumable: safe to
 * call again after a partial failure — `reserve_trello_board` never
 * mints a second row for the same context, and the Trello marker search
 * before creation means a retry adopts a board this function already
 * created rather than creating a duplicate (subject to Trello's search
 * index lag — documented in docs/TRELLO_INTEGRATION.md, not hidden).
 */
export async function provisionBoard(
  supabase: DbClient,
  credentials: TrelloCredentials,
  params: { projectId: string | null; workspaceId: string; boardName: string },
): Promise<ProvisionOutcome> {
  const { data: reserved, error: reserveError } = await supabase.rpc(
    "reserve_trello_board",
    {
      p_project_id: params.projectId ?? undefined,
      p_external_workspace_id: params.workspaceId,
    },
  );

  const reservation = reserved?.[0];
  if (reserveError || !reservation) {
    return {
      outcome: "error",
      message: mapTrelloRpcError(reserveError?.message),
      category: "database",
    };
  }

  if (reservation.sync_state === "connected") {
    const existing = await getTrelloBoardLinkForContext(params.projectId);
    if (existing?.externalBoardId && existing.externalBoardUrl) {
      return {
        outcome: "connected",
        boardId: existing.externalBoardId,
        boardUrl: existing.externalBoardUrl,
        boardLinkId: reservation.board_link_id,
      };
    }
  }

  if (reservation.sync_state === "ambiguous") {
    return {
      outcome: "ambiguous",
      message:
        "Este contexto já está marcado como ambíguo — mais de um quadro real corresponde ao marcador. Resolva manualmente no Trello antes de tentar novamente.",
    };
  }

  const boardLinkId = reservation.board_link_id;
  const marker = reservation.provisioning_marker;

  try {
    const search = await trello.findBoardByMarker(
      credentials,
      params.workspaceId,
      marker,
    );

    let board: trello.TrelloBoard;
    if (search.data.outcome === "ambiguous") {
      await supabase.rpc("mark_trello_board_link_status", {
        p_board_link_id: boardLinkId,
        p_sync_state: "ambiguous",
        p_error_category: "board_marker_ambiguous",
      });
      return {
        outcome: "ambiguous",
        message: `Encontrados ${search.data.count} quadros com o mesmo marcador no workspace — não é possível decidir qual é o correto automaticamente.`,
      };
    } else if (search.data.outcome === "found") {
      board = search.data.object;
    } else {
      const created = await trello.createBoard(credentials, {
        name: params.boardName,
        desc: boardMarkerDescription(marker),
        workspaceId: params.workspaceId,
      });
      board = created.data;
    }

    const listsResult = await trello.listBoardLists(credentials, board.id);
    const openLists = listsResult.data.filter((list) => !list.closed);

    const statusListMap: Partial<Record<TaskStatus, string>> = {};
    for (const status of TASK_STATUS_ORDER) {
      const listName = TASK_STATUS_LIST_NAMES[status];
      const matches = openLists.filter((list) => list.name === listName);

      if (matches.length > 1) {
        await supabase.rpc("mark_trello_board_link_status", {
          p_board_link_id: boardLinkId,
          p_sync_state: "ambiguous",
          p_error_category: "list_name_ambiguous",
        });
        return {
          outcome: "ambiguous",
          message: `O quadro tem mais de uma lista aberta chamada "${listName}" — não é possível decidir qual usar automaticamente.`,
        };
      }

      if (matches.length === 1) {
        statusListMap[status] = matches[0].id;
      } else {
        const createdList = await trello.createList(credentials, {
          boardId: board.id,
          name: listName,
          pos: "bottom",
        });
        statusListMap[status] = createdList.data.id;
        openLists.push(createdList.data);
      }
    }

    await supabase.rpc("finalize_trello_board_link", {
      p_board_link_id: boardLinkId,
      p_external_board_id: board.id,
      p_external_board_url: board.url,
      p_status_list_map: statusListMap,
    });

    return {
      outcome: "connected",
      boardId: board.id,
      boardUrl: board.url,
      boardLinkId,
    };
  } catch (error) {
    const category = errorCategory(error);
    await supabase.rpc("mark_trello_board_link_status", {
      p_board_link_id: boardLinkId,
      p_sync_state: "error",
      p_error_category: category,
    });
    return {
      outcome: "error",
      message: describeTrelloErrorCategory(category),
      category,
    };
  }
}

// ---------------------------------------------------------------------------
// Card field contract — see docs/TRELLO_INTEGRATION.md for the version Caio
// approved. `includeDescription` must default to false at every call site
// until Caio explicitly approves sending free-text task descriptions.
// ---------------------------------------------------------------------------

export function buildCardDescription(params: {
  marker: string;
  projectCode: string | null;
  includeDescription: boolean;
  taskDescription: string | null;
}): string {
  const lines: string[] = [];
  if (params.projectCode) {
    lines.push(`Projeto: ${params.projectCode}`);
  }
  if (params.includeDescription && params.taskDescription) {
    if (lines.length > 0) lines.push("");
    lines.push(params.taskDescription);
  }
  lines.push("");
  lines.push(params.marker);
  return lines.join("\n");
}

/**
 * Everything below this line in a card's description is AV-owned and
 * safe to fully regenerate on every sync; everything above it is
 * Trello-only collaboration content the AV must never delete (session
 * prompt, Dia 6 Sessão 3: "Preserve manually added Trello text when
 * safely possible... Do not erase arbitrary Trello notes merely to
 * restore the marker").
 */
export const AV_DESCRIPTION_DELIMITER =
  "--- AV (não editar abaixo desta linha) ---";

/**
 * Combines the real, current Trello description with the freshly
 * computed AV-owned block. If the delimiter already exists, only the
 * text *before* it is kept as the Trello-owned prefix — the AV section
 * itself is always fully replaced, never patched field-by-field. If the
 * delimiter doesn't exist yet (a card from before this session, or the
 * very first sync), the current description is treated as the Trello
 * prefix and the AV section is appended after it — except for a bare
 * marker-only line matching `marker`, which is dropped from the prefix
 * so it isn't duplicated once the same marker reappears inside the new
 * AV section (this is the one narrow, marker-scoped exception to "never
 * remove existing text": nothing else in the prefix is ever touched).
 */
export function mergeCardDescription(
  existingDesc: string,
  avBlock: string,
  marker: string,
): string {
  const delimiterIndex = existingDesc.indexOf(AV_DESCRIPTION_DELIMITER);
  let trelloPrefix =
    delimiterIndex === -1
      ? existingDesc
      : existingDesc.slice(0, delimiterIndex);

  if (delimiterIndex === -1) {
    trelloPrefix = trelloPrefix
      .split("\n")
      .filter((line) => line.trim() !== marker)
      .join("\n");
  }

  trelloPrefix = trelloPrefix.replace(/\s+$/, "");
  const avSection = `${AV_DESCRIPTION_DELIMITER}\n${avBlock}`;

  return trelloPrefix.length > 0
    ? `${trelloPrefix}\n\n${avSection}`
    : avSection;
}

export type DateOnlyDuePolicy = "end_of_day" | "fixed_hour" | "none";

const OPERATIONAL_TIMEZONE = "America/Maceio";

function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(instant);

  const offsetName =
    parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT+00:00";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(offsetName);
  if (!match) return 0;

  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3]));
}

/**
 * Converts a wall-clock date/time in `timeZone` to a UTC ISO instant.
 * `America/Maceio` has had a fixed UTC-3 offset since Brazil abolished
 * daylight saving nationally (2019) — computed via `Intl`, not
 * hardcoded, so this stays correct if that ever changes.
 */
function localWallClockToUtcIso(
  dateStr: string,
  hour: number,
  minute: number,
  timeZone: string,
): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const approxUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const offsetMinutes = timeZoneOffsetMinutes(approxUtc, timeZone);
  return new Date(approxUtc.getTime() - offsetMinutes * 60_000).toISOString();
}

/**
 * Never invents a deadline for a date-only task — `dateOnlyPolicy` must
 * be an explicit choice (session prompt: "Do not invent behavior for
 * date-only tasks. Ask Caio."). `"none"` is the only safe default until
 * Caio decides otherwise (see `getDateOnlyDuePolicy` in `config.ts`).
 */
export function computeCardDueIso(params: {
  dueDate: string | null;
  dueTime: string | null;
  dateOnlyPolicy: DateOnlyDuePolicy;
  fixedHour: number;
}): string | null {
  if (!params.dueDate) return null;

  if (params.dueTime) {
    const [hour, minute] = params.dueTime.split(":").map(Number);
    return localWallClockToUtcIso(
      params.dueDate,
      hour,
      minute,
      OPERATIONAL_TIMEZONE,
    );
  }

  if (params.dateOnlyPolicy === "end_of_day") {
    return localWallClockToUtcIso(params.dueDate, 23, 59, OPERATIONAL_TIMEZONE);
  }
  if (params.dateOnlyPolicy === "fixed_hour") {
    return localWallClockToUtcIso(
      params.dueDate,
      params.fixedHour,
      0,
      OPERATIONAL_TIMEZONE,
    );
  }
  return null;
}

export interface CardFieldContractOptions {
  includeDescription: boolean;
  dateOnlyPolicy: DateOnlyDuePolicy;
  fixedHour: number;
}

/**
 * Resolves the Trello list a task's current status maps to on its
 * connected board. Returns `null` when the board has no mapping for that
 * status yet (should not happen once `provisionBoard` has finalized —
 * treated as a recoverable error, not a crash).
 */
function resolveListForStatus(
  statusListMap: Record<string, string>,
  status: string,
): string | null {
  return statusListMap[status] ?? null;
}

export interface TaskForDesiredState {
  title: string;
  description: string | null;
  status: string;
  dueDate: string | null;
  dueTime: string | null;
  projectCode: string | null;
  archivedAt: string | null;
}

export interface DesiredCardState {
  title: string;
  targetListId: string;
  due: string | null;
  closed: boolean;
  avDescriptionBlock: string;
}

export type DesiredCardStateResult =
  { ok: true; state: DesiredCardState } | { ok: false; message: string };

/**
 * The single, canonical place that turns "current AV task + connected
 * board + field-contract options" into the exact card state the AV
 * wants — always computed from the live database row, never from a
 * stale outbox payload. Both `syncTaskToCard` (outbox-driven) and
 * `previewReconciliation` (drift detection) call this same function, so
 * "what should this card look like" is defined in exactly one place.
 */
export function computeDesiredCardState(params: {
  task: TaskForDesiredState;
  statusListMap: Record<string, string>;
  marker: string;
  options: CardFieldContractOptions;
}): DesiredCardStateResult {
  const targetListId = resolveListForStatus(
    params.statusListMap,
    params.task.status,
  );

  if (!targetListId) {
    return {
      ok: false,
      message: `O quadro não tem uma lista mapeada para o estado "${params.task.status}".`,
    };
  }

  const avDescriptionBlock = buildCardDescription({
    marker: params.marker,
    projectCode: params.task.projectCode,
    includeDescription: params.options.includeDescription,
    taskDescription: params.task.description,
  });

  const due = computeCardDueIso({
    dueDate: params.task.dueDate,
    dueTime: params.task.dueTime,
    dateOnlyPolicy: params.options.dateOnlyPolicy,
    fixedHour: params.options.fixedHour,
  });

  return {
    ok: true,
    state: {
      title: params.task.title,
      targetListId,
      due,
      closed: params.task.archivedAt !== null,
      avDescriptionBlock,
    },
  };
}

/**
 * Create-or-update-or-adopt a task's card so it reflects the task's
 * *current* state — never a replayed stale event (session prompt:
 * "project current state, not stale replayed events"). Used for
 * `create_card`, `update_card` and `complete_card` outbox operations,
 * for the manual outbox consumer, and for applying a confirmed
 * reconciliation correction — every caller converges on this one
 * idempotent function.
 */
export async function syncTaskToCard(
  supabase: DbClient,
  credentials: TrelloCredentials,
  taskId: string,
  options: CardFieldContractOptions,
  mode: CardSyncMode = { allowCreate: true },
): Promise<CardSyncResult> {
  const task = await getTaskProjectionPreview(taskId);
  if (!task) {
    return {
      outcome: "error",
      message: "Tarefa não encontrada.",
      category: "not_found",
    };
  }

  const boardLink = await getTrelloBoardLinkForContext(task.projectId);
  if (
    !boardLink ||
    boardLink.syncState !== "connected" ||
    !boardLink.externalBoardId
  ) {
    return {
      outcome: "error",
      message: "Quadro não configurado para este contexto.",
      category: "board_not_configured",
    };
  }

  const { data: reserved, error: reserveError } = await supabase.rpc(
    "reserve_task_trello_link",
    { p_task_id: taskId, p_board_link_id: boardLink.id },
  );
  const reservation = reserved?.[0];
  if (reserveError || !reservation) {
    return {
      outcome: "error",
      message: mapTrelloRpcError(reserveError?.message),
      category: "database",
    };
  }

  if (reservation.sync_state === "ambiguous") {
    return {
      outcome: "ambiguous",
      message:
        "Este mapeamento já está marcado como ambíguo — mais de um card real corresponde ao marcador.",
    };
  }

  const statusListMap = await getBoardStatusListMap(boardLink.id);
  const marker = reservation.sync_marker;
  const { data: currentLink } = await supabase
    .from("task_trello_links")
    .select("external_card_id")
    .eq("id", reservation.task_link_id)
    .maybeSingle();

  const desired = computeDesiredCardState({
    task,
    statusListMap,
    marker,
    options,
  });

  if (!desired.ok) {
    await supabase.rpc("mark_task_trello_link_status", {
      p_task_link_id: reservation.task_link_id,
      p_sync_state: "error",
      p_error_category: "list_missing_or_closed",
    });
    return {
      outcome: "error",
      message: desired.message,
      category: "list_missing_or_closed",
    };
  }

  try {
    let card: trello.TrelloCard;

    if (currentLink?.external_card_id) {
      try {
        const existing = await trello.getCard(
          credentials,
          currentLink.external_card_id,
        );
        const desc = mergeCardDescription(
          existing.data.desc,
          desired.state.avDescriptionBlock,
          marker,
        );
        const updated = await trello.updateCard(credentials, existing.data.id, {
          name: desired.state.title,
          desc,
          due: desired.state.due,
          idList: desired.state.targetListId,
          closed: desired.state.closed,
        });
        card = updated.data;
      } catch (error) {
        if (trello.isTrelloApiError(error) && error.category === "not_found") {
          const search = await trello.findCardByMarker(
            credentials,
            boardLink.externalBoardId,
            marker,
          );
          if (search.data.outcome === "ambiguous") {
            await supabase.rpc("mark_task_trello_link_status", {
              p_task_link_id: reservation.task_link_id,
              p_sync_state: "ambiguous",
              p_error_category: "card_marker_ambiguous",
            });
            return {
              outcome: "ambiguous",
              message: `Encontrados ${search.data.count} cards com o mesmo marcador no quadro.`,
            };
          }
          if (search.data.outcome === "found") {
            await supabase.rpc("mark_task_trello_link_status", {
              p_task_link_id: reservation.task_link_id,
              p_sync_state: "error",
              p_error_category: "card_stale_mapping",
            });
            return {
              outcome: "error",
              message:
                "O card salvo não responde mais, mas o marcador aponta para outro card. Repare o mapeamento explicitamente antes de sincronizar.",
              category: "card_stale_mapping",
            };
          }
          await supabase.rpc("mark_task_trello_link_status", {
            p_task_link_id: reservation.task_link_id,
            p_sync_state: "error",
            p_error_category: "card_missing",
          });
          return {
            outcome: "error",
            message:
              "O card salvo não existe mais no Trello. Use a ação separada de recriar card se esse for o caminho correto.",
            category: "card_missing",
          };
        }
        throw error;
      }
    } else {
      const search = await trello.findCardByMarker(
        credentials,
        boardLink.externalBoardId,
        marker,
      );

      if (search.data.outcome === "ambiguous") {
        await supabase.rpc("mark_task_trello_link_status", {
          p_task_link_id: reservation.task_link_id,
          p_sync_state: "ambiguous",
          p_error_category: "card_marker_ambiguous",
        });
        return {
          outcome: "ambiguous",
          message: `Encontrados ${search.data.count} cards com o mesmo marcador no quadro.`,
        };
      }

      if (search.data.outcome === "found") {
        const desc = mergeCardDescription(
          search.data.object.desc,
          desired.state.avDescriptionBlock,
          marker,
        );
        const updated = await trello.updateCard(
          credentials,
          search.data.object.id,
          {
            name: desired.state.title,
            desc,
            due: desired.state.due,
            idList: desired.state.targetListId,
            closed: desired.state.closed,
          },
        );
        card = updated.data;
      } else if (!mode.allowCreate) {
        await supabase.rpc("mark_task_trello_link_status", {
          p_task_link_id: reservation.task_link_id,
          p_sync_state: "error",
          p_error_category: "card_missing",
        });
        return {
          outcome: "error",
          message:
            "Nenhum card existente foi encontrado para corrigir. Use a ação separada de recriar card.",
          category: "card_missing",
        };
      } else if (task.archivedAt !== null) {
        return { outcome: "no_op" };
      } else {
        const created = await trello.createCard(credentials, {
          listId: desired.state.targetListId,
          name: desired.state.title,
          desc: desired.state.avDescriptionBlock,
          due: desired.state.due,
        });
        card = created.data;
      }
    }

    await supabase.rpc("finalize_task_trello_link", {
      p_task_link_id: reservation.task_link_id,
      p_external_card_id: card.id,
      p_external_card_url: card.url,
    });

    return { outcome: "synced", cardId: card.id, cardUrl: card.url };
  } catch (error) {
    const category = errorCategory(error);
    await supabase.rpc("mark_task_trello_link_status", {
      p_task_link_id: reservation.task_link_id,
      p_sync_state: "error",
      p_error_category: category,
    });
    return {
      outcome: "error",
      message: describeTrelloErrorCategory(category),
      category,
    };
  }
}

export async function updateExistingTaskCard(
  supabase: DbClient,
  credentials: TrelloCredentials,
  taskId: string,
  options: CardFieldContractOptions,
): Promise<CardSyncResult> {
  return syncTaskToCard(supabase, credentials, taskId, options, {
    allowCreate: false,
  });
}

/**
 * Archives a task's card (`closed = true`) — distinct from moving a card
 * to the "Cancelada" list, which `syncTaskToCard` already handles via
 * `task.status`. If no card was ever created for this task, there is
 * nothing to archive: succeeds as a no-op rather than creating a card
 * only to immediately archive it.
 */
export async function archiveTaskCard(
  supabase: DbClient,
  credentials: TrelloCredentials,
  taskId: string,
): Promise<CardSyncResult> {
  const { data: link } = await supabase
    .from("task_trello_links")
    .select("id, external_card_id, external_card_url")
    .eq("task_id", taskId)
    .maybeSingle();

  if (!link || !link.external_card_id) {
    return { outcome: "no_op" };
  }

  try {
    const archived = await trello.archiveCard(
      credentials,
      link.external_card_id,
    );
    await supabase.rpc("finalize_task_trello_link", {
      p_task_link_id: link.id,
      p_external_card_id: archived.data.id,
      p_external_card_url: archived.data.url,
    });
    return {
      outcome: "synced",
      cardId: archived.data.id,
      cardUrl: archived.data.url,
    };
  } catch (error) {
    const category = errorCategory(error);
    await supabase.rpc("mark_task_trello_link_status", {
      p_task_link_id: link.id,
      p_sync_state: "error",
      p_error_category: category,
    });
    return {
      outcome: "error",
      message: describeTrelloErrorCategory(category),
      category,
    };
  }
}

export interface OutboxProcessingSummary {
  processedCount: number;
  succeededCount: number;
  failedCount: number;
  results: Array<{
    outboxId: string;
    taskId: string;
    operation: string;
    result: "succeeded" | "failed";
    message?: string;
  }>;
}

/**
 * The manual outbox consumer (session prompt: "owner/admin-triggered,
 * NOT a background worker"). Claims up to `limit` rows atomically (DB
 * lease, see `claim_trello_outbox_batch`), then processes each claimed
 * row against the *current* task state — never inside the claiming
 * transaction, so no DB transaction stays open across the external HTTP
 * calls.
 *
 * Coalescing: multiple claimed rows for the same task are processed with
 * ONE Trello call, not one per row — `syncTaskToCard` always reads the
 * task's current state, including `archived_at`, so a single call covers
 * every event in the group. Only rows actually claimed in *this* batch
 * are grouped and finalized; a newer event inserted for the same task
 * after this claim (by a concurrent edit) is a separate row, claimed and
 * finalized on its own next time — never swept in here by accident.
 *
 * Retryable failures (network/timeout/429/5xx, bounded at 3 attempts —
 * `src/server/trello/retry.ts`) go back to `pending` with a persisted
 * backoff; anything else, or a retryable failure past the attempt limit,
 * stays `failed` until an explicit "tentar agora" (`force_claim_trello_
 * outbox_item`) — never an automatic unbounded retry loop.
 */
export async function runManualOutboxBatch(
  supabase: DbClient,
  credentials: TrelloCredentials,
  options: CardFieldContractOptions,
  limit = 5,
): Promise<OutboxProcessingSummary> {
  const { data: claimed, error: claimError } = await supabase.rpc(
    "claim_trello_outbox_batch",
    {
      p_limit: limit,
    },
  );

  if (claimError || !claimed) {
    return {
      processedCount: 0,
      succeededCount: 0,
      failedCount: 0,
      results: [],
    };
  }

  const results: OutboxProcessingSummary["results"] = [];
  let succeededCount = 0;
  let failedCount = 0;

  const groupsByTask = new Map<string, typeof claimed>();
  for (const item of claimed) {
    const group = groupsByTask.get(item.task_id) ?? [];
    group.push(item);
    groupsByTask.set(item.task_id, group);
  }

  for (const [taskId, group] of groupsByTask) {
    const outcome = await syncTaskToCard(
      supabase,
      credentials,
      taskId,
      options,
    );

    const succeeded =
      outcome.outcome === "synced" || outcome.outcome === "no_op";
    const category = outcome.outcome === "error" ? outcome.category : null;
    const message =
      outcome.outcome === "error" || outcome.outcome === "ambiguous"
        ? outcome.message
        : undefined;

    const highestAttemptCount = Math.max(
      ...group.map((item) => item.attempt_count),
    );
    const retryDecision = category
      ? decideRetry({ category, attemptCount: highestAttemptCount })
      : { shouldReoffer: false, nextEligibleRetryAt: null };

    for (const item of group) {
      await supabase.rpc("finalize_trello_outbox_item", {
        p_outbox_id: item.id,
        p_result: succeeded ? "succeeded" : "failed",
        p_error_category: succeeded ? undefined : (category ?? "unknown"),
        p_next_eligible_retry_at: succeeded
          ? undefined
          : (retryDecision.nextEligibleRetryAt ?? undefined),
      });

      if (succeeded) succeededCount += 1;
      else failedCount += 1;

      results.push({
        outboxId: item.id,
        taskId: item.task_id,
        operation: item.operation,
        result: succeeded ? "succeeded" : "failed",
        message,
      });
    }
  }

  return {
    processedCount: claimed.length,
    succeededCount,
    failedCount,
    results,
  };
}

/**
 * "Tentar agora" for one specific outbox item — the explicit owner/admin
 * override that bypasses the backoff gate (`force_claim_trello_outbox_
 * item`, never called automatically). Same claim → process-against-
 * current-state → finalize shape as the batch consumer, just for exactly
 * one row.
 */
export async function forceRetryOutboxItem(
  supabase: DbClient,
  credentials: TrelloCredentials,
  outboxId: string,
  options: CardFieldContractOptions,
): Promise<{ result: "succeeded" | "failed"; message?: string }> {
  const { data: claimed, error: claimError } = await supabase.rpc(
    "force_claim_trello_outbox_item",
    { p_outbox_id: outboxId },
  );

  const item = claimed?.[0];
  if (claimError || !item) {
    return {
      result: "failed",
      message: mapTrelloRpcError(claimError?.message),
    };
  }

  const outcome = await syncTaskToCard(
    supabase,
    credentials,
    item.task_id,
    options,
  );

  const succeeded = outcome.outcome === "synced" || outcome.outcome === "no_op";
  const category = outcome.outcome === "error" ? outcome.category : null;
  const message =
    outcome.outcome === "error" || outcome.outcome === "ambiguous"
      ? outcome.message
      : undefined;

  const retryDecision = category
    ? decideRetry({ category, attemptCount: item.attempt_count })
    : { shouldReoffer: false, nextEligibleRetryAt: null };

  await supabase.rpc("finalize_trello_outbox_item", {
    p_outbox_id: item.id,
    p_result: succeeded ? "succeeded" : "failed",
    p_error_category: succeeded ? undefined : (category ?? "unknown"),
    p_next_eligible_retry_at: succeeded
      ? undefined
      : (retryDecision.nextEligibleRetryAt ?? undefined),
  });

  return { result: succeeded ? "succeeded" : "failed", message };
}
