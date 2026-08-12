"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  validateProjectCreationInput,
  validateProjectTransferInput,
} from "@/lib/projects/validation";
import { mapRpcError } from "./errors";

/**
 * Server Actions for the project workflow. Each one: resolves the actor
 * from the database (never trusts anything the browser claims about who
 * it is), enforces the application permission matrix explicitly, then
 * whitelists and validates form input before calling the one RPC that
 * owns the actual transaction boundary
 * (supabase/migrations/20260812124559_create_project_workflow_functions.sql).
 * RLS is still the independent second layer underneath every RPC call —
 * these checks are defense in depth, not a replacement.
 */

export async function createProjectAction(formData: FormData) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/app/clientes/novo");
  }

  if (!hasPermission(user.roles, "projects.create")) {
    redirect(
      `/app/clientes/novo?error=${encodeURIComponent(
        "Sua conta não tem permissão para criar projetos.",
      )}`,
    );
  }

  const validation = validateProjectCreationInput({
    companyName: formData.get("companyName"),
    companySegment: formData.get("companySegment"),
    decisionMakerName: formData.get("decisionMakerName"),
    decisionMakerContact: formData.get("decisionMakerContact"),
  });

  if (!validation.ok) {
    redirect(
      `/app/clientes/novo?error=${encodeURIComponent(validation.error)}`,
    );
  }

  const supabase = await createClient();
  const { data: projectCode, error } = await supabase.rpc(
    "create_client_project",
    {
      p_company_name: validation.data.companyName,
      p_company_segment: validation.data.companySegment ?? "",
      p_decision_maker_name: validation.data.decisionMakerName,
      p_decision_maker_contact: validation.data.decisionMakerContact ?? "",
    },
  );

  if (error || !projectCode) {
    redirect(
      `/app/clientes/novo?error=${encodeURIComponent(mapRpcError(error?.message))}`,
    );
  }

  redirect(`/app/clientes/${projectCode}`);
}

export async function transferProjectAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo =
    typeof formData.get("returnTo") === "string"
      ? (formData.get("returnTo") as string)
      : "/app/carteira";
  const safeReturnTo = returnTo.startsWith("/app/")
    ? returnTo
    : "/app/carteira";

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(safeReturnTo)}`);
  }

  if (!hasPermission(user.roles, "projects.transfer")) {
    redirect(
      `${safeReturnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para atribuir ou transferir projetos.",
      )}`,
    );
  }

  const validation = validateProjectTransferInput({
    projectCode: formData.get("projectCode"),
    managerCode: formData.get("managerCode"),
    reason: formData.get("reason"),
    confirm: formData.get("confirm"),
  });

  if (!validation.ok) {
    redirect(`${safeReturnTo}?error=${encodeURIComponent(validation.error)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("transfer_project_manager", {
    p_project_code: validation.data.projectCode,
    p_manager_code: validation.data.managerCode,
    p_reason: validation.data.reason ?? undefined,
  });

  if (error) {
    redirect(
      `/app/clientes/${validation.data.projectCode}?error=${encodeURIComponent(mapRpcError(error.message))}`,
    );
  }

  redirect(`/app/clientes/${validation.data.projectCode}?success=atribuido`);
}
