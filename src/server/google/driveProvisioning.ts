import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { obtainDriveAccessToken } from "./connection";
import {
  createDriveFolder,
  findDriveFolderByMarker,
  getDriveFolder,
  generateDriveFolderIds,
  isDriveApiError,
  withDriveRetry,
  type DriveFolderMetadata,
} from "./driveAdapter";
import {
  buildProjectFolderPlan,
  flattenFolderPlan,
  type DriveFolderKind,
  type FolderPlanNode,
} from "./driveStructure";

export type GoogleDriveFolderRow =
  Database["public"]["Tables"]["google_drive_folders"]["Row"];

/**
 * Orchestrates the idempotent multi-step Drive folder provisioning flow
 * (reserve → generateIds already resolved before reserve → create →
 * verify → finalize), one project tree at a time, parent before child.
 * The access token this module obtains is never persisted — it lives
 * only in a local variable for the duration of this call.
 */

export type GoogleDriveProvisioningErrorCategory =
  | "not_configured"
  | "no_connection"
  | "revoked"
  | "parent_not_ready"
  | "reservation_in_progress"
  | "ambiguous_mapping"
  | "verification_failed"
  | "duplicate_marker"
  | "network_error"
  | "provider_error"
  | "unknown";

export type ProvisionFolderResult =
  | { outcome: "active"; row: GoogleDriveFolderRow }
  | {
      outcome: "error";
      category: GoogleDriveProvisioningErrorCategory;
      folderKind: DriveFolderKind;
    };

export type ProvisionProjectTreeResult =
  | { outcome: "success"; folders: GoogleDriveFolderRow[] }
  | {
      outcome: "error";
      category: GoogleDriveProvisioningErrorCategory;
      folderKind: DriveFolderKind;
      foldersCreatedSoFar: GoogleDriveFolderRow[];
    };

function mapDriveErrorToCategory(
  error: unknown,
): GoogleDriveProvisioningErrorCategory {
  if (isDriveApiError(error)) {
    if (error.category === "unauthorized" || error.category === "forbidden")
      return "revoked";
    if (error.category === "network" || error.category === "timeout")
      return "network_error";
    return "provider_error";
  }
  return "unknown";
}

async function selectExistingLogicalRow(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ctx: {
    organizationId: string;
    connectionId: string;
    projectId: string | null;
    folderKind: DriveFolderKind;
    parentMappingId: string | null;
  },
): Promise<GoogleDriveFolderRow | null> {
  let query = supabase
    .from("google_drive_folders")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .eq("folder_kind", ctx.folderKind);

  if (ctx.folderKind === "root") {
    query = query.eq("google_connection_id", ctx.connectionId);
  } else if (ctx.folderKind === "project_root") {
    query = query.eq("project_id", ctx.projectId ?? "");
  } else {
    query = query.eq("parent_mapping_id", ctx.parentMappingId ?? "");
  }

  const { data } = await query.maybeSingle<GoogleDriveFolderRow>();
  return data ?? null;
}

function verifyCreatedFolder(
  folder: DriveFolderMetadata,
  reserved: GoogleDriveFolderRow,
  parentExternalId: string | null,
):
  { ok: true } | { ok: false; category: GoogleDriveProvisioningErrorCategory } {
  if (folder.id !== reserved.external_folder_id)
    return { ok: false, category: "verification_failed" };
  if (folder.mimeType !== "application/vnd.google-apps.folder")
    return { ok: false, category: "verification_failed" };
  if (folder.trashed) return { ok: false, category: "verification_failed" };
  if (folder.appProperties.avQcmMarker !== reserved.application_marker)
    return { ok: false, category: "verification_failed" };
  if (parentExternalId && !folder.parents.includes(parentExternalId))
    return { ok: false, category: "verification_failed" };
  return { ok: true };
}

/**
 * A create response was lost to a network failure/timeout that may or
 * may not have reached Google. Recovers by looking up the exact
 * pre-generated ID first (cheapest, most direct), then falling back to
 * the opaque marker search — never creates a second folder to "be safe".
 */
async function recoverAmbiguousCreate(
  accessToken: string,
  reserved: GoogleDriveFolderRow,
  parentExternalId: string | null,
): Promise<
  | { outcome: "active"; folder: DriveFolderMetadata }
  | { outcome: "error"; category: GoogleDriveProvisioningErrorCategory }
