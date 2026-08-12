"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  validateBoardProvisioningInput,
  validateTaskIdWithConfirm,
  validateTaskSyncInput,
} from "@/lib/trello/validation";
import {
  getTrelloCredentials,
  isTrelloConfigured,
  getDateOnlyDuePolicy,
  getDateOnlyFixedHour,
  isCardDescriptionSyncApproved,
} from "./config";
import {
  forceRetryOutboxItem,
  provisionBoard,
  runManualOutboxBatch,
  syncTaskToCard,
  updateExistingTaskCard,
} from "./provisioning";
import {
  previewReconciliation,
  recoverStaleTaskMapping,
  recreateMissingCard,
} from "./reconciliation";

/**
 * Server Actions for the Trello configuration workflow — same shape as
 * `src/server/tasks/actions.ts`: resolve the actor from the database,
 * enforce the permission matrix explicitly, whitelist/validate form
 * input, then call the orchestration layer. Every action here performs
 * real Trello mutations and is restricted to `trello.manage`
 * (owner/administrator only, mirroring
 * `private.require_trello_owner_or_admin()` in the database — RLS
 * remains the independent boundary underneath every RPC call inside
 * `provisioning.ts`).
 */

const RETURN_PATH = "/app/configuracoes/trello";

function taskDetailPath(taskId: string): string {
  return `${RETURN_PATH}/tarefas/${taskId}`;
}

function fieldContractOptions() {
  return {
    includeDescription: isCardDescriptionSyncApproved(),
    dateOnlyPolicy: getDateOnlyDuePolicy(),
    fixedHour: getDateOnlyFixedHour(),
  };
}

async function requireTrelloManager() {
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
  }

  if (!hasPermission(user.roles, "trello.manage")) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(
        "Sua conta não tem permissão para configurar ou sincronizar o Trello.",
      )}`,
    );
  }

  return user;
}

export async function provisionTrelloBoardAction(formData: FormData) {
  await requireTrelloManager();

  if (!isTrelloConfigured()) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const validation = validateBoardProvisioningInput({
    projectCode: formData.get("projectCode"),
    workspaceId: formData.get("workspaceId"),
    boardName: formData.get("boardName"),
    confirm: formData.get("confirm"),
  });

  if (!validation.ok) {
    redirect(`${RETURN_PATH}?error=${encodeURIComponent(validation.error)}`);
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();

  let projectId: string | null = null;
  if (validation.data.projectCode) {
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("project_code", validation.data.projectCode)
      .maybeSingle();

    if (!project) {
      redirect(
        `${RETURN_PATH}?error=${encodeURIComponent("Projeto não encontrado.")}`,
      );
    }
    projectId = project.id;
  }

  const result = await provisionBoard(supabase, credentials, {
    projectId,
    workspaceId: validation.data.workspaceId,
    boardName: validation.data.boardName,
  });

  revalidatePath(RETURN_PATH);

  if (result.outcome === "connected") {
    redirect(`${RETURN_PATH}?success=quadro_conectado`);
  }

  redirect(`${RETURN_PATH}?error=${encodeURIComponent(result.message)}`);
}

export async function syncOneTaskAction(formData: FormData) {
  await requireTrelloManager();

  if (!isTrelloConfigured()) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const validation = validateTaskSyncInput({
    taskId: formData.get("taskId"),
    confirm: formData.get("confirm"),
  });

  if (!validation.ok) {
    redirect(`${RETURN_PATH}?error=${encodeURIComponent(validation.error)}`);
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const result = await syncTaskToCard(
    supabase,
    credentials,
    validation.data.taskId,
    fieldContractOptions(),
  );

  revalidatePath(RETURN_PATH);

  if (result.outcome === "synced") {
    redirect(`${RETURN_PATH}?success=card_sincronizado`);
  }
  if (result.outcome === "ambiguous" || result.outcome === "error") {
    redirect(`${RETURN_PATH}?error=${encodeURIComponent(result.message)}`);
  }

  redirect(RETURN_PATH);
}

/**
 * Manual outbox drain — never automatic, never a background worker.
 * Processes at most a bounded batch per click (session prompt: "Do not
 * process the complete queue automatically").
 */
export async function runManualTrelloSyncAction() {
  await requireTrelloManager();

  if (!isTrelloConfigured()) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const summary = await runManualOutboxBatch(
    supabase,
    credentials,
    fieldContractOptions(),
    5,
  );

  revalidatePath(RETURN_PATH);
  redirect(
    `${RETURN_PATH}?success=sincronizacao_executada&processed=${summary.processedCount}&succeeded=${summary.succeededCount}&failed=${summary.failedCount}`,
  );
}

/**
 * Computes a fresh, read-only reconciliation preview and persists only
 * the check's own metadata (`record_task_reconciliation_check` — no
 * Trello call, just "when/what did the last check find"). Never mutates
 * Trello; this is the "Verificar agora" action, always available
 * regardless of the current status.
 */
export async function checkReconciliationNowAction(formData: FormData) {
  await requireTrelloManager();

  const taskId =
    typeof formData.get("taskId") === "string"
      ? (formData.get("taskId") as string)
      : "";
  if (!taskId) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Tarefa não informada.")}`,
    );
  }

  if (!isTrelloConfigured()) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const preview = await previewReconciliation(
    supabase,
    credentials,
    taskId,
    fieldContractOptions(),
  );

  const { data: link } = await supabase
    .from("task_trello_links")
    .select("id")
    .eq("task_id", taskId)
    .maybeSingle();

  if (link) {
    await supabase.rpc("record_task_reconciliation_check", {
      p_task_link_id: link.id,
      p_status: preview.status,
    });
  }

  revalidatePath(taskDetailPath(taskId));
  redirect(
    `${taskDetailPath(taskId)}?success=verificado&preview=1&status=${preview.status}`,
  );
}

