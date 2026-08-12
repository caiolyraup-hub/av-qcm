import { createClient } from "@/lib/supabase/server";
import type {
  AssignableProject,
  AssignableUser,
  TaskListItem,
  TaskStatus,
} from "@/types/tasks";

/**
 * Read-only task queries. Same conventions as
 * `src/server/projects/queries.ts`: authenticated server client only,
 * every result is exactly what RLS already scopes for the caller — no
 * additional filter duplicated or accidentally diverging from it.
 */

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  due_date: string | null;
  due_time: string | null;
  responsible_user_id: string | null;
  archived_at: string | null;
  created_at: string;
  app_users: { full_name: string } | null;
  projects: {
    project_code: string;
    companies: { name: string } | null;
  } | null;
}

function mapTaskRow(row: TaskRow): TaskListItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status as TaskStatus,
    dueDate: row.due_date,
    dueTime: row.due_time,
    responsibleUserId: row.responsible_user_id,
    responsibleName: row.app_users?.full_name ?? null,
    projectCode: row.projects?.project_code ?? null,
    companyName: row.projects?.companies?.name ?? null,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
  };
}

const TASK_SELECT =
  "id, title, description, status, due_date, due_time, responsible_user_id, archived_at, created_at, app_users!tasks_responsible_user_id_fkey(full_name), projects(project_code, companies(name))";

/**
 * Lists tasks visible to the current user (RLS-scoped). Archived tasks are
 * excluded by default — an honest "active work" view, not a demo of every
 * row ever created.
 */
export async function listAccessibleTasks(
  includeArchived = false,
): Promise<TaskListItem[]> {
  const supabase = await createClient();

  let query = supabase
    .from("tasks")
    .select(TASK_SELECT)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (!includeArchived) {
    query = query.is("archived_at", null);
  }

  const { data, error } = await query.returns<TaskRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map(mapTaskRow);
}

/**
 * Tasks due "today" in the fixed operational timezone (docs/DOMAIN.md
 * seção 11: `America/Maceio`, never the server/CI machine's local
 * timezone) — computed here with `Intl.DateTimeFormat`, not `new
 * Date().toISOString()`, which would silently use UTC/server time.
 */
export function todayInOperationalTimezone(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Maceio",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

export async function listTasksDueToday(): Promise<TaskListItem[]> {
  const supabase = await createClient();
  const today = todayInOperationalTimezone();

  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_SELECT)
    .is("archived_at", null)
    .eq("due_date", today)
    .not("status", "in", "(concluida,cancelada)")
    .order("due_time", { ascending: true, nullsFirst: false })
    .returns<TaskRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map(mapTaskRow);
}

interface AppUserRow {
  id: string;
  full_name: string;
}

/**
 * Same-organization active users, for the responsible-person dropdown.
 * RLS on `app_users` already restricts this to callers holding a
 * recognized role (Day 5, Session 2) — consistent with who is allowed to
 * reach the task creation form at all.
 */
export async function listAssignableUsers(): Promise<AssignableUser[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("app_users")
    .select("id, full_name")
    .eq("is_active", true)
    .order("full_name", { ascending: true })
    .returns<AppUserRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({ id: row.id, fullName: row.full_name }));
}

interface ProjectRow {
  project_code: string;
  companies: { name: string } | null;
}

/**
 * Projects the current user can manage, for the "vincular a projeto"
 * dropdown — reuses the same RLS scope `create_task` itself checks, so a
 * project offered here is always one the RPC will actually accept.
 */
export async function listAssignableProjects(): Promise<AssignableProject[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("projects")
    .select("project_code, companies(name)")
    .order("created_at", { ascending: false })
    .returns<ProjectRow[]>();

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    projectCode: row.project_code,
    companyName: row.companies?.name ?? "",
  }));
}
