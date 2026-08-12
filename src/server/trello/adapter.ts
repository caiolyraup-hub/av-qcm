/**
 * Server-only Trello adapter — lives under `src/server/`, the same
 * location-based convention every other server-only module in this
 * project already relies on (no `server-only` package added: this
 * project has no existing dependency on it, and introducing one for a
 * single guard would be an unjustified new dependency — AGENTS.md).
 * Native `fetch`, no SDK (session prompt: "No
 * SDK unless clearly justified and version-pinned" — a handful of typed
 * REST calls does not justify one). Every operation here is a thin,
 * typed wrapper around exactly the endpoints documented in
 * docs/TRELLO_INTEGRATION.md (access date recorded there) — never an
 * arbitrary proxy to any Trello endpoint.
 *
 * Credentials travel in an `Authorization: OAuth oauth_consumer_key="…",
 * oauth_token="…"` header, not the query string — officially documented
 * as a supported alternative to `?key=&token=` (docs/TRELLO_INTEGRATION.md
 * seção 2), chosen specifically so a request URL never contains a
 * credential that could end up in a log line. No function in this file
 * ever returns, logs, or embeds the credentials or a full request URL —
 * `describeRequest()` below produces only a redacted method+path for
 * diagnostics.
 */

const TRELLO_BASE_URL = "https://api.trello.com/1";
const DEFAULT_TIMEOUT_MS = 10_000;

export interface TrelloCredentials {
  apiKey: string;
  token: string;
}

export type TrelloErrorCategory =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "network"
  | "timeout"
  | "server_error"
  | "invalid_response"
  | "unknown";

export interface RateLimitInfo {
  tokenRemaining: number | null;
  tokenMax: number | null;
  tokenIntervalMs: number | null;
  keyRemaining: number | null;
  keyMax: number | null;
  keyIntervalMs: number | null;
}

/**
 * Never carries the request URL, query string or credentials — only a
 * redacted method+path, an HTTP status when available, and a classified
 * category. Safe to log or show in a controlled admin UI.
 */
export class TrelloApiError extends Error {
  readonly category: TrelloErrorCategory;
  readonly status: number | null;
  readonly redactedRequest: string;

  constructor(
    category: TrelloErrorCategory,
    redactedRequest: string,
    status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "TrelloApiError";
    this.category = category;
    this.status = status;
    this.redactedRequest = redactedRequest;
  }
}

function redact(method: string, path: string): string {
  return `${method} ${path}`;
}

function classifyStatus(status: number): TrelloErrorCategory {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  return "unknown";
}

export function parseRateLimitHeaders(headers: Headers): RateLimitInfo {
  const toNumber = (value: string | null): number | null => {
    if (value === null) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  return {
    tokenRemaining: toNumber(headers.get("x-rate-limit-api-token-remaining")),
    tokenMax: toNumber(headers.get("x-rate-limit-api-token-max")),
    tokenIntervalMs: toNumber(
      headers.get("x-rate-limit-api-token-interval-ms"),
    ),
    keyRemaining: toNumber(headers.get("x-rate-limit-api-key-remaining")),
    keyMax: toNumber(headers.get("x-rate-limit-api-key-max")),
    keyIntervalMs: toNumber(headers.get("x-rate-limit-api-key-interval-ms")),
  };
}

export interface TrelloResult<T> {
  data: T;
  rateLimit: RateLimitInfo;
}

interface RequestOptions {
  method: "GET" | "POST" | "PUT";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
}

async function trelloRequest<T>(
  credentials: TrelloCredentials,
  options: RequestOptions,
): Promise<TrelloResult<T>> {
  const { method, path, query, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const redactedRequest = redact(method, path);

  const url = new URL(`${TRELLO_BASE_URL}${path}`);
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
        Authorization: `OAuth oauth_consumer_key="${credentials.apiKey}", oauth_token="${credentials.token}"`,
        Accept: "application/json",
      },
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof Error && error.name === "AbortError") {
      throw new TrelloApiError(
        "timeout",
        redactedRequest,
        null,
        `Tempo esgotado ao chamar o Trello (${redactedRequest}).`,
      );
    }
    throw new TrelloApiError(
      "network",
      redactedRequest,
      null,
      `Falha de rede ao chamar o Trello (${redactedRequest}).`,
    );
  } finally {
    clearTimeout(timeout);
  }

  const rateLimit = parseRateLimitHeaders(response.headers);

  if (!response.ok) {
    throw new TrelloApiError(
      classifyStatus(response.status),
      redactedRequest,
      response.status,
      `Trello devolveu ${response.status} para ${redactedRequest}.`,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new TrelloApiError(
      "invalid_response",
      redactedRequest,
      response.status,
      `Resposta do Trello não é um JSON válido (${redactedRequest}).`,
    );
  }

  return { data: body as T, rateLimit };
}

