/**
 * Server-only Google OAuth 2.0 + minimal Drive `about.get` adapter. Native
 * `fetch`, no SDK — the same "no dependency unless clearly justified"
 * reasoning as `src/server/trello/adapter.ts`: this session needs a
 * handful of typed REST calls, not a client library. Every endpoint here
 * is exactly what docs/GOOGLE_WORKSPACE.md documents (access date
 * recorded there): the web-server authorization-code flow
 * (https://developers.google.com/identity/protocols/oauth2/web-server)
 * and Drive's `about.get` (https://developers.google.com/workspace/drive/api/guides/api-specific-auth).
 *
 * No function here ever logs, returns, or embeds a client secret,
 * authorization code, access token, or refresh token — only redacted
 * request descriptions and classified error categories.
 */

import {
  GOOGLE_AUTHORIZATION_ENDPOINT,
  GOOGLE_DRIVE_ABOUT_ENDPOINT,
  GOOGLE_REVOKE_ENDPOINT,
  GOOGLE_TOKEN_ENDPOINT,
  type GoogleOAuthConfig,
} from "./config";

const DEFAULT_TIMEOUT_MS = 10_000;

export type GoogleApiErrorCategory =
  | "invalid_grant"
  | "invalid_client"
  | "unauthorized"
  | "rate_limited"
  | "network"
  | "timeout"
  | "server_error"
  | "invalid_response"
  | "unknown";

/** Never carries a secret, code, or token — only a redacted request label and classified category. */
export class GoogleApiError extends Error {
  readonly category: GoogleApiErrorCategory;
  readonly status: number | null;
  readonly redactedRequest: string;

  constructor(
    category: GoogleApiErrorCategory,
    redactedRequest: string,
    status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "GoogleApiError";
    this.category = category;
    this.status = status;
    this.redactedRequest = redactedRequest;
  }
}

export function isGoogleApiError(error: unknown): error is GoogleApiError {
  return error instanceof GoogleApiError;
}

function classifyTokenErrorBody(
  status: number,
  errorCode: string | null,
): GoogleApiErrorCategory {
  if (errorCode === "invalid_grant") return "invalid_grant";
  if (errorCode === "invalid_client" || errorCode === "unauthorized_client")
    return "invalid_client";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  return "unknown";
}

interface AuthorizationUrlParams {
  state: string;
  codeChallenge: string;
  scopes: readonly string[];
}

/** https://developers.google.com/identity/protocols/oauth2/web-server — authorization request. */
export function buildAuthorizationUrl(
  config: GoogleOAuthConfig,
  params: AuthorizationUrlParams,
): string {
  const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", params.scopes.join(" "));
  url.searchParams.set("state", params.state);
  url.searchParams.set("access_type", "offline");
  // Forces Google to reissue a refresh token on every explicit (re)connect —
  // otherwise a returning user who already granted consent once would not
  // receive one, and this app never falls back to a missing refresh token.
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export interface GoogleTokenResult {
  accessToken: string;
  refreshToken: string | null;
  expiresInSeconds: number;
  grantedScopes: string[];
}

interface RawTokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
  token_type?: unknown;
  error?: unknown;
  error_description?: unknown;
}

async function postToTokenEndpoint(
  body: URLSearchParams,
  redactedRequest: string,
): Promise<RawTokenResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof Error && error.name === "AbortError") {
      throw new GoogleApiError(
        "timeout",
        redactedRequest,
        null,
        `Tempo esgotado ao chamar o Google (${redactedRequest}).`,
      );
    }
    throw new GoogleApiError(
      "network",
      redactedRequest,
      null,
      `Falha de rede ao chamar o Google (${redactedRequest}).`,
    );
  } finally {
    clearTimeout(timeout);
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new GoogleApiError(
      "invalid_response",
      redactedRequest,
      response.status,
      `Resposta do Google não é um JSON válido (${redactedRequest}).`,
    );
  }

  const raw = (
    typeof parsed === "object" && parsed !== null ? parsed : {}
  ) as RawTokenResponse;

  if (!response.ok) {
    const errorCode = typeof raw.error === "string" ? raw.error : null;
    throw new GoogleApiError(
      classifyTokenErrorBody(response.status, errorCode),
      redactedRequest,
      response.status,
      `Google devolveu ${response.status} (${errorCode ?? "erro desconhecido"}) para ${redactedRequest}.`,
    );
  }

  return raw;
}

