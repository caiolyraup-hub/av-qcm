import { createClient } from "@/lib/supabase/server";
import type { GoogleDriveFolderRow } from "./driveProvisioning";

/**
 * Read-only Drive folder mapping queries for the UI. Same convention as
 * `src/server/google/queries.ts`: authenticated server client only, RLS
 * (`google_drive_folders_select_owner_or_admin`) already scopes results
 * to the caller's organization and to owner/administrator.
 */

export interface GoogleDriveHealthSummary {
  active: number;
  reservedOrProvisioning: number;
  error: number;
  ambiguous: number;
  missing: number;
}

export async function getGoogleDriveHealthSummary(
  connectionId: string,
): Promise<GoogleDriveHealthSummary> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("google_drive_folders")
    .select("provisioning_state")
    .eq("google_connection_id", connectionId)
    .neq("provisioning_state", "archived");

  const summary: GoogleDriveHealthSummary = {
    active: 0,
    reservedOrProvisioning: 0,
    error: 0,
    ambiguous: 0,
    missing: 0,
  };

  for (const row of data ?? []) {
    if (row.provisioning_state === "active") summary.active += 1;
    else if (
      row.provisioning_state === "reserved" ||
      row.provisioning_state === "provisioning"
    )
      summary.reservedOrProvisioning += 1;
    else if (row.provisioning_state === "error") summary.error += 1;
    else if (row.provisioning_state === "ambiguous") summary.ambiguous += 1;
    else if (row.provisioning_state === "missing") summary.missing += 1;
  }

  return summary;
}

/** Every mapping row belonging to one project's tree (project_root + its subfolders) — used to render the current state and the Drive link. */
export async function listGoogleDriveFoldersForProject(
  projectId: string,
): Promise<GoogleDriveFolderRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("google_drive_folders")
    .select("*")
    .eq("project_id", projectId)
    .neq("provisioning_state", "archived")
    .order("created_at", { ascending: true })
    .returns<GoogleDriveFolderRow[]>();

  if (error || !data) return [];
  return data;
}

export interface ProjectForProvisioning {
  id: string;
  projectCode: string;
  companyName: string;
}

/** Resolves a project code into id/company name before rendering the provisioning preview — RLS-scoped, never mutates. */
export async function resolveProjectForProvisioning(
  projectCode: string,
): Promise<ProjectForProvisioning | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("id, project_code, companies(name)")
    .eq("project_code", projectCode)
    .maybeSingle<{
      id: string;
      project_code: string;
      companies: { name: string } | null;
    }>();

  if (!data || !data.companies) return null;
  return {
    id: data.id,
    projectCode: data.project_code,
    companyName: data.companies.name,
  };
}

/** All non-archived mappings for a connection — used by `npm run verify:drive` and the drift scan. */
export async function listGoogleDriveFoldersForConnection(
  connectionId: string,
): Promise<GoogleDriveFolderRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("google_drive_folders")
    .select("*")
    .eq("google_connection_id", connectionId)
    .neq("provisioning_state", "archived")
    .order("created_at", { ascending: true })
    .returns<GoogleDriveFolderRow[]>();

  if (error || !data) return [];
  return data;
}
