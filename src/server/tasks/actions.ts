"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  validateTaskArchiveInput,
  validateTaskAssignmentInput,
  validateTaskCreationInput,
  validateTaskDueDateInput,
  validateTaskStatusInput,
} from "@/lib/tasks/validation";
import { mapTaskRpcError } from "./errors";

/**
 * Server Actions for the task workflow. Same shape as
 * src/server/projects/actions.ts: resolve the actor from the database,
 * enforce the application permission matrix explicitly, whitelist and
 * validate form input, then call the one RPC that owns the transaction
 * boundary. RLS remains the independent second layer underneath every
 * call.
 */

function safeReturnTo(formData: FormData): string {
  const value = formData.get("returnTo");
  return typeof value === "string" && value.startsWith("/app/")
    ? value
    : "/app/producao";
}

export async function createTaskAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo = safeReturnTo(formData);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(user.roles, "tasks.create")) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para criar tarefas.",
      )}`,
    );
  }

  const validation = validateTaskCreationInput({
    title: formData.get("title"),
    description: formData.get("description"),
    projectCode: formData.get("projectCode"),
    responsibleUserId: formData.get("responsibleUserId"),
    dueDate: formData.get("dueDate"),
    dueTime: formData.get("dueTime"),
  });

  if (!validation.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(validation.error)}`);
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
        `${returnTo}?error=${encodeURIComponent("Projeto não encontrado.")}`,
      );
    }
    projectId = project.id;
  }

  const { error } = await supabase.rpc("create_task", {
    p_title: validation.data.title,
    p_description: validation.data.description ?? undefined,
    p_project_id: projectId ?? undefined,
    p_responsible_user_id: validation.data.responsibleUserId ?? undefined,
    p_due_date: validation.data.dueDate ?? undefined,
    p_due_time: validation.data.dueTime ?? undefined,
  });

  if (error) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(error.message))}`,
    );
  }

  revalidatePath(returnTo);
  revalidatePath("/app");
  redirect(`${returnTo}?success=criada`);
}

export async function updateTaskStatusAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo = safeReturnTo(formData);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(user.roles, "tasks.complete")) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para alterar o estado desta tarefa.",
      )}`,
    );
  }

  const validation = validateTaskStatusInput({
    taskId: formData.get("taskId"),
    newStatus: formData.get("newStatus"),
    reason: formData.get("reason"),
  });

  if (!validation.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(validation.error)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_task_status", {
    p_task_id: validation.data.taskId,
    p_new_status: validation.data.newStatus,
    p_reason: validation.data.reason ?? undefined,
  });

  if (error) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(error.message))}`,
    );
  }

  revalidatePath(returnTo);
  revalidatePath("/app");
  redirect(`${returnTo}?success=atualizada`);
}

export async function updateTaskAssignmentAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo = safeReturnTo(formData);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(user.roles, "tasks.edit")) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para reatribuir esta tarefa.",
      )}`,
    );
  }

  const validation = validateTaskAssignmentInput({
    taskId: formData.get("taskId"),
    responsibleUserId: formData.get("responsibleUserId"),
  });

  if (!validation.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(validation.error)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_task_assignment", {
    p_task_id: validation.data.taskId,
    p_responsible_user_id: validation.data.responsibleUserId ?? undefined,
  });

  if (error) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(error.message))}`,
    );
  }

  revalidatePath(returnTo);
  revalidatePath("/app");
  redirect(`${returnTo}?success=atualizada`);
}

export async function updateTaskDueDateAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo = safeReturnTo(formData);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(user.roles, "tasks.edit")) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para alterar o prazo desta tarefa.",
      )}`,
    );
  }

  const validation = validateTaskDueDateInput({
    taskId: formData.get("taskId"),
    dueDate: formData.get("dueDate"),
    dueTime: formData.get("dueTime"),
  });

  if (!validation.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(validation.error)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_task_due_date", {
    p_task_id: validation.data.taskId,
    p_due_date: validation.data.dueDate ?? undefined,
    p_due_time: validation.data.dueTime ?? undefined,
  });

  if (error) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(error.message))}`,
    );
  }

  revalidatePath(returnTo);
  revalidatePath("/app");
  redirect(`${returnTo}?success=atualizada`);
}

/**
 * Combines update_task_assignment + update_task_due_date behind a single
 * inline "editar" form — each RPC call remains independently atomic; this
 * is a UI convenience, not a claim that both changes commit as one
 * database transaction.
 */
export async function updateTaskDetailsAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo = safeReturnTo(formData);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(user.roles, "tasks.edit")) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para editar esta tarefa.",
      )}`,
    );
  }

  const assignmentValidation = validateTaskAssignmentInput({
    taskId: formData.get("taskId"),
    responsibleUserId: formData.get("responsibleUserId"),
  });
  const dueDateValidation = validateTaskDueDateInput({
    taskId: formData.get("taskId"),
    dueDate: formData.get("dueDate"),
    dueTime: formData.get("dueTime"),
  });

  if (!assignmentValidation.ok) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(assignmentValidation.error)}`,
    );
  }
  if (!dueDateValidation.ok) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(dueDateValidation.error)}`,
    );
  }

  const supabase = await createClient();

  const { error: assignmentError } = await supabase.rpc(
    "update_task_assignment",
    {
      p_task_id: assignmentValidation.data.taskId,
      p_responsible_user_id:
        assignmentValidation.data.responsibleUserId ?? undefined,
    },
  );

  if (assignmentError) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(assignmentError.message))}`,
    );
  }

  const { error: dueDateError } = await supabase.rpc("update_task_due_date", {
    p_task_id: dueDateValidation.data.taskId,
    p_due_date: dueDateValidation.data.dueDate ?? undefined,
    p_due_time: dueDateValidation.data.dueTime ?? undefined,
  });

  if (dueDateError) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(dueDateError.message))}`,
    );
  }

  revalidatePath(returnTo);
  revalidatePath("/app");
  redirect(`${returnTo}?success=atualizada`);
}

export async function archiveTaskAction(formData: FormData) {
  const user = await getCurrentUser();
  const returnTo = safeReturnTo(formData);

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(user.roles, "tasks.archive")) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(
        "Sua conta não tem permissão para arquivar esta tarefa.",
      )}`,
    );
  }

  const validation = validateTaskArchiveInput({
    taskId: formData.get("taskId"),
  });

  if (!validation.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(validation.error)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("archive_task", {
    p_task_id: validation.data.taskId,
  });

  if (error) {
    redirect(
      `${returnTo}?error=${encodeURIComponent(mapTaskRpcError(error.message))}`,
    );
  }

  revalidatePath(returnTo);
  revalidatePath("/app");
  redirect(`${returnTo}?success=arquivada`);
}
