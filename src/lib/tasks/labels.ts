import type { TaskStatus } from "@/types/tasks";
import type { StatusKind } from "@/types/ui";

/** PT-BR label for each task status (vocabulary approved by Caio, Dia 6 Sessão 1). */
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const TASK_STATUS_KIND: Record<TaskStatus, StatusKind> = {
  pendente: "attention",
  em_andamento: "normal",
  concluida: "healthy",
  cancelada: "blocked",
};

/** Mirrors the transition graph enforced by public.update_task_status. */
export const NEXT_STATUS_ACTIONS: Record<
  TaskStatus,
  { status: TaskStatus; label: string }[]
> = {
  pendente: [
    { status: "em_andamento", label: "Iniciar" },
    { status: "cancelada", label: "Cancelar" },
  ],
  em_andamento: [
    { status: "concluida", label: "Concluir" },
    { status: "cancelada", label: "Cancelar" },
  ],
  concluida: [{ status: "em_andamento", label: "Reabrir" }],
  cancelada: [],
};
