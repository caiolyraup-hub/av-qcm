/**
 * Server-only Google Drive adapter — folders only, never file content.
 * Native `fetch`, no SDK, same reasoning as `src/server/google/oauthClient.ts`
 * and `src/server/trello/adapter.ts`. Every endpoint here is exactly what
 * docs/GOOGLE_DRIVE.md documents (access date recorded there):
 * `files.generateIds`, `files.create` (mimeType
 * `application/vnd.google-apps.folder`), `files.get`, `files.list` (marker
 * search via `appProperties`). Never calls `files.copy`, upload, or the
 * Permissions API.
 *
 * No function here ever logs, returns, or embeds an access token — only
 * redacted request labels and classified error categories, same
 * convention as the OAuth adapter.
 */

export const DRIVE_FILES_ENDPOINT = "https://www.googleapis.com/drive/v3/files";
const DEFAULT_TIMEOUT_MS = 10_000;
export const DRIVE_FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";

export type DriveApiErrorCategory =
  | "not_found"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "server_error"
  | "network"
  | "timeout"
  | "invalid_response"
  | "unknown";

/** Retryable per docs/GOOGLE_DRIVE.md (official guidance: 429 and 5xx use exponential backoff). */
export const RETRYABLE_DRIVE_CATEGORIES: readonly DriveApiErrorCategory[] = [
  "network",
  "timeout",
  "rate_limited",
  "server_error",
];

export class DriveApiError extends Error {
  readonly category: DriveApiErrorCategory;
  readonly status: number | null;
  readonly redactedRequest: string;

  constructor(
    category: DriveApiErrorCategory,
    redactedRequest: string,
    status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "DriveApiError";
    this.category = category;
    this.status = status;
    this.redactedRequest = redactedRequest;
  }
}

export function isDriveApiError(error: unknown): error is DriveApiError {
  return error instanceof DriveApiError;
}

