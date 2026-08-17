import { createClient } from "@/lib/supabase/server";
import {
  DRIVE_FOLDER_MIME_TYPE,
  getDriveFolder,
  isDriveApiError,
  type DriveFolderMetadata,
} from "./driveAdapter";
import { obtainDriveAccessToken } from "./connection";
import type { GoogleDriveFolderRow } from "./driveProvisioning";

/**
 * Read-only drift detection: compares a stored mapping against the real
 * Drive folder and records what was observed — never renames, moves,
 * recreates, untrashes, or deletes anything (session requirement). A
 * folder that drifted from `active` to `missing`/`error` stays that way
 * until an explicit future recovery action, never auto-corrected here.
 */

export type FolderDriftStatus =
  "in_sync" | "drift_detected" | "missing" | "error";

export interface FolderDriftCheck {
  mappingId: string;
  status: FolderDriftStatus;
  issues: string[];
  errorCategory: string | null;
  observedName: string | null;
}

const DRIFT_ISSUE_LABELS: Record<string, string> = {
  wrong_mime_type: "Tipo de item diferente de pasta",
  marker_mismatch: "Marcador de aplicativo não confere",
  wrong_parent: "Pasta-mãe diferente da esperada",
  unexpected_name: "Nome atual diferente do nome esperado",
};

export function describeDriftIssue(issue: string): string {
  return DRIFT_ISSUE_LABELS[issue] ?? issue;
}

/** One folder's drift check — always a single read-only `files.get`, never a mutation. */
export async function checkFolderDrift(
  accessToken: string,
  row: GoogleDriveFolderRow,
  expectedParentExternalId: string | null,
): Promise<FolderDriftCheck> {
  if (!row.external_folder_id) {
    return {
      mappingId: row.id,
      status: "error",
      issues: [],
      errorCategory: "missing_external_id",
      observedName: null,
    };
  }

  let folder: DriveFolderMetadata;
  try {
    folder = await getDriveFolder(accessToken, row.external_folder_id);
  } catch (error) {
    if (isDriveApiError(error) && error.category === "not_found") {
      return {
        mappingId: row.id,
        status: "missing",
        issues: [],
        errorCategory: "not_found",
        observedName: null,
      };
    }
    const category = isDriveApiError(error) ? error.category : "unknown";
    return {
      mappingId: row.id,
      status: "error",
      issues: [],
      errorCategory: category,
      observedName: null,
    };
  }

  if (folder.trashed) {
    return {
      mappingId: row.id,
      status: "missing",
      issues: [],
      errorCategory: "trashed",
      observedName: folder.name,
    };
  }

  const issues: string[] = [];
  if (folder.mimeType !== DRIVE_FOLDER_MIME_TYPE)
    issues.push("wrong_mime_type");
  if (folder.appProperties.avQcmMarker !== row.application_marker)
    issues.push("marker_mismatch");
  if (
    expectedParentExternalId &&
    !folder.parents.includes(expectedParentExternalId)
  )
    issues.push("wrong_parent");
  if (folder.name !== row.expected_name) issues.push("unexpected_name");

  return {
    mappingId: row.id,
    status: issues.length === 0 ? "in_sync" : "drift_detected",
    issues,
    errorCategory: null,
    observedName: folder.name,
  };
}

export type RunDriftScanResult =
  | { outcome: "success"; checks: FolderDriftCheck[] }
  | { outcome: "error"; category: string };

/**
 * Verifies every non-archived mapping for a connection, in one pass, and
 * persists only the safe result of each check (`record_google_drive_folder_verification`).
 * Used by both `npm run verify:drive` (via the app layer) and a future
 * "Verificar árvore" button — always read-only against Drive.
 */
export async function runDriftScanForConnection(
  connectionId: string,
): Promise<RunDriftScanResult> {
  const tokenResult = await obtainDriveAccessToken(connectionId);
  if (tokenResult.outcome === "error") {
    return { outcome: "error", category: tokenResult.category };
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("google_drive_folders")
    .select("*")
    .eq("google_connection_id", connectionId)
    .neq("provisioning_state", "archived")
    .returns<GoogleDriveFolderRow[]>();

  if (error || !rows) {
    return { outcome: "error", category: "load_failed" };
  }

  const rowsById = new Map(rows.map((row) => [row.id, row]));
  const checks: FolderDriftCheck[] = [];

  for (const row of rows) {
    const parentExternalId = row.parent_mapping_id
      ? (rowsById.get(row.parent_mapping_id)?.external_folder_id ?? null)
      : null;
    const check = await checkFolderDrift(
      tokenResult.accessToken,
      row,
      parentExternalId,
    );
    checks.push(check);

    await supabase.rpc("record_google_drive_folder_verification", {
      p_id: row.id,
      p_status: check.status,
      ...(check.observedName ? { p_actual_name: check.observedName } : {}),
      ...(check.errorCategory ? { p_error_category: check.errorCategory } : {}),
    });
  }

  return { outcome: "success", checks };
}
