import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  getGoogleOAuthConfig,
  GOOGLE_REQUIRED_SCOPES,
} from "@/server/google/config";
import { buildAuthorizationUrl } from "@/server/google/oauthClient";
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  GOOGLE_OAUTH_STATE_TTL_SECONDS,
  derivePkceCodeChallenge,
  generateOAuthState,
  generatePkceCodeVerifier,
  resolveSafeReturnPath,
  serializePendingState,
} from "@/server/google/state";

/**
 * Starts the Google OAuth authorization-code flow. Only reachable by an
 * authenticated `owner` — `google.manage` (docs/PERMISSIONS.md) is
 * intentionally narrower than the Trello equivalent (owner-only, not
 * owner-or-administrator), matching Caio's explicit Dia 7, Sessão 1
 * decision and `private.require_google_owner()` in the database.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const returnPath = resolveSafeReturnPath(searchParams.get("next"));
  const settingsUrl = (query: string) => `${origin}${returnPath}${query}`;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(
      `${origin}/login?next=${encodeURIComponent(returnPath)}`,
    );
  }
  if (!hasPermission(user.roles, "google.manage")) {
    return NextResponse.redirect(settingsUrl("?error=not_configured"));
  }

  const config = getGoogleOAuthConfig();
  if (!config) {
    return NextResponse.redirect(settingsUrl("?error=not_configured"));
  }

  const state = generateOAuthState();
  const codeVerifier = generatePkceCodeVerifier();
  const codeChallenge = derivePkceCodeChallenge(codeVerifier);

  const authorizationUrl = buildAuthorizationUrl(config, {
    state,
    codeChallenge,
    scopes: GOOGLE_REQUIRED_SCOPES,
  });

  const cookieStore = await cookies();
  cookieStore.set(
    GOOGLE_OAUTH_STATE_COOKIE,
    serializePendingState({
      state,
      codeVerifier,
      userId: user.appUserId,
      organizationId: user.organizationId,
      returnPath,
      createdAt: new Date().toISOString(),
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_ENV !== "development",
      path: "/",
      maxAge: GOOGLE_OAUTH_STATE_TTL_SECONDS,
    },
  );

  return NextResponse.redirect(authorizationUrl);
}
