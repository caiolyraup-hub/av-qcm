"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { provisionProjectFolderTree } from "./driveProvisioning";
import { runDriftScanForConnection } from "./driveDrift";
import { describeDriveProvisioningError } from "./driveErrors";

/**
 * Server Actions for real Drive folder provisioning. Every action here is
 * restricted to `google.manage` (owner-only — same as every other Google
 * management action, docs/PERMISSIONS.md). Provisioning always requires
 * an explicit confirmation checkbox naming the exact account, project,
 * and folder count about to be mutated for real.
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

export async function provisionProjectFoldersAction(formData: FormData) {
  const user = await requireGoogleOwner();

  const connectionId = formData.get("connectionId");
  const projectId = formData.get("projectId");
  const projectCode = formData.get("projectCode");
  const companyName = formData.get("companyName");
  const confirm = formData.get("confirm");

  if (
    typeof connectionId !== "string" ||
    typeof projectId !== "string" ||
    typeof projectCode !== "string" ||
    typeof companyName !== "string" ||
    !connectionId ||
    !projectId ||
    !projectCode ||
    !companyName
  ) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Dados de provisionamento incompletos.")}`,
    );
  }

  if (confirm !== "true") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Confirmação obrigatória: revise a prévia exata antes de criar as pastas reais.")}`,
    );
  }

  const result = await provisionProjectFolderTree({
    organizationId: user.organizationId,
    connectionId,
    projectId,
    projectCode,
    companyName,
  });

  revalidatePath(RETURN_PATH);

  if (result.outcome === "error") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(describeDriveProvisioningError(result.category))}&projectCode=${encodeURIComponent(projectCode)}`,
    );
  }

  redirect(
    `${RETURN_PATH}?success=pastas_provisionadas&projectCode=${encodeURIComponent(projectCode)}`,
  );
}

export async function verifyDriveTreeAction(formData: FormData) {
  await requireGoogleOwner();

  const connectionId = formData.get("connectionId");
  if (typeof connectionId !== "string" || !connectionId) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Conexão não encontrada.")}`,
    );
  }

  const result = await runDriftScanForConnection(connectionId);

  revalidatePath(RETURN_PATH);

  if (result.outcome === "error") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(describeDriveProvisioningError(result.category))}`,
    );
  }

  const driftCount = result.checks.filter(
    (check) => check.status !== "in_sync",
  ).length;
  redirect(
    `${RETURN_PATH}?success=drive_verificado&checked=${result.checks.length}&drift=${driftCount}`,
  );
}
