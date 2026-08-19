/**
 * Server-only Google Forms adapter, plus the small Drive file-placement
 * surface a newly created Form needs (rename, `appProperties`, move into
 * `01 — Onboarding`). Native `fetch`, no SDK — same reasoning as
 * `src/server/google/driveAdapter.ts` and `oauthClient.ts`. Every endpoint
 * here is exactly what docs/GOOGLE_FORMS.md documents (access date
 * recorded there): `forms.create`, `forms.batchUpdate`, `forms.get`, and
 * Drive `files.get`/`files.update` scoped to the one file this module
 * creates. Never calls `files.copy`, upload, the Permissions API, or
 * anything under `.responses`.
 *
 * No function here ever logs, returns, or embeds an access token — only
 * redacted request labels and classified error categories, same
 * convention as `driveAdapter.ts`.
 */

import { DRIVE_FILES_ENDPOINT } from "./driveAdapter";

const FORMS_ENDPOINT = "https://forms.googleapis.com/v1/forms";
const DEFAULT_TIMEOUT_MS = 10_000;
export const GOOGLE_FORM_MIME_TYPE = "application/vnd.google-apps.form";

export type GoogleFormsApiErrorCategory =
  | "not_found"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "server_error"
  | "network"
  | "timeout"
  | "invalid_response"
  | "unknown";

/** Retryable per official guidance (429/5xx use exponential backoff) — only ever applied to read-only calls in this module (`getForm`, `getDriveFileMetadata`), never to `createForm`/`batchUpdateForm`/`updateDriveFileMetadata`. */
export const RETRYABLE_FORMS_CATEGORIES: readonly GoogleFormsApiErrorCategory[] =
  ["network", "timeout", "rate_limited", "server_error"];

export class GoogleFormsApiError extends Error {
  readonly category: GoogleFormsApiErrorCategory;
  readonly status: number | null;
  readonly redactedRequest: string;

  constructor(
    category: GoogleFormsApiErrorCategory,
    redactedRequest: string,
    status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "GoogleFormsApiError";
    this.category = category;
    this.status = status;
    this.redactedRequest = redactedRequest;
  }
}

export function isGoogleFormsApiError(
  error: unknown,
): error is GoogleFormsApiError {
  return error instanceof GoogleFormsApiError;
}

function classifyStatus(status: number): GoogleFormsApiErrorCategory {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  return "unknown";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

interface JsonRequestOptions {
  method: "GET" | "POST" | "PATCH";
  url: string;
  redactedRequest: string;
  body?: unknown;
  timeoutMs?: number;
}

async function jsonRequest<T>(
  accessToken: string,
  options: JsonRequestOptions,
): Promise<T> {
  const {
    method,
    url,
    redactedRequest,
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof Error && error.name === "AbortError") {
      throw new GoogleFormsApiError(
        "timeout",
        redactedRequest,
        null,
        `Tempo esgotado ao chamar o Google (${redactedRequest}).`,
      );
    }
    throw new GoogleFormsApiError(
      "network",
      redactedRequest,
      null,
      `Falha de rede ao chamar o Google (${redactedRequest}).`,
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new GoogleFormsApiError(
      classifyStatus(response.status),
      redactedRequest,
      response.status,
      `Google devolveu ${response.status} para ${redactedRequest}.`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new GoogleFormsApiError(
      "invalid_response",
      redactedRequest,
      response.status,
      `Resposta do Google não é um JSON válido (${redactedRequest}).`,
    );
  }

  return parsed as T;
}

/** Bounded exponential backoff + jitter — only for RETRYABLE_FORMS_CATEGORIES, only ever used on read-only calls. Never an infinite loop. */
export async function withFormsRetry<T>(
  fn: () => Promise<T>,
  options: { maxAttempts?: number; baseDelayMs?: number } = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 300;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const retryable =
        isGoogleFormsApiError(error) &&
        RETRYABLE_FORMS_CATEGORIES.includes(error.category);
      if (!retryable || attempt === maxAttempts) {
        throw error;
      }
      const exponential = baseDelayMs * 2 ** (attempt - 1);
      const jitter = Math.random() * baseDelayMs;
      await new Promise((resolve) => setTimeout(resolve, exponential + jitter));
    }
  }
  throw lastError;
}

