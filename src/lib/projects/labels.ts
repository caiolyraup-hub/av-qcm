import type { ProjectHealth, ProjectStage } from "@/types/domain";
import type { StatusKind } from "@/types/ui";

/** PT-BR label for each `projects.stage` value (session prompt: interface always PT-BR). */
export const STAGE_LABELS: Record<ProjectStage, string> = {
  draft: "Cadastro (rascunho)",
  onboarding: "Onboarding",
  production: "Produção",
  approval: "Aprovação",
  launch_window: "Janela de lançamento",
  ramp_up: "Rampagem",
  delivery: "Entrega",
  scale: "Escala",
  paused: "Pausado",
  closed: "Encerrado",
  archived: "Arquivado",
};

/** `projects.health` maps 1:1 onto the shared `StatusKind` palette. */
export const HEALTH_STATUS_KIND: Record<ProjectHealth, StatusKind> = {
  healthy: "healthy",
  attention: "attention",
  risk: "risk",
  critical: "critical",
};
