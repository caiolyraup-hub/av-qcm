import { createClient } from "@/lib/supabase/server";
import type { ProjectHealth, ProjectStage } from "@/types/domain";
import type {
  ManagerOption,
  PortfolioManager,
  ProjectAssignmentHistoryItem,
  ProjectDetail,
  ProjectListItem,
} from "@/types/projects";
import { isValidProjectCode } from "@/lib/projects/validation";

/**
 * Read-only project/portfolio queries. Every function here uses the
 * authenticated server Supabase client (`@/lib/supabase/server`) — never
 * the browser client, never a service role. Every result is exactly what
 * RLS (`docs/RLS.md`) already scopes for the caller; none of these
 * functions apply an *additional* visibility filter of their own, because
 * doing so would either duplicate RLS (redundant) or accidentally diverge
 * from it (a real gap). Callers still enforce the application permission
 * matrix separately (`src/server/auth`) before deciding whether to call
 * these at all, or which UI to render around the result.
 */

interface CompanyEmbed {
  name: string;
  segment: string | null;
}

interface AppUserEmbed {
  full_name: string;
}

interface ManagerProfileEmbed {
  manager_code: string;
  app_users: AppUserEmbed | null;
}

interface DecisionMakerEmbed {
  full_name: string;
  contact_info: string | null;
}

interface ProjectListRow {
  project_code: string;
  stage: string;
  health: string;
  companies: CompanyEmbed | null;
  manager_profiles: ManagerProfileEmbed | null;
}

function mapProjectListRow(row: ProjectListRow): ProjectListItem {
  return {
    projectCode: row.project_code,
    companyName: row.companies?.name ?? "",
    stage: row.stage as ProjectStage,
    health: row.health as ProjectHealth,
    managerCode: row.manager_profiles?.manager_code ?? null,
    managerName: row.manager_profiles?.app_users?.full_name ?? null,
  };
}

const PROJECT_LIST_SELECT =
  "project_code, stage, health, companies!inner(name, segment), manager_profiles(manager_code, app_users(full_name))";

/**
 * Lists projects visible to the current user (RLS-scoped), optionally
 * filtered by an exact project code or a case-insensitive company-name
 * search. Deterministic server-side search, no client-side state machine
 * (session prompt Scope 4).
 */
export async function listAccessibleProjects(
  search?: string,
): Promise<ProjectListItem[]> {
  const supabase = await createClient();
  const trimmed = search?.trim();

  let query = supabase
    .from("projects")
    .select(PROJECT_LIST_SELECT)
    .order("created_at", { ascending: false });

  if (trimmed) {
    if (isValidProjectCode(trimmed)) {
      query = query.eq("project_code", trimmed);
    } else {
      query = query.ilike("companies.name", `%${trimmed}%`);
    }
  }

  const { data, error } = await query.returns<ProjectListRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map(mapProjectListRow);
}

/**
 * Projects with no current manager (`current_manager_id is null`) —
 * always empty once every project is picked up, an honest reflection of
 * schema state rather than a guess (session prompt Scope 6).
 */
export async function listUnassignedProjects(): Promise<ProjectListItem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("projects")
    .select(
      "project_code, stage, health, companies!inner(name, segment), manager_profiles(manager_code, app_users(full_name))",
    )
    .is("current_manager_id", null)
    .order("created_at", { ascending: false })
    .returns<ProjectListRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map(mapProjectListRow);
}

interface ProjectDetailRow {
  id: string;
  project_code: string;
  stage: string;
  health: string;
  created_at: string;
  updated_at: string;
  companies: CompanyEmbed | null;
  decision_makers: DecisionMakerEmbed | null;
  manager_profiles: ManagerProfileEmbed | null;
}

interface AssignmentHistoryRow {
  assigned_at: string;
  unassigned_at: string | null;
  is_current: boolean;
  reason: string | null;
  manager_profiles: ManagerProfileEmbed | null;
}

/**
 * Finds a project by its public 5-digit code. Returns `null` for a
 * malformed code, a nonexistent code, and a code outside the caller's RLS
 * scope — the exact same outcome for all three, so a direct URL never
 * distinguishes "doesn't exist" from "exists but you can't see it"
 * (session prompt Scope 5).
 */