// ---------------------------------------------------------------------------
// forms.create / forms.get / forms.batchUpdate
// ---------------------------------------------------------------------------

export type FormPublishState = "published" | "unpublished" | null;

export interface FormMetadata {
  formId: string;
  title: string;
  documentTitle: string | null;
  revisionId: string | null;
  publishState: FormPublishState;
}

function assertFormMetadata(value: unknown, context: string): FormMetadata {
  if (
    !isRecord(value) ||
    typeof value.formId !== "string" ||
    !isRecord(value.info) ||
    typeof value.info.title !== "string"
  ) {
    throw new GoogleFormsApiError(
      "invalid_response",
      context,
      null,
      "Resposta inesperada do Google para um formulário.",
    );
  }
  const publishSettings = isRecord(value.publishSettings)
    ? value.publishSettings
    : null;
  const publishState: FormPublishState =
    publishSettings && typeof publishSettings.isPublished === "boolean"
      ? publishSettings.isPublished
        ? "published"
        : "unpublished"
      : null;

  return {
    formId: value.formId,
    title: value.info.title,
    documentTitle:
      typeof value.info.documentTitle === "string"
        ? value.info.documentTitle
        : null,
    revisionId: typeof value.revisionId === "string" ? value.revisionId : null,
    publishState,
  };
}

/**
 * POST /v1/forms?unpublished=true — creates an empty, unpublished form.
 * Per official docs, the initial create payload accepts only
 * `info.title`/`info.documentTitle`; questions/sections are added
 * separately via `batchUpdateForm`. Google never accepts an
 * application-controlled form ID here (unlike Drive folders) — this call
 * is therefore never blindly retried by any caller of this function
 * (session requirement: no automatic retry of `forms.create`).
 */
export async function createForm(
  accessToken: string,
  params: { title: string; documentTitle: string },
): Promise<FormMetadata> {
  const redactedRequest = "POST /v1/forms";
  const raw = await jsonRequest<unknown>(accessToken, {
    method: "POST",
    url: `${FORMS_ENDPOINT}?unpublished=true`,
    redactedRequest,
    body: {
      info: {
        title: params.title,
        documentTitle: params.documentTitle,
      },
    },
  });
  return assertFormMetadata(raw, redactedRequest);
}

export interface FormItemSnapshot {
  itemId: string | null;
  title: string | null;
  kind: "pageBreak" | "question" | "other";
  questionId: string | null;
}

export interface FormSnapshot extends FormMetadata {
  items: FormItemSnapshot[];
}

function extractItemSnapshot(value: unknown): FormItemSnapshot | null {
  if (!isRecord(value)) return null;
  const itemId = typeof value.itemId === "string" ? value.itemId : null;
  const title = typeof value.title === "string" ? value.title : null;

  if (isRecord(value.pageBreakItem)) {
    return { itemId, title, kind: "pageBreak", questionId: null };
  }

  const questionItem = value.questionItem;
  if (isRecord(questionItem) && isRecord(questionItem.question)) {
    const questionId =
      typeof questionItem.question.questionId === "string"
        ? questionItem.question.questionId
        : null;
    return { itemId, title, kind: "question", questionId };
  }

  return { itemId, title, kind: "other", questionId: null };
}

/** GET /v1/forms/{formId} — read-only, used by finalize/verify/drift-detection. Never mutates, never includes responses. */
export async function getForm(
  accessToken: string,
  formId: string,
): Promise<FormSnapshot> {
  const redactedRequest = "GET /v1/forms/{formId}";
  const raw = await jsonRequest<unknown>(accessToken, {
    method: "GET",
    url: `${FORMS_ENDPOINT}/${encodeURIComponent(formId)}`,
    redactedRequest,
  });
  const metadata = assertFormMetadata(raw, redactedRequest);
  const items = isRecord(raw) && Array.isArray(raw.items) ? raw.items : [];
  return {
    ...metadata,
    items: items
      .map(extractItemSnapshot)
      .filter((item): item is FormItemSnapshot => item !== null),
  };
}

export interface CreateItemRequest {
  kind: "pageBreak" | "shortAnswer" | "paragraph" | "multipleChoice";
  index: number;
  title: string;
  helpText?: string;
  required?: boolean;
  options?: readonly string[];
}

