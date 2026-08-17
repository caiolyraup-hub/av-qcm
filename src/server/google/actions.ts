"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  disconnectGoogleConnection,
  verifyGoogleConnection,
} from "./connection";
import { describeGoogleVerificationError } from "./errors";

/**
 * Server Actions for the Google Workspace configuration screen. Every
 * action here is restricted to `google.manage` (owner-only — see
 * docs/PERMISSIONS.md and `private.require_google_owner()` in the
 * database, both stricter than Trello's owner-or-administrator model).
 * Connect/reauthorize are not Server Actions — they are plain links to
 * `/api/google/oauth/authorize`, which redirects the browser to Google.
 */

const RETURN_PATH = "/app/configuracoes/google";

async function requireGoogleOwner() {
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
  }

  if (!hasPermission(user.roles, "google.manage")) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Sua conta não tem permissão para gerenciar a conexão com o Google Workspace.")}`,
    );
  }

  return user;
}

function connectionIdFromForm(formData: FormData): string {
  const value = formData.get("connectionId");
  if (typeof value !== "string" || value.length === 0) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Conexão não encontrada.")}`,
    );
  }
  return value;
}

export async function verifyGoogleConnectionAction(formData: FormData) {
  await requireGoogleOwner();
  const connectionId = connectionIdFromForm(formData);

  const result = await verifyGoogleConnection(connectionId);

  revalidatePath(RETURN_PATH);

  if (result.outcome === "error") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(describeGoogleVerificationError(result.category))}`,
    );
  }

  redirect(`${RETURN_PATH}?success=verificado`);
}

export async function disconnectGoogleConnectionAction(formData: FormData) {
  await requireGoogleOwner();
  const connectionId = connectionIdFromForm(formData);

  const confirm = formData.get("confirm");
  if (confirm !== "true") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Confirmação obrigatória para desconectar o Google Workspace.")}`,
    );
  }

  const result = await disconnectGoogleConnection(connectionId);

  revalidatePath(RETURN_PATH);

  if (result.outcome === "error") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Não foi possível desconectar o Google Workspace. Tente novamente.")}`,
    );
  }

  redirect(`${RETURN_PATH}?success=desconectado`);
}
