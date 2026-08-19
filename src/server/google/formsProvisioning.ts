import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { obtainDriveAccessToken } from "./connection";
import {
  batchUpdateForm,
  createForm,
  findDriveFormByMarker,
  getDriveFormFile,
  getForm,
  isGoogleFormsApiError,
  updateDriveFormFile,
  type CreateItemRequest,
  type DriveFormFileMetadata,
  type FormSnapshot,
} from "./formsAdapter";
import {
  ONBOARDING_FORM_INTRO_NOTICE,
  ONBOARDING_FORM_QUESTIONS,
  ONBOARDING_FORM_SECTIONS,
  ONBOARDING_TEMPLATE_KEY,
  ONBOARDING_TEMPLATE_VERSION,
  buildOnboardingDriveFileName,
  buildOnboardingFormTitle,
  buildTemporaryFormDocumentName,
  computeOnboardingTemplateDigest,
  computeQuestionStructuralDigest,
  type FormQuestionTemplate,
} from "./formsStructure";

export type GoogleFormRow = Database["public"]["Tables"]["google_forms"]["Row"];

/**
 * Orchestrates the recoverable, multi-phase onboarding Form provisioning
 * saga (reserve → create → move+rename in Drive → populate content →
 * verify → finalize), one real project at a time. Deliberately more
 * granular than `driveProvisioning.ts`'s single-phase folder saga: a Form
 * needs three distinct real Google calls (`forms.create`, Drive
 * `files.update`, `forms.batchUpdate`), each individually resumable, and
 * Forms has no pre-generated application-controlled ID to retry against
 * (docs/GOOGLE_FORMS.md — the biggest structural difference from Drive
 * folder provisioning). The access token this module obtains is never
 * persisted — it lives only in a local variable for the duration of this
 * call.
 */

export type FormsProvisioningErrorCategory =
  | "not_configured"
  | "no_connection"
  | "revoked"
  | "folder_not_ready"
  | "reservation_in_progress"
  | "ambiguous_mapping"
  | "duplicate_marker"
  | "verification_failed"
  | "archived"
  | "network_error"
  | "provider_error"
  | "unknown";

export type ProvisionOnboardingFormResult =
  | { outcome: "active"; row: GoogleFormRow }
  | { outcome: "error"; category: FormsProvisioningErrorCategory };

function mapFormsErrorToCategory(
  error: unknown,
): FormsProvisioningErrorCategory {
  if (isGoogleFormsApiError(error)) {
    if (error.category === "unauthorized" || error.category === "forbidden")
      return "revoked";
    if (error.category === "network" || error.category === "timeout")
      return "network_error";
    return "provider_error";
  }
  return "unknown";
}

function mapReserveRpcError(
  message: string | null | undefined,
): FormsProvisioningErrorCategory {
  const text = message ?? "";
  if (text.includes("já está em andamento")) return "reservation_in_progress";
  if (text.includes("ambígu") || text.includes("diferença detectada"))
    return "ambiguous_mapping";
  if (text.includes("arquivado")) return "archived";
  if (text.includes("pasta de destino")) return "folder_not_ready";
  return "unknown";
}

interface PlannedItem {
  index: number;
  itemRequest: CreateItemRequest;
  itemKey: string | null;
  sectionKey: string;
}

/** Flat, ordered plan: one pageBreak per section followed by its questions — exactly the order `forms.batchUpdate` creates items in, and the same order used to reconcile `forms.get` items back to template keys. */
function buildItemPlan(): PlannedItem[] {
  const plan: PlannedItem[] = [];
  for (const section of ONBOARDING_FORM_SECTIONS) {
    plan.push({
      index: plan.length,
      itemRequest: {
        kind: "pageBreak",
        index: plan.length,
        title: section.title,
      },
      itemKey: null,
      sectionKey: section.key,
    });
    for (const question of ONBOARDING_FORM_QUESTIONS) {
      if (question.sectionKey !== section.key) continue;
      plan.push({
        index: plan.length,
        itemRequest: {
          kind:
            question.type === "multiple_choice"
              ? "multipleChoice"
              : question.type === "paragraph"
                ? "paragraph"
                : "shortAnswer",
          index: plan.length,
          title: question.title,
          helpText: question.helpText,
          required: question.required,
          options: question.options,
        },
        itemKey: question.key,
        sectionKey: section.key,
      });
    }
  }
  return plan;
}