function buildCreateItemRequest(request: CreateItemRequest): unknown {
  const base = {
    location: { index: request.index },
  };

  if (request.kind === "pageBreak") {
    return {
      createItem: {
        item: { title: request.title, pageBreakItem: {} },
        ...base,
      },
    };
  }

  if (request.kind === "multipleChoice") {
    return {
      createItem: {
        item: {
          title: request.title,
          description: request.helpText,
          questionItem: {
            question: {
              required: request.required ?? false,
              choiceQuestion: {
                type: "RADIO",
                options: (request.options ?? []).map((value) => ({ value })),
              },
            },
          },
        },
        ...base,
      },
    };
  }

  return {
    createItem: {
      item: {
        title: request.title,
        description: request.helpText,
        questionItem: {
          question: {
            required: request.required ?? false,
            textQuestion: { paragraph: request.kind === "paragraph" },
          },
        },
      },
      ...base,
    },
  };
}

export interface BatchUpdateReply {
  itemId: string | null;
  questionId: string | null;
}

/**
 * POST /v1/forms/{formId}:batchUpdate — applies the approved
 * description + sections + questions in one controlled, ordered request
 * (never quiz settings, response settings, email collection, or a linked
 * Sheet). `requiredRevisionId` is passed when known so a stale write is
 * rejected instead of silently reapplied over an already-applied batch.
 * Never blindly retried by any caller (session requirement) — a lost
 * response is reconciled by `forms.get`, not by resending this request.
 */
export async function batchUpdateForm(
  accessToken: string,
  formId: string,
  params: {
    description: string;
    itemRequests: readonly CreateItemRequest[];
    requiredRevisionId?: string;
  },
): Promise<BatchUpdateReply[]> {
  const redactedRequest = "POST /v1/forms/{formId}:batchUpdate";

  const requests: unknown[] = [
    {
      updateFormInfo: {
        info: { description: params.description },
        updateMask: "description",
      },
    },
    ...params.itemRequests.map(buildCreateItemRequest),
  ];

  const raw = await jsonRequest<unknown>(accessToken, {
    method: "POST",
    url: `${FORMS_ENDPOINT}/${encodeURIComponent(formId)}:batchUpdate`,
    redactedRequest,
    body: {
      requests,
      includeFormInResponse: false,
      ...(params.requiredRevisionId
        ? { writeControl: { requiredRevisionId: params.requiredRevisionId } }
        : {}),
    },
  });

  const allReplies =
    isRecord(raw) && Array.isArray(raw.replies) ? raw.replies : [];
  // The first request in `requests` is always `updateFormInfo` (see above),
  // so its reply is dropped here — the returned array aligns 1:1 with
  // `params.itemRequests`, which is what every caller actually needs.
  const replies = allReplies.slice(1);

  return replies.map((reply): BatchUpdateReply => {
    if (!isRecord(reply) || !isRecord(reply.createItem)) {
      return { itemId: null, questionId: null };
    }
    const itemId =
      typeof reply.createItem.itemId === "string"
        ? reply.createItem.itemId
        : null;
    const questionIds = Array.isArray(reply.createItem.questionId)
      ? reply.createItem.questionId
      : [];
    const questionId =
      typeof questionIds[0] === "string" ? questionIds[0] : null;
    return { itemId, questionId };
  });
}

// ---------------------------------------------------------------------------
// Drive file placement for the one file this module creates (the Form) —
// rename, appProperties, move into "01 — Onboarding". Never touches
// sharing/permissions, never a second parent (Drive files support only
// one).
// ---------------------------------------------------------------------------

const DRIVE_FORM_FIELDS =
  "id,name,mimeType,parents,trashed,appProperties,createdTime,modifiedTime";

export interface DriveFormFileMetadata {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  trashed: boolean;
  appProperties: Record<string, string>;
  createdTime: string | null;
  modifiedTime: string | null;
}

