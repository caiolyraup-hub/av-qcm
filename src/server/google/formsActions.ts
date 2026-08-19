"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { provisionOnboardingForm } from "./formsProvisioning";
import { runFormsDriftScanForConnection } from "./formsDrift";
import { describeFormsProvisioningError } from "./formsErrors";

/**
 * Server Actions for real Forms provisioning. Every action here is
 * restricted to `google.manage` (owner-only — same as every other Google
 * management action, docs/PERMISSIONS.md). Provisioning always requires
 * an explicit confirmation checkbox naming the exact account, project,
 * folder, template version, and question count about to be mutated for
 * real, and that exactly one unpublished Form will be created.
 */

const RETURN_PATH = "/app/configuracoes/google/forms";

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

export async function provisionOnboardingFormAction(formData: FormData) {
  const user = await requireGoogleOwner();

  const connectionId = formData.get("connectionId");
  const projectId = formData.get("projectId");
  const projectCode = formData.get("projectCode");
  const companyName = formData.get("companyName");
  const destinationFolderMappingId = formData.get("destinationFolderMappingId");
  const destinationFolderExternalId = formData.get(
    "destinationFolderExternalId",
  );
  const confirm = formData.get("confirm");

  if (
    typeof connectionId !== "string" ||
    typeof projectId !== "string" ||
    typeof projectCode !== "string" ||
    typeof companyName !== "string" ||
    typeof destinationFolderMappingId !== "string" ||
    typeof destinationFolderExternalId !== "string" ||
    !connectionId ||
    !projectId ||
    !projectCode ||
    !companyName ||
    !destinationFolderMappingId ||
    !destinationFolderExternalId
  ) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Dados de provisionamento incompletos.")}`,
    );
  }

  if (confirm !== "true") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Confirmação obrigatória: revise a prévia exata antes de criar o formulário real.")}`,
    );
  }

  const result = await provisionOnboardingForm({
    organizationId: user.organizationId,
    connectionId,
    projectId,
    projectCode,
    companyName,
    destinationFolderMappingId,
    destinationFolderExternalId,
  });

  revalidatePath(RETURN_PATH);

  if (result.outcome === "error") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(describeFormsProvisioningError(result.category))}&projectCode=${encodeURIComponent(projectCode)}`,
    );
  }

  redirect(
    `${RETURN_PATH}?success=formulario_provisionado&projectCode=${encodeURIComponent(projectCode)}`,
  );
}

export async function verifyFormsTreeAction(formData: FormData) {
  await requireGoogleOwner();

  const connectionId = formData.get("connectionId");
  if (typeof connectionId !== "string" || !connectionId) {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent("Conexão não encontrada.")}`,
    );
  }

  const result = await runFormsDriftScanForConnection(connectionId);

  revalidatePath(RETURN_PATH);

  if (result.outcome === "error") {
    redirect(
      `${RETURN_PATH}?error=${encodeURIComponent(describeFormsProvisioningError(result.category))}`,
    );
  }

  const driftCount = result.checks.filter(
    (check) => check.status !== "in_sync",
  ).length;
  redirect(
    `${RETURN_PATH}?success=formularios_verificados&checked=${result.checks.length}&drift=${driftCount}`,
  );
}