async function transitionState(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  operationId: string,
  nextState: string,
  extra: {
    externalFormId?: string;
    externalDriveFileId?: string;
    actualDriveFileName?: string;
    lastKnownRevisionId?: string;
    errorCategory?: string;
  } = {},
): Promise<GoogleFormRow | null> {
  const { data } = await supabase.rpc("transition_google_form_state", {
    p_id: id,
    p_operation_id: operationId,
    p_next_state: nextState,
    ...(extra.externalFormId
      ? { p_external_form_id: extra.externalFormId }
      : {}),
    ...(extra.externalDriveFileId
      ? { p_external_drive_file_id: extra.externalDriveFileId }
      : {}),
    ...(extra.actualDriveFileName
      ? { p_actual_drive_file_name: extra.actualDriveFileName }
      : {}),
    ...(extra.lastKnownRevisionId
      ? { p_last_known_revision_id: extra.lastKnownRevisionId }
      : {}),
    ...(extra.errorCategory ? { p_error_category: extra.errorCategory } : {}),
  });
  return data ?? null;
}

/**
 * A `forms.create` response was lost to a network failure/timeout that
 * may or may not have reached Google. Unlike Drive folders, Forms has no
 * pre-generated ID to check directly — the unique temporary document name
 * (embedded in the opaque marker) is the only recovery path. Never
 * creates a second form to "be safe".
 */
async function recoverAmbiguousFormCreate(
  accessToken: string,
  marker: string,
): Promise<
  | { outcome: "found"; file: DriveFormFileMetadata }
  | { outcome: "none" }
  | { outcome: "ambiguous"; count: number }
> {
  const result = await findDriveFormByMarker(accessToken, marker);
  return result;
}

async function ensureFormCreated(
  supabase: Awaited<ReturnType<typeof createClient>>,
  accessToken: string,
  reserved: GoogleFormRow,
  operationId: string,
): Promise<
  | { outcome: "ok"; formId: string }
  | { outcome: "error"; category: FormsProvisioningErrorCategory }
> {
  if (reserved.external_form_id) {
    return { outcome: "ok", formId: reserved.external_form_id };
  }

  try {
    const created = await createForm(accessToken, {
      title: reserved.approved_title,
      documentTitle: reserved.temporary_document_name,
    });
    await transitionState(
      supabase,
      reserved.id,
      operationId,
      "created_unverified",
      {
        externalFormId: created.formId,
        externalDriveFileId: created.formId,
      },
    );
    return { outcome: "ok", formId: created.formId };
  } catch (error) {
    const recovery = await recoverAmbiguousFormCreate(
      accessToken,
      reserved.application_marker,
    );

    if (recovery.outcome === "found") {
      await transitionState(
        supabase,
        reserved.id,
        operationId,
        "created_unverified",
        {
          externalFormId: recovery.file.id,
          externalDriveFileId: recovery.file.id,
        },
      );
      return { outcome: "ok", formId: recovery.file.id };
    }

    const category: FormsProvisioningErrorCategory =
      recovery.outcome === "ambiguous"
        ? "duplicate_marker"
        : mapFormsErrorToCategory(error);
    await transitionState(supabase, reserved.id, operationId, "ambiguous", {
      errorCategory: category,
    });
    return { outcome: "error", category };
  }
}

async function ensureDrivePlacement(
  reserved: GoogleFormRow,
  accessToken: string,
  formId: string,
  destinationFolderExternalId: string,
): Promise<
  | { outcome: "ok"; file: DriveFormFileMetadata }
  | { outcome: "error"; category: FormsProvisioningErrorCategory }