/** POST https://oauth2.googleapis.com/token — exchanges an authorization code (+ PKCE verifier) for tokens. */
export async function exchangeCodeForTokens(
  config: GoogleOAuthConfig,
  code: string,
  codeVerifier: string,
): Promise<GoogleTokenResult> {
  const redactedRequest = "POST /token (authorization_code)";
  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
    code_verifier: codeVerifier,
  });

  const raw = await postToTokenEndpoint(body, redactedRequest);

  if (
    typeof raw.access_token !== "string" ||
    typeof raw.expires_in !== "number"
  ) {
    throw new GoogleApiError(
      "invalid_response",
      redactedRequest,
      null,
      "Resposta de token do Google incompleta.",
    );
  }

  return {
    accessToken: raw.access_token,
    refreshToken:
      typeof raw.refresh_token === "string" ? raw.refresh_token : null,
    expiresInSeconds: raw.expires_in,
    grantedScopes:
      typeof raw.scope === "string" ? raw.scope.split(" ").filter(Boolean) : [],
  };
}

export interface GoogleRefreshedAccessToken {
  accessToken: string;
  expiresInSeconds: number;
  /** Only present when Google issued a replacement refresh token — most refreshes omit it, and the caller must keep the existing one. */
  replacementRefreshToken: string | null;
}

/** POST https://oauth2.googleapis.com/token — trades a stored refresh token for a short-lived access token, kept only in memory. */
export async function refreshAccessToken(
  config: GoogleOAuthConfig,
  refreshToken: string,
): Promise<GoogleRefreshedAccessToken> {
  const redactedRequest = "POST /token (refresh_token)";
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "refresh_token",
  });

  const raw = await postToTokenEndpoint(body, redactedRequest);

  if (
    typeof raw.access_token !== "string" ||
    typeof raw.expires_in !== "number"
  ) {
    throw new GoogleApiError(
      "invalid_response",
      redactedRequest,
      null,
      "Resposta de renovação de token do Google incompleta.",
    );
  }

  return {
    accessToken: raw.access_token,
    expiresInSeconds: raw.expires_in,
    replacementRefreshToken:
      typeof raw.refresh_token === "string" ? raw.refresh_token : null,
  };
}

export interface GoogleAboutMe {
  emailAddress: string;
  displayName: string;
  permissionId: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * GET https://www.googleapis.com/drive/v3/about?fields=user(...) — the one
 * read-only Drive call this session makes, only to confirm the
 * authenticated identity. Never lists files, never touches Forms.
 */
export async function getDriveAboutMe(
  accessToken: string,
): Promise<GoogleAboutMe> {
  const redactedRequest = "GET /drive/v3/about";
  const url = new URL(GOOGLE_DRIVE_ABOUT_ENDPOINT);
  url.searchParams.set("fields", "user(emailAddress,displayName,permissionId)");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof Error && error.name === "AbortError") {
      throw new GoogleApiError(
        "timeout",
        redactedRequest,
        null,
        `Tempo esgotado ao chamar o Google (${redactedRequest}).`,
      );
    }
    throw new GoogleApiError(
      "network",
      redactedRequest,
      null,
      `Falha de rede ao chamar o Google (${redactedRequest}).`,
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const category: GoogleApiErrorCategory =
      response.status === 401
        ? "unauthorized"
        : response.status === 429
          ? "rate_limited"
          : response.status >= 500
            ? "server_error"
            : "unknown";
    throw new GoogleApiError(
      category,
      redactedRequest,
      response.status,
      `Google devolveu ${response.status} para ${redactedRequest}.`,
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new GoogleApiError(
      "invalid_response",
      redactedRequest,
      response.status,
      `Resposta do Google não é um JSON válido (${redactedRequest}).`,
    );
  }

  const user = isRecord(body) ? body.user : null;
  if (
    !isRecord(user) ||
    typeof user.emailAddress !== "string" ||
    typeof user.permissionId !== "string"
  ) {
    throw new GoogleApiError(
      "invalid_response",
      redactedRequest,
      response.status,
      "Resposta inesperada do Drive about.get.",
    );
  }

  return {
    emailAddress: user.emailAddress,
    displayName:
      typeof user.displayName === "string"
        ? user.displayName
        : user.emailAddress,
    permissionId: user.permissionId,
  };
}

/**
 * POST https://oauth2.googleapis.com/revoke — best-effort revocation at the
 * provider during an explicit disconnect. A failure here never blocks the
 * local disconnect: the AV always marks the connection disconnected and
 * clears the local credential, whether or not Google's revoke call itself
 * succeeds (recorded as a distinct safe error category, never surfaced as a
 * reason to keep the local connection alive).
 */
export async function revokeGoogleToken(
  token: string,
): Promise<{ succeeded: boolean }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(GOOGLE_REVOKE_ENDPOINT, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    });
    return { succeeded: response.ok };
  } catch {
    return { succeeded: false };
  } finally {
    clearTimeout(timeout);
  }
}
