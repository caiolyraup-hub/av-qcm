import type { ProjectHealth, ProjectStage } from "./domain";

/**
 * Shapes returned by `src/server/projects/queries.ts`. Never carry a raw
 * UUID — every identifier a Server Component might render or pass to a
 * form is a public code (`projectCode`/`managerCode`), matching the rule
 * that the browser never sees or supplies an internal id
 * (docs/RLS.md, session prompt Scope 5).
 */

export interface ProjectListItem {
  projectCode: string;
  companyName: string;
  stage: ProjectStage;
  health: ProjectHealth;
  managerCode: string | null;
  managerName: string | null;
}

export interface ProjectAssignmentHistoryItem {
  managerCode: string;
  managerName: string;
  assignedAt: string;
  unassignedAt: string | null;
  isCurrent: boolean;
  reason: string | null;
}

export interface ProjectDetail {
  projectCode: string;
  companyName: string;
  companySegment: string | null;
  decisionMakerName: string | null;
  decisionMakerContact: string | null;
  stage: ProjectStage;
  health: ProjectHealth;
  managerCode: string | null;
  managerName: string | null;
  createdAt: string;
  updatedAt: string;
  assignmentHistory: ProjectAssignmentHistoryItem[];
}

export interface ManagerOption {
  managerCode: string;
  fullName: string;
  isActive: boolean;
}

export interface PortfolioManager {
  managerCode: string;
  fullName: string;
  projects: ProjectListItem[];
}