> {
  try {
    const current = await getDriveFormFile(accessToken, formId);

    const alreadyCorrect =
      current.name === reserved.expected_drive_file_name &&
      current.appProperties.avQcmFormMarker === reserved.application_marker &&
      current.parents.includes(destinationFolderExternalId);

    if (alreadyCorrect) {
      return { outcome: "ok", file: current };
    }

    const previousParent =
      current.parents.length > 0 ? current.parents[0] : null;

    const updated = await updateDriveFormFile(accessToken, formId, {
      name: reserved.expected_drive_file_name,
      appProperties: {
        avQcmFormMarker: reserved.application_marker,
        avQcmFormKind: reserved.form_kind,
        avQcmTemplateKey: reserved.template_key,
        avQcmTemplateVersion: String(reserved.template_version),
      },
      addParentId: destinationFolderExternalId,
      removeParentId:
        previousParent && previousParent !== destinationFolderExternalId
          ? previousParent
          : null,
    });
    return { outcome: "ok", file: updated };
  } catch (error) {
    return { outcome: "error", category: mapFormsErrorToCategory(error) };
  }
}

interface ContentEnsureResult {
  outcome: "ok" | "conflict" | "error";
  category?: FormsProvisioningErrorCategory;
  revisionId: string | null;
}

async function ensureFormContent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  accessToken: string,
  reserved: GoogleFormRow,
  formId: string,
): Promise<ContentEnsureResult> {
  const plan = buildItemPlan();

  let snapshot: FormSnapshot;
  try {
    snapshot = await getForm(accessToken, formId);
  } catch (error) {
    return {
      outcome: "error",
      category: mapFormsErrorToCategory(error),
      revisionId: null,
    };
  }

  if (snapshot.items.length === 0) {
    try {
      const replies = await batchUpdateForm(accessToken, formId, {
        description: ONBOARDING_FORM_INTRO_NOTICE,
        itemRequests: plan.map((item) => item.itemRequest),
        requiredRevisionId: snapshot.revisionId ?? undefined,
      });
      await persistItemMappings(supabase, reserved.id, plan, replies);

      let latestRevisionId = snapshot.revisionId;
      try {
        const verifySnapshot = await getForm(accessToken, formId);
        latestRevisionId = verifySnapshot.revisionId;
      } catch {
        // Best-effort — the batchUpdate itself already succeeded.
      }
      return { outcome: "ok", revisionId: latestRevisionId };
    } catch (error) {
      return {
        outcome: "error",
        category: mapFormsErrorToCategory(error),
        revisionId: null,
      };
    }
  }

  if (snapshot.items.length === plan.length) {
    // A previous attempt's batchUpdate response was lost, but `forms.get`
    // shows the complete intended structure already applied — reconcile
    // and persist mappings instead of appending the question set again
    // (session requirement: never append the entire question set twice).
    const replies = snapshot.items.map((item) => ({
      itemId: item.itemId,
      questionId: item.questionId,
    }));
    await persistItemMappings(supabase, reserved.id, plan, replies);
    return { outcome: "ok", revisionId: snapshot.revisionId };
  }

  // Partial or conflicting structure — never automated further here.
  return { outcome: "conflict", revisionId: snapshot.revisionId };
}

async function persistItemMappings(
  supabase: Awaited<ReturnType<typeof createClient>>,
  formMappingId: string,
  plan: PlannedItem[],
  replies: readonly { itemId: string | null; questionId: string | null }[],
): Promise<void> {
  const questionsByKey = new Map<string, FormQuestionTemplate>(
    ONBOARDING_FORM_QUESTIONS.map((question) => [question.key, question]),
  );

  for (let i = 0; i < plan.length; i++) {
    const planned = plan[i];
    if (!planned.itemKey) continue; // page breaks are structural, not mapped items

    const question = questionsByKey.get(planned.itemKey);
    if (!question) continue;

    const reply = replies[i];

    await supabase.rpc("upsert_google_form_item_mapping", {
      p_google_form_mapping_id: formMappingId,
      p_item_key: question.key,
      p_section_key: question.sectionKey,
      p_item_type: question.type,
      p_expected_index: i,
      p_required: question.required,
      p_template_version: ONBOARDING_TEMPLATE_VERSION,
      p_structural_digest: computeQuestionStructuralDigest(question),
      ...(reply?.itemId ? { p_external_item_id: reply.itemId } : {}),
      ...(reply?.questionId
        ? { p_external_question_id: reply.questionId }
        : {}),
    });
  }
}

