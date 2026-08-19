import { createClient } from "@/lib/supabase/server";
import {
  GOOGLE_FORM_MIME_TYPE,
  getDriveFormFile,
  getForm,
  isGoogleFormsApiError,
  type DriveFormFileMetadata,
  type FormSnapshot,
} from "./formsAdapter";
import { obtainDriveAccessToken } from "./connection";
import type { GoogleFormRow } from "./formsProvisioning";

/**
 * Read-only drift detection: compares a stored Form mapping against the
 * real Form/Drive file and records what was observed — never renames,
 * moves, republishes, unpublishes, recreates, or rewrites questions
 * (session requirement). A Form that drifted from `active_unpublished`
 * stays that way until an explicit future recovery decision, never
 * auto-corrected here.
 */

export type FormDriftStatus =
  "in_sync" | "drift_detected" | "missing" | "error";

export interface FormDriftCheck {
  mappingId: string;
  status: FormDriftStatus;
  issues: string[];
  errorCategory: string | null;
  observedTitle: string | null;
  observedDriveFileName: string | null;
  observedPublishState: string | null;
}

/** One Form's drift check — always read-only (`forms.get` + Drive `files.get`), never a mutation. */
export async function checkFormDrift(
  accessToken: string,
  row: GoogleFormRow,
  expectedParentExternalId: string | null,
): Promise<FormDriftCheck> {
  if (!row.external_form_id || !row.external_drive_file_id) {
    return {
      mappingId: row.id,
      status: "error",
      issues: [],
      errorCategory: "missing_external_id",
      observedTitle: null,
      observedDriveFileName: null,
      observedPublishState: null,
    };
  }

  let form: FormSnapshot;
  try {
    form = await getForm(accessToken, row.external_form_id);
  } catch (error) {
    if (isGoogleFormsApiError(error) && error.category === "not_found") {
      return {
        mappingId: row.id,
        status: "missing",
        issues: [],
        errorCategory: "form_missing",
        observedTitle: null,
        observedDriveFileName: null,
        observedPublishState: null,
      };
    }
    const category = isGoogleFormsApiError(error) ? error.category : "unknown";
    return {
      mappingId: row.id,
      status: "error",
      issues: [],
      errorCategory: category,
      observedTitle: null,
      observedDriveFileName: null,
      observedPublishState: null,
    };
  }

  let driveFile: DriveFormFileMetadata;
  try {
    driveFile = await getDriveFormFile(accessToken, row.external_drive_file_id);
  } catch (error) {
    if (isGoogleFormsApiError(error) && error.category === "not_found") {
      return {
        mappingId: row.id,
        status: "missing",
        issues: [],
        errorCategory: "drive_file_missing",
        observedTitle: form.title,
        observedDriveFileName: null,
        observedPublishState: form.publishState,
      };
    }
    const category = isGoogleFormsApiError(error) ? error.category : "unknown";
    return {
      mappingId: row.id,
      status: "error",
      issues: [],
      errorCategory: category,
      observedTitle: form.title,
      observedDriveFileName: null,
      observedPublishState: form.publishState,
    };
  }

  if (driveFile.trashed) {
    return {
      mappingId: row.id,
      status: "missing",
      issues: [],
      errorCategory: "trashed",
      observedTitle: form.title,
      observedDriveFileName: driveFile.name,
      observedPublishState: form.publishState,
    };
  }

  const issues: string[] = [];
  if (driveFile.mimeType !== GOOGLE_FORM_MIME_TYPE)
    issues.push("wrong_mime_type");
  if (driveFile.appProperties.avQcmFormMarker !== row.application_marker)
    issues.push("marker_mismatch");
  if (
    expectedParentExternalId &&
    !driveFile.parents.includes(expectedParentExternalId)
  )
    issues.push("wrong_parent");
  if (
    driveFile.name !==
    (row.actual_last_known_drive_file_name ?? row.expected_drive_file_name)
  )
    issues.push("unexpected_drive_file_name");
  if (form.title !== row.approved_title) issues.push("unexpected_title");
  if (form.publishState === "published") issues.push("unexpectedly_published");

  return {
    mappingId: row.id,
    status: issues.length === 0 ? "in_sync" : "drift_detected",
    issues,
    errorCategory: null,
    observedTitle: form.title,
    observedDriveFileName: driveFile.name,
    observedPublishState: form.publishState,
  };
}

export type RunFormsDriftScanResult =
  | { outcome: "success"; checks: FormDriftCheck[] }
  | { outcome: "error"; category: string };

/**
 * Verifies every non-archived Form mapping for a connection, in one
 * pass, and persists only the safe result of each check
 * (`record_google_form_verification`). Used by both `npm run
 * verify:forms` (via the app layer) and a future "Verificar formulário"
 * button — always read-only against Google.
 */
export async function runFormsDriftScanForConnection(
  connectionId: string,
): Promise<RunFormsDriftScanResult> {
  const tokenResult = await obtainDriveAccessToken(connectionId);
  if (tokenResult.outcome === "error") {
    return { outcome: "error", category: tokenResult.category };
  }

  const supabase = await createClient();
  const { data: forms, error: formsError } = await supabase
    .from("google_forms")
    .select("*")
    .eq("google_connection_id", connectionId)
    .neq("provisioning_state", "archived")
    .returns<GoogleFormRow[]>();

  if (formsError || !forms) {
    return { outcome: "error", category: "load_failed" };
  }

  const { data: folders } = await supabase
    .from("google_drive_folders")
    .select("id, external_folder_id")
    .eq("google_connection_id", connectionId)
    .returns<{ id: string; external_folder_id: string | null }[]>();
  const folderExternalIdById = new Map(
    (folders ?? []).map((folder) => [folder.id, folder.external_folder_id]),
  );

  const checks: FormDriftCheck[] = [];

  for (const row of forms) {
    const expectedParentExternalId =
      folderExternalIdById.get(row.destination_folder_mapping_id) ?? null;
    const check = await checkFormDrift(
      tokenResult.accessToken,
      row,
      expectedParentExternalId,
    );
    checks.push(check);

    await supabase.rpc("record_google_form_verification", {
      p_id: row.id,
      p_status: check.status,
      ...(check.observedDriveFileName
        ? { p_actual_drive_file_name: check.observedDriveFileName }
        : {}),
      ...(check.observedPublishState
        ? { p_publish_state: check.observedPublishState }
        : {}),
      ...(check.errorCategory ? { p_error_category: check.errorCategory } : {}),
    });
  }

  return { outcome: "success", checks };
}