/**
 * Applies a confirmed correction — makes the real card match the AV's
 * current desired state (title, list, prazo, arquivado/aberto, marcador
 * preservado). It never creates a replacement card and never adopts a
 * different card id; missing/stale mappings have their own confirmed
 * recovery actions.
 */
export async function applyReconciliationAction(formData: FormData) {
  await requireTrelloManager();

  const validation = validateTaskIdWithConfirm(
    { taskId: formData.get("taskId"), confirm: formData.get("confirm") },
    "Confirme explicitamente a correção antes de continuar.",
  );

  if (!validation.ok) {
    redirect(`${RETURN_PATH}?error=${encodeURIComponent(validation.error)}`);
  }

  const taskId = validation.data.taskId;

  if (!isTrelloConfigured()) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const result = await updateExistingTaskCard(
    supabase,
    credentials,
    taskId,
    fieldContractOptions(),
  );

  revalidatePath(taskDetailPath(taskId));

  if (result.outcome === "synced") {
    redirect(`${taskDetailPath(taskId)}?success=corrigido`);
  }
  if (result.outcome === "ambiguous" || result.outcome === "error") {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(result.message)}`,
    );
  }

  redirect(taskDetailPath(taskId));
}

/**
 * Adopts a different `external_card_id` after Caio confirms the repair
 * proposal shown on the detail page. Re-searches by marker itself right
 * before repairing (`recoverStaleTaskMapping`) — never trusts a
 * candidate id coming from the submitted form, exactly so a stale page
 * load can't cause the wrong card to be adopted.
 */
export async function repairStaleMappingAction(formData: FormData) {
  await requireTrelloManager();

  const validation = validateTaskIdWithConfirm(
    { taskId: formData.get("taskId"), confirm: formData.get("confirm") },
    "Confirme explicitamente o reparo do mapeamento antes de continuar.",
  );

  if (!validation.ok) {
    redirect(`${RETURN_PATH}?error=${encodeURIComponent(validation.error)}`);
  }

  const taskId = validation.data.taskId;

  if (!isTrelloConfigured()) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const result = await recoverStaleTaskMapping(supabase, credentials, taskId);

  revalidatePath(taskDetailPath(taskId));

  if (result.outcome === "repaired") {
    redirect(`${taskDetailPath(taskId)}?success=mapeamento_reparado`);
  }
  if (result.outcome === "not_found") {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(
        'Nenhum card correspondente foi encontrado — use "recriar card" em vez de reparar.',
      )}`,
    );
  }

  redirect(
    `${taskDetailPath(taskId)}?error=${encodeURIComponent(result.message)}`,
  );
}

/**
 * Creates a new card for a task whose mapping is genuinely missing (no
 * card found anywhere by marker). Separate, explicitly named action —
 * never triggered as a side effect of an ordinary sync or reconciliation
 * apply, so an accidental double-click on the wrong button can't create
 * a duplicate card for a task that's actually just ambiguous or stale.
 */
export async function recreateMissingCardAction(formData: FormData) {
  await requireTrelloManager();

  const validation = validateTaskIdWithConfirm(
    { taskId: formData.get("taskId"), confirm: formData.get("confirm") },
    "Confirme explicitamente a criação de um novo card antes de continuar.",
  );

  if (!validation.ok) {
    redirect(`${RETURN_PATH}?error=${encodeURIComponent(validation.error)}`);
  }

  const taskId = validation.data.taskId;

  if (!isTrelloConfigured()) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const result = await recreateMissingCard(
    supabase,
    credentials,
    taskId,
    fieldContractOptions(),
  );

  revalidatePath(taskDetailPath(taskId));

  if (result.outcome === "synced") {
    redirect(`${taskDetailPath(taskId)}?success=card_recriado`);
  }
  if (result.outcome === "ambiguous" || result.outcome === "error") {
    redirect(
      `${taskDetailPath(taskId)}?error=${encodeURIComponent(result.message)}`,
    );
  }

  redirect(taskDetailPath(taskId));
}

/**
 * "Tentar agora" para um item específico da fila — sempre uma ação
 * manual explícita do proprietário/administrador, nunca automática.
 * Ignora o backoff persistido (`force_claim_trello_outbox_item`).
 */
export async function forceRetryOutboxItemAction(formData: FormData) {
  await requireTrelloManager();

  const outboxId =
    typeof formData.get("outboxId") === "string"
      ? (formData.get("outboxId") as string)
      : "";
  if (!outboxId) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Item de fila não informado.")}`,
    );
  }
  if (formData.get("confirm") !== "true") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Confirme explicitamente antes de tentar novamente.")}`,
    );
  }

  if (!isTrelloConfigured()) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(
        "Credenciais do Trello não configuradas em .env.local.",
      )}`,
    );
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Credenciais do Trello não configuradas.")}`,
    );
  }

  const supabase = await createClient();
  const result = await forceRetryOutboxItem(
    supabase,
    credentials,
    outboxId,
    fieldContractOptions(),
  );

  revalidatePath(RETURN_PATH);

  if (result.result === "succeeded") {
    redirect(`${RETURN_PATH}?success=retry_executado`);
  }

  redirect(
    `${RETURN_PATH}?error=${encodeURIComponent(result.message ?? "Falha ao tentar novamente.")}`,
  );
}