// ---------------------------------------------------------------------------
// Typed response shapes (only the fields this adapter actually reads).
// ---------------------------------------------------------------------------

export interface TrelloMember {
  id: string;
  username: string;
}

export interface TrelloWorkspace {
  id: string;
  displayName: string;
}

export interface TrelloBoard {
  id: string;
  name: string;
  url: string;
  desc: string;
  closed: boolean;
}

export interface TrelloList {
  id: string;
  name: string;
  closed: boolean;
  pos: number;
}

export interface TrelloCard {
  id: string;
  name: string;
  desc: string;
  url: string;
  closed: boolean;
  idList: string;
  due: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function assertMember(value: unknown): TrelloMember {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.username !== "string"
  ) {
    throw new TrelloApiError(
      "invalid_response",
      "GET /members/me",
      null,
      "Resposta inesperada do Trello ao verificar o membro autenticado.",
    );
  }
  return { id: value.id, username: value.username };
}

function assertBoard(value: unknown, context: string): TrelloBoard {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.url !== "string"
  ) {
    throw new TrelloApiError(
      "invalid_response",
      context,
      null,
      "Resposta inesperada do Trello para um quadro.",
    );
  }
  return {
    id: value.id,
    name: value.name,
    url: value.url,
    desc: typeof value.desc === "string" ? value.desc : "",
    closed: value.closed === true,
  };
}

function assertList(value: unknown, context: string): TrelloList {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.pos !== "number"
  ) {
    throw new TrelloApiError(
      "invalid_response",
      context,
      null,
      "Resposta inesperada do Trello para uma lista.",
    );
  }
  return {
    id: value.id,
    name: value.name,
    closed: value.closed === true,
    pos: value.pos,
  };
}

function assertCard(value: unknown, context: string): TrelloCard {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.url !== "string" ||
    typeof value.idList !== "string"
  ) {
    throw new TrelloApiError(
      "invalid_response",
      context,
      null,
      "Resposta inesperada do Trello para um card.",
    );
  }
  return {
    id: value.id,
    name: value.name,
    desc: typeof value.desc === "string" ? value.desc : "",
    url: value.url,
    closed: value.closed === true,
    idList: value.idList,
    due: typeof value.due === "string" ? value.due : null,
  };
}

// ---------------------------------------------------------------------------
// Public operations
// ---------------------------------------------------------------------------

/** GET /members/me — read-only, proves the credentials authenticate as someone. */
export async function verifyConnection(
  credentials: TrelloCredentials,
): Promise<TrelloResult<TrelloMember>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "GET",
    path: "/members/me",
    query: { fields: "id,username" },
  });
  return { data: assertMember(result.data), rateLimit: result.rateLimit };
}

/** GET /members/me/organizations — the workspaces this token can see. */
export async function listAccessibleWorkspaces(
  credentials: TrelloCredentials,
): Promise<TrelloResult<TrelloWorkspace[]>> {
  const result = await trelloRequest<unknown[]>(credentials, {
    method: "GET",
    path: "/members/me/organizations",
    query: { fields: "id,displayName" },
  });
  const data = Array.isArray(result.data) ? result.data : [];
  const workspaces = data.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.displayName !== "string"
    ) {
      throw new TrelloApiError(
        "invalid_response",
        "GET /members/me/organizations",
        null,
        "Resposta inesperada do Trello para workspaces.",
      );
    }
    return { id: item.id, displayName: item.displayName };
  });
  return { data: workspaces, rateLimit: result.rateLimit };
}

