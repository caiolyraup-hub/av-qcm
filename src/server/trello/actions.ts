"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  validateBoardProvisioningInput,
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
  provisionBoard,
  runManualOutboxBatch,
  syncTaskToCard,
} from "./provisioning";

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
