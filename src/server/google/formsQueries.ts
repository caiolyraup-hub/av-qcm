import { createClient } from "@/lib/supabase/server";
import type { GoogleFormRow } from "./formsProvisioning";

/**
 * Read-only Form mapping queries for the UI. Same convention as
 * `src/server/google/driveQueries.ts`: authenticated server client only,
 * RLS (`google_forms_select_owner_or_admin`) already scopes results to
 * the caller's organization and to owner/administrator.
 */

export interface GoogleFormsHealthSummary {
  activeUnpublished: number;
  inProgress: number;
  error: number;
  ambiguousOrDrifted: number;
  missing: number;
}

export async function getGoogleFormsHealthSummary(
  connectionId: string,
): Promise<GoogleFormsHealthSummary> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("google_forms")
    .select("provisioning_state")
    .eq("google_connection_id", connectionId)
    .neq("provisioning_state", "archived");

  const summary: GoogleFormsHealthSummary = {
    activeUnpublished: 0,
    inProgress: 0,
    error: 0,
    ambiguousOrDrifted: 0,
    missing: 0,
  };

  for (const row of data ?? []) {
    if (row.provisioning_state === "active_unpublished")
      summary.activeUnpublished += 1;
    else if (
      [
        "reserved",
        "creating",
        "created_unverified",
        "configuring",
        "moving",
      ].includes(row.provisioning_state)
    )
      summary.inProgress += 1;
    else if (row.provisioning_state === "error") summary.error += 1;
    else if (["ambiguous", "drifted"].includes(row.provisioning_state))
      summary.ambiguousOrDrifted += 1;
    else if (row.provisioning_state === "missing") summary.missing += 1;
  }

  return summary;
}

/** Every non-archived Form mapping for a connection — used by `npm run verify:forms` and the admin screen. */
export async function listGoogleFormsForConnection(
  connectionId: string,
): Promise<GoogleFormRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("google_forms")
    .select("*")
    .eq("google_connection_id", connectionId)
    .neq("provisioning_state", "archived")
    .order("created_at", { ascending: true })
    .returns<GoogleFormRow[]>();

  if (error || !data) return [];
  return data;
}

export interface ProjectForFormProvisioning {
  id: string;
  projectCode: string;
  companyName: string;
  onboardingFolderMappingId: string;
  onboardingFolderExternalId: string;
}

/**
 * Resolves a project code into the data the Forms provisioning preview
 * needs: the project itself and its already-active "01 — Onboarding"
 * Drive folder mapping. Returns `null` when the project doesn't exist in
 * this organization or the onboarding folder isn't active yet — the
 * caller renders the appropriate blocked state instead of guessing.
 */
export async function resolveProjectForFormProvisioning(
  projectCode: string,
  connectionId: string,
): Promise<ProjectForFormProvisioning | null> {
  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("id, project_code, companies(name)")
    .eq("project_code", projectCode)
    .maybeSingle<{
      id: string;
      project_code: string;
      companies: { name: string } | null;
    }>();

  if (!project || !project.companies) return null;

  const { data: folder } = await supabase
    .from("google_drive_folders")
    .select("id, external_folder_id")
    .eq("project_id", project.id)
    .eq("google_connection_id", connectionId)
    .eq("folder_kind", "onboarding")
    .eq("provisioning_state", "active")
    .maybeSingle<{ id: string; external_folder_id: string | null }>();

  if (!folder || !folder.external_folder_id) return null;

  return {
    id: project.id,
    projectCode: project.project_code,
    companyName: project.companies.name,
    onboardingFolderMappingId: folder.id,
    onboardingFolderExternalId: folder.external_folder_id,
  };
}

/** The existing mapping for one project (if any) — used to render "already provisioned" state without triggering a new reservation. */
export async function getGoogleFormForProject(
  projectId: string,
): Promise<GoogleFormRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("google_forms")
    .select("*")
    .eq("project_id", projectId)
    .eq("form_kind", "onboarding")
    .maybeSingle<GoogleFormRow>();

  return data ?? null;
}