function assertDriveFormFileMetadata(
  value: unknown,
  context: string,
): DriveFormFileMetadata {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.mimeType !== "string"
  ) {
    throw new GoogleFormsApiError(
      "invalid_response",
      context,
      null,
      "Resposta inesperada do Drive para o arquivo do formulário.",
    );
  }
  return {
    id: value.id,
    name: value.name,
    mimeType: value.mimeType,
    parents: Array.isArray(value.parents) ? (value.parents as string[]) : [],
    trashed: value.trashed === true,
    appProperties: isRecord(value.appProperties)
      ? (value.appProperties as Record<string, string>)
      : {},
    createdTime:
      typeof value.createdTime === "string" ? value.createdTime : null,
    modifiedTime:
      typeof value.modifiedTime === "string" ? value.modifiedTime : null,
  };
}

/** GET /files/{id} — read-only, used to inspect the current parent before moving and by verify/drift. */
export async function getDriveFormFile(
  accessToken: string,
  fileId: string,
): Promise<DriveFormFileMetadata> {
  const redactedRequest = "GET /files/{id}";
  const url = new URL(`${DRIVE_FILES_ENDPOINT}/${fileId}`);
  url.searchParams.set("fields", DRIVE_FORM_FIELDS);
  url.searchParams.set("supportsAllDrives", "false");

  const raw = await jsonRequest<unknown>(accessToken, {
    method: "GET",
    url: url.toString(),
    redactedRequest,
  });
  return assertDriveFormFileMetadata(raw, redactedRequest);
}

/**
 * PATCH /files/{id} — renames to the approved final name, sets private
 * `appProperties`, and moves the file into the approved onboarding
 * folder via `addParents`/`removeParents` (a Drive file has only one
 * parent, so the previous parent is always removed in the same call).
 * Never touches sharing/permissions, never uploads content. Not blindly
 * retried by callers — a lost response is reconciled via `getDriveFormFile`.
 */
export async function updateDriveFormFile(
  accessToken: string,
  fileId: string,
  params: {
    name: string;
    appProperties: Record<string, string>;
    addParentId: string;
    removeParentId: string | null;
  },
): Promise<DriveFormFileMetadata> {
  const redactedRequest = "PATCH /files/{id}";
  const url = new URL(`${DRIVE_FILES_ENDPOINT}/${fileId}`);
  url.searchParams.set("fields", DRIVE_FORM_FIELDS);
  url.searchParams.set("addParents", params.addParentId);
  if (params.removeParentId) {
    url.searchParams.set("removeParents", params.removeParentId);
  }
  url.searchParams.set("supportsAllDrives", "false");

  const raw = await jsonRequest<unknown>(accessToken, {
    method: "PATCH",
    url: url.toString(),
    redactedRequest,
    body: { name: params.name, appProperties: params.appProperties },
  });
  return assertDriveFormFileMetadata(raw, redactedRequest);
}

export type FormMarkerSearchResult =
  | { outcome: "none" }
  | { outcome: "found"; file: DriveFormFileMetadata }
  | { outcome: "ambiguous"; count: number };

/**
 * GET /files (q=appProperties marker search, mimeType=form) — the only
 * recovery path when a `forms.create` response is lost after Google may
 * have already created the form. Forms has no application-controlled ID
 * to retry with (unlike Drive folders), so this marker search is the
 * sole reconciliation mechanism — never a second blind create.
 */
export async function findDriveFormByMarker(
  accessToken: string,
  marker: string,
): Promise<FormMarkerSearchResult> {
  const redactedRequest = "GET /files (marker search)";
  const escapedMarker = marker.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const q = `appProperties has { key='avQcmFormMarker' and value='${escapedMarker}' } and mimeType='${GOOGLE_FORM_MIME_TYPE}' and trashed=false`;

  const url = new URL(DRIVE_FILES_ENDPOINT);
  url.searchParams.set("q", q);
  url.searchParams.set("fields", `files(${DRIVE_FORM_FIELDS})`);
  url.searchParams.set("spaces", "drive");

  const raw = await jsonRequest<{ files?: unknown }>(accessToken, {
    method: "GET",
    url: url.toString(),
    redactedRequest,
  });

  const files = Array.isArray(raw.files) ? raw.files : [];
  if (files.length === 0) return { outcome: "none" };
  if (files.length > 1) return { outcome: "ambiguous", count: files.length };
  return {
    outcome: "found",
    file: assertDriveFormFileMetadata(files[0], redactedRequest),
  };
}