/**
 * Provisions (or resumes/returns) the one approved onboarding Form for
 * one real project. Repeating this call is always safe: an already
 * `active_unpublished` mapping is returned as-is, nothing is recreated —
 * proven by `tests/google-forms-app-layer.test.ts` ("orquestração de
 * provisionamento") and, against the real remote database with simulated
 * personas, by the "idempotência" checks in `scripts/rls-persona-check.sql`.
 */
export async function provisionOnboardingForm(params: {
  organizationId: string;
  connectionId: string;
  projectId: string;
  projectCode: string;
  companyName: string;
  destinationFolderMappingId: string;
  destinationFolderExternalId: string;
}): Promise<ProvisionOnboardingFormResult> {
  const tokenResult = await obtainDriveAccessToken(params.connectionId);
  if (tokenResult.outcome === "error") {
    const category: FormsProvisioningErrorCategory =
      tokenResult.category === "not_configured"
        ? "not_configured"
        : tokenResult.category === "no_connection"
          ? "no_connection"
          : tokenResult.category === "revoked"
            ? "revoked"
            : tokenResult.category === "network_error"
              ? "network_error"
              : "provider_error";
    return { outcome: "error", category };
  }

  const supabase = await createClient();
  const operationId = randomUUID();
  const marker = `av-qcm-forms:${randomUUID()}`;
  const approvedTitle = buildOnboardingFormTitle(
    params.projectCode,
    params.companyName,
  );
  const expectedDriveFileName = buildOnboardingDriveFileName(
    params.projectCode,
    params.companyName,
  );
  const temporaryDocumentName = buildTemporaryFormDocumentName(marker);

  const { data: reserved, error: reserveError } = await supabase.rpc(
    "reserve_google_form",
    {
      p_google_connection_id: params.connectionId,
      p_project_id: params.projectId,
      p_destination_folder_mapping_id: params.destinationFolderMappingId,
      p_template_key: ONBOARDING_TEMPLATE_KEY,
      p_template_version: ONBOARDING_TEMPLATE_VERSION,
      p_template_digest: computeOnboardingTemplateDigest(),
      p_approved_title: approvedTitle,
      p_expected_drive_file_name: expectedDriveFileName,
      p_application_marker: marker,
      p_temporary_document_name: temporaryDocumentName,
      p_operation_id: operationId,
    },
  );

  if (reserveError || !reserved) {
    return {
      outcome: "error",
      category: mapReserveRpcError(reserveError?.message),
    };
  }

  if (reserved.provisioning_state === "active_unpublished") {
    return { outcome: "active", row: reserved };
  }

  const createResult = await ensureFormCreated(
    supabase,
    tokenResult.accessToken,
    reserved,
    operationId,
  );
  if (createResult.outcome === "error") {
    return { outcome: "error", category: createResult.category };
  }

  const placementResult = await ensureDrivePlacement(
    reserved,
    tokenResult.accessToken,
    createResult.formId,
    params.destinationFolderExternalId,
  );
  if (placementResult.outcome === "error") {
    await transitionState(supabase, reserved.id, operationId, "error", {
      errorCategory: placementResult.category,
    });
    return { outcome: "error", category: placementResult.category };
  }
  await transitionState(supabase, reserved.id, operationId, "moving", {
    actualDriveFileName: placementResult.file.name,
  });

  const contentResult = await ensureFormContent(
    supabase,
    tokenResult.accessToken,
    reserved,
    createResult.formId,
  );
  if (contentResult.outcome === "error") {
    await transitionState(supabase, reserved.id, operationId, "error", {
      errorCategory: contentResult.category,
    });
    return {
      outcome: "error",
      category: contentResult.category ?? "unknown",
    };
  }
  if (contentResult.outcome === "conflict") {
    await transitionState(supabase, reserved.id, operationId, "ambiguous", {
      errorCategory: "verification_failed",
    });
    return { outcome: "error", category: "verification_failed" };
  }

  const finalized = await transitionState(
    supabase,
    reserved.id,
    operationId,
    "active_unpublished",
    {
      actualDriveFileName: placementResult.file.name,
      lastKnownRevisionId: contentResult.revisionId ?? undefined,
    },
  );

  if (!finalized) {
    return { outcome: "error", category: "unknown" };
  }

  return { outcome: "active", row: finalized };
}