export type MarkerSearchResult<T> =
  | { outcome: "none" }
  | { outcome: "found"; object: T }
  | { outcome: "ambiguous"; count: number };

/**
 * GET /search — finds a board whose description contains the exact
 * provisioning marker, scoped to one workspace. Trello's search index can
 * lag briefly behind a very recent write (not officially quantified) —
 * documented as a known limitation in docs/TRELLO_INTEGRATION.md, not
 * hidden here.
 */
export async function findBoardByMarker(
  credentials: TrelloCredentials,
  workspaceId: string,
  marker: string,
): Promise<TrelloResult<MarkerSearchResult<TrelloBoard>>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "GET",
    path: "/search",
    query: {
      query: marker,
      idOrganizations: workspaceId,
      modelTypes: "boards",
      partial: false,
      boards_limit: 10,
      board_fields: "id,name,url,desc",
    },
  });

  const body = result.data;
  const boards =
    isRecord(body) && Array.isArray(body.boards) ? body.boards : [];
  const matches = boards.filter(
    (b) => isRecord(b) && typeof b.desc === "string" && b.desc.includes(marker),
  );

  if (matches.length === 0)
    return { data: { outcome: "none" }, rateLimit: result.rateLimit };
  if (matches.length > 1) {
    return {
      data: { outcome: "ambiguous", count: matches.length },
      rateLimit: result.rateLimit,
    };
  }
  return {
    data: {
      outcome: "found",
      object: assertBoard(matches[0], "GET /search (boards)"),
    },
    rateLimit: result.rateLimit,
  };
}

/** POST /boards — `defaultLists: false` so Trello's default lists are never created. */
export async function createBoard(
  credentials: TrelloCredentials,
  params: { name: string; desc: string; workspaceId: string },
): Promise<TrelloResult<TrelloBoard>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "POST",
    path: "/boards",
    query: {
      name: params.name,
      desc: params.desc,
      idOrganization: params.workspaceId,
      defaultLists: false,
    },
  });
  return {
    data: assertBoard(result.data, "POST /boards"),
    rateLimit: result.rateLimit,
  };
}

/**
 * GET /boards/{id} — read-only, used by reconciliation to confirm the
 * linked board still exists and is open (a 404 here is classified
 * `not_found` by `trelloRequest`, same as any other missing resource;
 * `closed: true` is a distinct "board archived, not deleted" state).
 */
export async function getBoard(
  credentials: TrelloCredentials,
  boardId: string,
): Promise<TrelloResult<TrelloBoard>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "GET",
    path: `/boards/${boardId}`,
    query: { fields: "id,name,url,desc,closed" },
  });
  return {
    data: assertBoard(result.data, "GET /boards/{id}"),
    rateLimit: result.rateLimit,
  };
}

/**
 * GET /cards/{id} — read-only, fetches a card directly by its stored id
 * (reconciliation's primary path; `findCardByMarker`'s `/search` is only
 * a fallback for a stale/missing id). A 404 here — `not_found` category
 * — is how reconciliation distinguishes "card was deleted" from "card is
 * archived" (`closed: true` on an otherwise-successful response).
 */
export async function getCard(
  credentials: TrelloCredentials,
  cardId: string,
): Promise<TrelloResult<TrelloCard>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "GET",
    path: `/cards/${cardId}`,
    query: { fields: "id,name,desc,url,closed,idList,due" },
  });
  return {
    data: assertCard(result.data, "GET /cards/{id}"),
    rateLimit: result.rateLimit,
  };
}