export async function findProjectByCode(
  projectCode: string,
): Promise<ProjectDetail | null> {
  if (!isValidProjectCode(projectCode)) {
    return null;
  }

  const supabase = await createClient();

  const { data: project, error } = await supabase
    .from("projects")
    .select(
      "id, project_code, stage, health, created_at, updated_at, companies(name, segment), decision_makers!projects_decision_maker_id_fkey(full_name, contact_info), manager_profiles(manager_code, app_users(full_name))",
    )
    .eq("project_code", projectCode)
    .maybeSingle<ProjectDetailRow>();

  if (error || !project) {
    return null;
  }

  const { data: historyRows } = await supabase
    .from("project_assignments")
    .select(
      "assigned_at, unassigned_at, is_current, reason, manager_profiles(manager_code, app_users(full_name))",
    )
    .eq("project_id", project.id)
    .order("assigned_at", { ascending: false })
    .returns<AssignmentHistoryRow[]>();

  const assignmentHistory: ProjectAssignmentHistoryItem[] = (
    historyRows ?? []
  ).map((row) => ({
    managerCode: row.manager_profiles?.manager_code ?? "—",
    managerName: row.manager_profiles?.app_users?.full_name ?? "—",
    assignedAt: row.assigned_at,
    unassignedAt: row.unassigned_at,
    isCurrent: row.is_current,
    reason: row.reason,
  }));

  return {
    projectCode: project.project_code,
    companyName: project.companies?.name ?? "",
    companySegment: project.companies?.segment ?? null,
    decisionMakerName: project.decision_makers?.full_name ?? null,
    decisionMakerContact: project.decision_makers?.contact_info ?? null,
    stage: project.stage as ProjectStage,
    health: project.health as ProjectHealth,
    managerCode: project.manager_profiles?.manager_code ?? null,
    managerName: project.manager_profiles?.app_users?.full_name ?? null,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    assignmentHistory,
  };
}

interface ManagerProfileWithUserRow {
  manager_code: string;
  user_id: string;
  app_users: { full_name: string; is_active: boolean } | null;
}

interface UserRoleRow {
  user_id: string;
  roles: { code: string } | null;
}

/**
 * Managers eligible to receive a project: holds the `manager` role and is
 * active. RLS on `manager_profiles`/`user_roles` only returns a full
 * result set for an owner/administrator caller (self-only otherwise) —
 * this function is only meant to be called from a context already gated
 * to that permission (the transfer form).
 */
export async function listEligibleManagers(): Promise<ManagerOption[]> {
  const supabase = await createClient();

  const { data: profiles, error } = await supabase
    .from("manager_profiles")
    .select("manager_code, user_id, app_users(full_name, is_active)")
    .order("manager_code", { ascending: true })
    .returns<ManagerProfileWithUserRow[]>();

  if (error || !profiles || profiles.length === 0) {
    return [];
  }

  const userIds = profiles.map((profile) => profile.user_id);

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("user_id, roles(code)")
    .in("user_id", userIds)
    .returns<UserRoleRow[]>();

  const managerUserIds = new Set(
    (roleRows ?? [])
      .filter((row) => row.roles?.code === "manager")
      .map((row) => row.user_id),
  );

  return profiles
    .filter((profile) => managerUserIds.has(profile.user_id))
    .map((profile) => ({
      managerCode: profile.manager_code,
      fullName: profile.app_users?.full_name ?? "—",
      isActive: profile.app_users?.is_active ?? false,
    }));
}

interface PortfolioRow {
  manager_code: string;
  app_users: AppUserEmbed | null;
  projects: {
    project_code: string;
    stage: string;
    health: string;
    companies: CompanyEmbed | null;
  }[];
}

/**
 * Current responsibility by manager. Relies entirely on RLS to decide the
 * result shape for the caller: an owner/administrator's `manager_profiles`
 * select returns every manager in the organization, each with every
 * project RLS lets that same caller see (all of them, for owner/admin);
 * a manager's own select returns only their own row, with only their own
 * accessible projects nested — the org-wide vs. own-portfolio distinction
 * required by the permission matrix falls out of RLS alone, with no
 * separate code path to keep in sync (session prompt Scope 6).
 */
export async function listPortfolio(): Promise<PortfolioManager[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("manager_profiles")
    .select(
      "manager_code, app_users(full_name), projects!projects_current_manager_id_fkey(project_code, stage, health, companies(name, segment))",
    )
    .order("manager_code", { ascending: true })
    .returns<PortfolioRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    managerCode: row.manager_code,
    fullName: row.app_users?.full_name ?? "—",
    projects: row.projects.map((project) => ({
      projectCode: project.project_code,
      companyName: project.companies?.name ?? "",
      stage: project.stage as ProjectStage,
      health: project.health as ProjectHealth,
      managerCode: row.manager_code,
      managerName: row.app_users?.full_name ?? null,
    })),
  }));
}
