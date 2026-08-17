import { createHash, randomBytes } from "node:crypto";
import type { GoogleOAuthPendingState } from "@/types/google";

/**
 * CSRF `state` + PKCE (S256) for the Google authorization-code flow. Google's
 * web-server OAuth 2.0 docs (accessed 2026-08-17) document `state` for CSRF
 * protection but not PKCE for confidential clients — this project adds PKCE
 * anyway as defense in depth (RFC 7636, supported by Google's token endpoint
 * regardless of client type), on top of `state` and `client_secret`, never
 * instead of them.
 */

export const GOOGLE_OAUTH_STATE_COOKIE = "google_oauth_state";
export const GOOGLE_OAUTH_STATE_TTL_SECONDS = 600;

function base64UrlEncode(buffer: Buffer): string {
  return buffer.toString("base64url");
}

export function generateOAuthState(): string {
  return base64UrlEncode(randomBytes(32));
}

export function generatePkceCodeVerifier(): string {
  return base64UrlEncode(randomBytes(32));
}

export function derivePkceCodeChallenge(codeVerifier: string): string {
  return base64UrlEncode(createHash("sha256").update(codeVerifier).digest());
}

/**
 * The only "safe return path" values accepted — never an attacker-supplied
 * arbitrary path. Kept intentionally tiny: this session only redirects back
 * to the Google settings screen itself.
 */
const ALLOWED_RETURN_PATHS = ["/app/configuracoes/google"];

export function resolveSafeReturnPath(candidate: string | null): string {
  if (candidate && ALLOWED_RETURN_PATHS.includes(candidate)) {
    return candidate;
  }
  return ALLOWED_RETURN_PATHS[0];
}

export function isOAuthStateExpired(pending: GoogleOAuthPendingState): boolean {
  const createdAtMs = Date.parse(pending.createdAt);
  if (Number.isNaN(createdAtMs)) {
    return true;
  }
  return Date.now() - createdAtMs > GOOGLE_OAUTH_STATE_TTL_SECONDS * 1000;
}

export function serializePendingState(
  pending: GoogleOAuthPendingState,
): string {
  return Buffer.from(JSON.stringify(pending), "utf8").toString("base64url");
}

export function parsePendingState(
  cookieValue: string,
): GoogleOAuthPendingState | null {
  try {
    const json = Buffer.from(cookieValue, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as Partial<GoogleOAuthPendingState>;
    if (
      typeof parsed.state !== "string" ||
      typeof parsed.codeVerifier !== "string" ||
      typeof parsed.userId !== "string" ||
      typeof parsed.organizationId !== "string" ||
      typeof parsed.returnPath !== "string" ||
      typeof parsed.createdAt !== "string"
    ) {
      return null;
    }
    return parsed as GoogleOAuthPendingState;
  } catch {
    return null;
  }
}