/** GET /boards/{id}/lists — `filter=all` so a recovery pass also sees closed lists. */
export async function listBoardLists(
  credentials: TrelloCredentials,
  boardId: string,
): Promise<TrelloResult<TrelloList[]>> {
  const result = await trelloRequest<unknown[]>(credentials, {
    method: "GET",
    path: `/boards/${boardId}/lists`,
    query: { filter: "all", fields: "id,name,closed,pos" },
  });
  const data = Array.isArray(result.data) ? result.data : [];
  return {
    data: data.map((item) => assertList(item, "GET /boards/{id}/lists")),
    rateLimit: result.rateLimit,
  };
}

/** POST /lists */
export async function createList(
  credentials: TrelloCredentials,
  params: { boardId: string; name: string; pos: "top" | "bottom" | number },
): Promise<TrelloResult<TrelloList>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "POST",
    path: "/lists",
    query: { name: params.name, idBoard: params.boardId, pos: params.pos },
  });
  return {
    data: assertList(result.data, "POST /lists"),
    rateLimit: result.rateLimit,
  };
}

/** GET /boards/{id}/cards — finds a card whose description contains the exact sync marker, including archived cards. */
export async function findCardByMarker(
  credentials: TrelloCredentials,
  boardId: string,
  marker: string,
): Promise<TrelloResult<MarkerSearchResult<TrelloCard>>> {
  const result = await trelloRequest<unknown[]>(credentials, {
    method: "GET",
    path: `/boards/${boardId}/cards`,
    query: {
      filter: "all",
      fields: "id,name,desc,url,closed,idList,due",
    },
  });

  const cards = Array.isArray(result.data) ? result.data : [];
  const matches = cards.filter(
    (c) => isRecord(c) && typeof c.desc === "string" && c.desc.includes(marker),
  );

  if (matches.length === 0)
    return { data: { outcome: "none" }, rateLimit: result.rateLimit };
  if (matches.length > 1) {
    return {
      data: { outcome: "ambiguous", count: matches.length },
      rateLimit: result.rateLimit,
    };
  }
  return {
    data: {
      outcome: "found",
      object: assertCard(matches[0], "GET /boards/{id}/cards"),
    },
    rateLimit: result.rateLimit,
  };
}

/** POST /cards */
export async function createCard(
  credentials: TrelloCredentials,
  params: { listId: string; name: string; desc: string; due: string | null },
): Promise<TrelloResult<TrelloCard>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "POST",
    path: "/cards",
    query: {
      idList: params.listId,
      name: params.name,
      desc: params.desc,
      due: params.due ?? undefined,
    },
  });
  return {
    data: assertCard(result.data, "POST /cards"),
    rateLimit: result.rateLimit,
  };
}

/** PUT /cards/{id} — general update; also used by moveCard/archiveCard below. */
export async function updateCard(
  credentials: TrelloCredentials,
  cardId: string,
  params: {
    name?: string;
    desc?: string;
    due?: string | null;
    idList?: string;
    closed?: boolean;
  },
): Promise<TrelloResult<TrelloCard>> {
  const result = await trelloRequest<unknown>(credentials, {
    method: "PUT",
    path: `/cards/${cardId}`,
    query: {
      name: params.name,
      desc: params.desc,
      due: params.due === undefined ? undefined : (params.due ?? ""),
      idList: params.idList,
      closed: params.closed,
    },
  });
  return {
    data: assertCard(result.data, "PUT /cards/{id}"),
    rateLimit: result.rateLimit,
  };
}

export async function moveCard(
  credentials: TrelloCredentials,
  cardId: string,
  targetListId: string,
): Promise<TrelloResult<TrelloCard>> {
  return updateCard(credentials, cardId, { idList: targetListId });
}

export async function archiveCard(
  credentials: TrelloCredentials,
  cardId: string,
): Promise<TrelloResult<TrelloCard>> {
  return updateCard(credentials, cardId, { closed: true });
}

export function isTrelloApiError(error: unknown): error is TrelloApiError {
  return error instanceof TrelloApiError;
}
