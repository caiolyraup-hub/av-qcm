import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/server/auth/current-user";
import { finalizeGoogleConnection } from "@/server/google/connection";
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  isOAuthStateExpired,
  parsePendingState,
} from "@/server/google/state";
import type { GoogleOAuthCallbackErrorCategory } from "@/types/google";

const DEFAULT_RETURN_PATH = "/app/configuracoes/google";

/**
 * Handles Google's redirect back after the user approves or denies
 * consent. A state or callback failure must never create or update a
 * connection (session requirement) — every early return below happens
 * before `finalizeGoogleConnection` is ever called. The state cookie is
 * always cleared here, which also makes a reused `state`/`code` pair fail
 * safely: without the cookie, the second attempt has no code_verifier to
 * present and is rejected as `missing_state`, the same as any other
 * expired/tampered attempt — no separate "used state" store is needed.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value ?? null;
  cookieStore.delete(GOOGLE_OAUTH_STATE_COOKIE);

  const redirectWithError = (
    category: GoogleOAuthCallbackErrorCategory,
    returnPath = DEFAULT_RETURN_PATH,
  ) => NextResponse.redirect(`${origin}${returnPath}?error=${category}`);

  if (searchParams.get("error")) {
    return redirectWithError("access_denied");
  }

  if (!cookieValue) {
    return redirectWithError("missing_state");
  }

  const pending = parsePendingState(cookieValue);
  if (!pending) {
    return redirectWithError("missing_state");
  }

  if (isOAuthStateExpired(pending)) {
    return redirectWithError("state_expired", pending.returnPath);
  }

  const code = searchParams.get("code");
  if (!code) {
    return redirectWithError("missing_code", pending.returnPath);
  }

  const state = searchParams.get("state");
  if (!state || state !== pending.state) {
    return redirectWithError("state_mismatch", pending.returnPath);
  }

  const user = await getCurrentUser();
  if (
    !user ||
    user.appUserId !== pending.userId ||
    user.organizationId !== pending.organizationId
  ) {
    return redirectWithError("session_mismatch", pending.returnPath);
  }

  const result = await finalizeGoogleConnection(code, pending.codeVerifier);

  if (result.outcome === "error") {
    return redirectWithError(result.category, pending.returnPath);
  }

  return NextResponse.redirect(
    `${origin}${pending.returnPath}?success=conectado`,
  );
}