> {
  try {
    const folder = await getDriveFolder(
      accessToken,
      reserved.external_folder_id!,
    );
    const verification = verifyCreatedFolder(
      folder,
      reserved,
      parentExternalId,
    );
    if (verification.ok) return { outcome: "active", folder };
  } catch {
    // Falls through to marker search — a 404 here is expected if the create never reached Google.
  }

  try {
    const markerResult = await findDriveFolderByMarker(
      accessToken,
      reserved.application_marker,
    );
    if (markerResult.outcome === "found") {
      const verification = verifyCreatedFolder(
        markerResult.folder,
        reserved,
        parentExternalId,
      );
      return verification.ok
        ? { outcome: "active", folder: markerResult.folder }
        : { outcome: "error", category: "verification_failed" };
    }
    if (markerResult.outcome === "ambiguous") {
      return { outcome: "error", category: "duplicate_marker" };
    }
  } catch {
    // Neither lookup resolved it — treated as a genuine (retryable later) failure below.
  }

  return { outcome: "error", category: "network_error" };
}

async function finalizeAttempt(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  operationId: string,
  result: "active" | "error" | "ambiguous" | "missing",
  folder: DriveFolderMetadata | null,
  errorCategory: string | null,
): Promise<GoogleDriveFolderRow | null> {
  const { data } = await supabase.rpc("finalize_google_drive_folder_attempt", {
    p_id: id,
    p_operation_id: operationId,
    p_result: result,
    ...(folder ? { p_actual_name: folder.name } : {}),
    ...(folder?.createdTime
      ? { p_external_created_at: folder.createdTime }
      : {}),
    ...(folder?.modifiedTime
      ? { p_external_modified_at: folder.modifiedTime }
      : {}),
    ...(errorCategory ? { p_error_category: errorCategory } : {}),
  });
  return data ?? null;
}

async function ensureFolder(
  supabase: Awaited<ReturnType<typeof createClient>>,
  accessToken: string,
  ctx: {
    organizationId: string;
    connectionId: string;
    projectId: string | null;
    folderKind: DriveFolderKind;
    parentMappingId: string | null;
    parentExternalId: string | null;
    expectedName: string;
  },
): Promise<ProvisionFolderResult> {
  const existing = await selectExistingLogicalRow(supabase, ctx);
  if (existing?.provisioning_state === "active") {
    return { outcome: "active", row: existing };
  }

  if (ctx.folderKind !== "root" && !ctx.parentExternalId) {
    return {
      outcome: "error",
      category: "parent_not_ready",
      folderKind: ctx.folderKind,
    };
  }

  const operationId = randomUUID();
  const marker = `av-qcm-drive:${randomUUID()}`;

  let externalId: string;
  try {
    const generated = await withDriveRetry(() =>
      generateDriveFolderIds(accessToken, 1),
    );
    externalId = generated.ids[0];
  } catch (error) {
    return {
      outcome: "error",
      category: mapDriveErrorToCategory(error),
      folderKind: ctx.folderKind,
    };
  }

  const { data: reserved, error: reserveError } = await supabase.rpc(
    "reserve_google_drive_folder",
    {
      p_google_connection_id: ctx.connectionId,
      p_folder_kind: ctx.folderKind,
      p_expected_name: ctx.expectedName,
      p_external_folder_id: externalId,
      p_application_marker: marker,
      p_operation_id: operationId,
      ...(ctx.projectId ? { p_project_id: ctx.projectId } : {}),
      ...(ctx.parentMappingId
        ? { p_parent_mapping_id: ctx.parentMappingId }
        : {}),
    },
  );

  if (reserveError || !reserved) {
    const message = reserveError?.message ?? "";
    if (message.includes("já está em andamento")) {
      return {
        outcome: "error",
        category: "reservation_in_progress",
        folderKind: ctx.folderKind,
      };
    }
    if (message.includes("ambíguo")) {
      return {
        outcome: "error",
        category: "ambiguous_mapping",
        folderKind: ctx.folderKind,
      };
    }
    return {
      outcome: "error",
      category: "unknown",
      folderKind: ctx.folderKind,
    };
  }

  if (reserved.provisioning_state === "active") {
    return { outcome: "active", row: reserved };
  }

  try {
    const created = await withDriveRetry(() =>
      createDriveFolder(accessToken, {
        id: reserved.external_folder_id!,
        name: reserved.expected_name,
        parentId: ctx.folderKind === "root" ? null : ctx.parentExternalId,
        appProperties: {
          avQcmMarker: reserved.application_marker,
          avQcmFolderKind: ctx.folderKind,
          avQcmSchemaVersion: "1",
        },
      }),
    );

    const verification = verifyCreatedFolder(
      created,
      reserved,
      ctx.folderKind === "root" ? null : ctx.parentExternalId,
    );
    if (!verification.ok) {
      await finalizeAttempt(
        supabase,
        reserved.id,
        operationId,
        "ambiguous",
        null,
        verification.category,
      );
      return {
        outcome: "error",
        category: verification.category,
        folderKind: ctx.folderKind,
      };
    }

    await finalizeAttempt(
      supabase,
      reserved.id,
      operationId,
      "active",
      created,
      null,
    );
    return {
      outcome: "active",
      row: {
        ...reserved,
        provisioning_state: "active",
        actual_last_known_name: created.name,
      },
    };
  } catch (error) {
    const recovery = await recoverAmbiguousCreate(
      accessToken,
      reserved,
      ctx.folderKind === "root" ? null : ctx.parentExternalId,
    );

    if (recovery.outcome === "active") {
      await finalizeAttempt(
        supabase,
        reserved.id,
        operationId,
        "active",
        recovery.folder,
        null,
      );
      return {
        outcome: "active",
        row: {
          ...reserved,
          provisioning_state: "active",
          actual_last_known_name: recovery.folder.name,
        },
      };
    }

    const finalState =
      recovery.category === "duplicate_marker" ||
      recovery.category === "verification_failed"
        ? "ambiguous"
        : "error";
    await finalizeAttempt(
      supabase,
      reserved.id,
      operationId,
      finalState,
      null,
      recovery.category,
    );
    return {
      outcome: "error",
      category: recovery.category ?? mapDriveErrorToCategory(error),
      folderKind: ctx.folderKind,
    };
  }
}

