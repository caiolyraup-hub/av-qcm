/**
 * Estágios operacionais do projeto (mutuamente exclusivos, campo `stage`).
 * Espelha exatamente a constraint `projects_stage_check` da migration
 * `supabase/migrations/20260807000001_core_schema.sql` — os dois devem
 * mudar juntos.
 */
export const PROJECT_STAGES = [
  "draft",
  "onboarding",
  "production",
  "approval",
  "launch_window",
  "ramp_up",
  "delivery",
  "scale",
  "paused",
  "closed",
  "archived",
] as const;

export type ProjectStage = (typeof PROJECT_STAGES)[number];

/**
 * Saúde do projeto (campo `health`), independente do estágio operacional
 * (DATA_MODEL.md/prompt da sessão: estágio e saúde são separados).
 */
export const PROJECT_HEALTH_STATUSES = [
  "healthy",
  "attention",
  "risk",
  "critical",
] as const;

export type ProjectHealth = (typeof PROJECT_HEALTH_STATUSES)[number];

/**
 * Papéis do sistema (docs/DOMAIN.md seção 3.1). Acumuláveis: um usuário
 * pode ter mais de um papel sem perder seu código de gestor único.
 */
export const ROLE_CODES = [
  "owner",
  "administrator",
  "salesperson",
  "manager",
  "operational",
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];