function classifyStatus(status: number): DriveApiErrorCategory {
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

interface DriveRequestOptions {
  method: "GET" | "POST";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  timeoutMs?: number;
}

async function driveRequest<T>(
  accessToken: string,
  options: DriveRequestOptions,
): Promise<T> {
  const { method, path, query, body, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const redactedRequest = `${method} ${path}`;

  const url = new URL(`${DRIVE_FILES_ENDPOINT}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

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
      throw new DriveApiError(
        "timeout",
        redactedRequest,
        null,
        `Tempo esgotado ao chamar o Drive (${redactedRequest}).`,
      );
    }
    throw new DriveApiError(
      "network",
      redactedRequest,
      null,
      `Falha de rede ao chamar o Drive (${redactedRequest}).`,
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new DriveApiError(
      classifyStatus(response.status),
      redactedRequest,
      response.status,
      `Drive devolveu ${response.status} para ${redactedRequest}.`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new DriveApiError(
      "invalid_response",
      redactedRequest,
      response.status,
      `Resposta do Drive não é um JSON válido (${redactedRequest}).`,
    );
  }

  return parsed as T;
}

/** Bounded exponential backoff + jitter — only for the categories listed in RETRYABLE_DRIVE_CATEGORIES. Never an infinite loop, never a long blocking sleep. */
export async function withDriveRetry<T>(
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
        isDriveApiError(error) &&
        RETRYABLE_DRIVE_CATEGORIES.includes(error.category);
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

export interface GenerateDriveIdsResult {
  ids: string[];
}

/** GET files/generateIds — pre-generates a Drive file ID so a later create can be retried safely with the same ID. */
export async function generateDriveFolderIds(
  accessToken: string,
  count = 1,
): Promise<GenerateDriveIdsResult> {
  const redactedRequest = "GET /files/generateIds";
  const raw = await driveRequest<{ ids?: unknown }>(accessToken, {
    method: "GET",
    path: "/generateIds",
    query: { count, space: "drive", type: "files" },
  });

  if (!Array.isArray(raw.ids) || raw.ids.some((id) => typeof id !== "string")) {
    throw new DriveApiError(
      "invalid_response",
      redactedRequest,
      null,
      "Resposta inesperada de generateIds.",
    );
  }

  return { ids: raw.ids as string[] };
}

export interface DriveFolderMetadata {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  trashed: boolean;
  appProperties: Record<string, string>;
  createdTime: string | null;
  modifiedTime: string | null;
}

function assertFolderMetadata(
  value: unknown,
  context: string,
): DriveFolderMetadata {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.mimeType !== "string"
  ) {
    throw new DriveApiError(
      "invalid_response",
      context,
      null,
      "Resposta inesperada do Drive para uma pasta.",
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

const FOLDER_FIELDS =
  "id,name,mimeType,parents,trashed,appProperties,createdTime,modifiedTime";

export interface CreateDriveFolderParams {
  id: string;
  name: string;
  parentId: string | null;
  appProperties: Record<string, string>;
}

/**
 * POST /files — creates a folder using a pre-generated `id` (idempotent:
 * retrying with the same `id` after an ambiguous network failure never
 * creates a second folder — Google either already has it or the retry
 * creates exactly one). `ignoreDefaultVisibility=true` defensively so an
 * organization-wide sharing default never silently exposes a newly
 * created folder. Never requests more fields than needed.
 */
export async function createDriveFolder(
  accessToken: string,
  params: CreateDriveFolderParams,
): Promise<DriveFolderMetadata> {
  const raw = await driveRequest<unknown>(accessToken, {
    method: "POST",
    path: "",
    query: {
      fields: FOLDER_FIELDS,
      ignoreDefaultVisibility: true,
      supportsAllDrives: false,
    },
    body: {
      id: params.id,
      name: params.name,
      mimeType: DRIVE_FOLDER_MIME_TYPE,
      parents: params.parentId ? [params.parentId] : undefined,
      appProperties: params.appProperties,
    },
  });
  return assertFolderMetadata(raw, "POST /files");
}

/** GET /files/{id} — read-only, used by finalize/verify/drift-detection. A 404 here is classified `not_found`, distinct from `trashed: true`. */
export async function getDriveFolder(
  accessToken: string,
  fileId: string,
): Promise<DriveFolderMetadata> {
  const raw = await driveRequest<unknown>(accessToken, {
    method: "GET",
    path: `/${fileId}`,
    query: { fields: FOLDER_FIELDS, supportsAllDrives: false },
  });
  return assertFolderMetadata(raw, "GET /files/{id}");
}

export type MarkerSearchResult =
  | { outcome: "none" }
  | { outcome: "found"; folder: DriveFolderMetadata }
  | { outcome: "ambiguous"; count: number };

/**
 * GET /files (q=appProperties marker search) — the only recovery path
 * when a create response is lost to a network failure/timeout after
 * Google may have already created the folder. Always scoped to
 * `mimeType=folder and trashed=false`, matched against the app's own
 * opaque, non-secret marker (never a customer/company name).
 */
export async function findDriveFolderByMarker(
  accessToken: string,
  marker: string,
): Promise<MarkerSearchResult> {
  const escapedMarker = marker.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const q = `appProperties has { key='avQcmMarker' and value='${escapedMarker}' } and mimeType='${DRIVE_FOLDER_MIME_TYPE}' and trashed=false`;

  const raw = await driveRequest<{ files?: unknown }>(accessToken, {
    method: "GET",
    path: "",
    query: { q, fields: `files(${FOLDER_FIELDS})`, spaces: "drive" },
  });

  const files = Array.isArray(raw.files) ? raw.files : [];
  if (files.length === 0) return { outcome: "none" };
  if (files.length > 1) return { outcome: "ambiguous", count: files.length };
  return {
    outcome: "found",
    folder: assertFolderMetadata(files[0], "GET /files (marker search)"),
  };
}