/**
 * Provisions (or resumes/returns) the full approved tree for one real
 * project: root → Clientes → [código] — [empresa] → seven subfolders, in
 * that order — a child is never attempted before its parent is `active`.
 * Repeating this call is always safe: every already-active folder is
 * returned as-is, nothing is recreated.
 */
export async function provisionProjectFolderTree(params: {
  organizationId: string;
  connectionId: string;
  projectId: string;
  projectCode: string;
  companyName: string;
}): Promise<ProvisionProjectTreeResult> {
  const tokenResult = await obtainDriveAccessToken(params.connectionId);
  if (tokenResult.outcome === "error") {
    const category: GoogleDriveProvisioningErrorCategory =
      tokenResult.category === "not_configured"
        ? "not_configured"
        : tokenResult.category === "no_connection"
          ? "no_connection"
          : tokenResult.category === "revoked"
            ? "revoked"
            : tokenResult.category === "network_error"
              ? "network_error"
              : "provider_error";
    return {
      outcome: "error",
      category,
      folderKind: "root",
      foldersCreatedSoFar: [],
    };
  }

  const supabase = await createClient();
  const plan = buildProjectFolderPlan(params.projectCode, params.companyName);
  const orderedNodes = flattenFolderPlan(plan);

  const rowsByKind = new Map<DriveFolderKind, GoogleDriveFolderRow>();
  const created: GoogleDriveFolderRow[] = [];

  for (const node of orderedNodes) {
    const parentKind = parentKindOf(node.kind);
    const parentRow = parentKind ? (rowsByKind.get(parentKind) ?? null) : null;

    const result = await ensureFolder(supabase, tokenResult.accessToken, {
      organizationId: params.organizationId,
      connectionId: params.connectionId,
      projectId:
        node.kind === "root" || node.kind === "client_collection"
          ? null
          : params.projectId,
      folderKind: node.kind,
      parentMappingId: parentRow?.id ?? null,
      parentExternalId: parentRow?.external_folder_id ?? null,
      expectedName: node.name,
    });

    if (result.outcome === "error") {
      return {
        outcome: "error",
        category: result.category,
        folderKind: result.folderKind,
        foldersCreatedSoFar: created,
      };
    }

    rowsByKind.set(node.kind, result.row);
    created.push(result.row);
  }

  return { outcome: "success", folders: created };
}

function parentKindOf(kind: DriveFolderKind): DriveFolderKind | null {
  if (kind === "root") return null;
  if (kind === "client_collection") return "root";
  if (kind === "project_root") return "client_collection";
  return "project_root";
}

/** Read-only preview — the exact plan Caio must confirm before any real mutation, with each node's current known state (if a mapping already exists). */
export async function previewProjectFolderPlan(params: {
  connectionId: string;
  organizationId: string;
  projectId: string;
  projectCode: string;
  companyName: string;
}): Promise<{ node: FolderPlanNode; existing: GoogleDriveFolderRow | null }[]> {
  const supabase = await createClient();
  const plan = buildProjectFolderPlan(params.projectCode, params.companyName);
  const orderedNodes = flattenFolderPlan(plan);

  const preview: {
    node: FolderPlanNode;
    existing: GoogleDriveFolderRow | null;
  }[] = [];
  const rowsByKind = new Map<DriveFolderKind, GoogleDriveFolderRow>();

  for (const node of orderedNodes) {
    const parentKind = parentKindOf(node.kind);
    const parentRow = parentKind ? (rowsByKind.get(parentKind) ?? null) : null;

    const existing = await selectExistingLogicalRow(supabase, {
      organizationId: params.organizationId,
      connectionId: params.connectionId,
      projectId:
        node.kind === "root" || node.kind === "client_collection"
          ? null
          : params.projectId,
      folderKind: node.kind,
      parentMappingId: parentRow?.id ?? null,
    });

    if (existing) rowsByKind.set(node.kind, existing);
    preview.push({ node, existing });
  }

  return preview;
}
