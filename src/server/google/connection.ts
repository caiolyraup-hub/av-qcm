import { createClient } from "@/lib/supabase/server";
import { decryptGoogleRefreshToken, encryptGoogleRefreshToken } from "./crypto";
import { getGoogleOAuthConfig } from "./config";
import {
  exchangeCodeForTokens,
  getDriveAboutMe,
  isGoogleApiError,
  refreshAccessToken,
  revokeGoogleToken,
} from "./oauthClient";
import { checkGrantedScopes } from "./scopes";
import type {
  GoogleOAuthCallbackErrorCategory,
  GoogleVerificationErrorCategory,
} from "@/types/google";

/**
 * Orchestrates the OAuth callback, the "Verificar conexão" action and
 * disconnect — the only three places an access token or refresh token
 * plaintext ever exists in this codebase, always in a local variable,
 * never logged, never returned to a caller, never persisted (only the
 * AES-256-GCM envelope is, via the `upsert_google_connection` RPC).
 */

export type FinalizeGoogleConnectionResult =
  | { outcome: "connected"; connectionId: string }
  | { outcome: "error"; category: GoogleOAuthCallbackErrorCategory };

/** Called once by the OAuth callback route, after state/PKCE/session validation already passed. */
export async function finalizeGoogleConnection(
  code: string,
  codeVerifier: string,
): Promise<FinalizeGoogleConnectionResult> {
  const config = getGoogleOAuthConfig();
  if (!config) {
    return { outcome: "error", category: "not_configured" };
  }

  let tokenResult;
  try {
    tokenResult = await exchangeCodeForTokens(config, code, codeVerifier);
  } catch (error) {
    if (isGoogleApiError(error) && error.category === "invalid_grant") {
      return { outcome: "error", category: "invalid_verifier" };
    }
    return { outcome: "error", category: "token_exchange_failed" };
  }

  if (!tokenResult.refreshToken) {
    return { outcome: "error", category: "missing_refresh_token" };
  }

  const scopeCheck = checkGrantedScopes(tokenResult.grantedScopes);
  if (scopeCheck.outcome === "insufficient") {
    return { outcome: "error", category: "insufficient_scope" };
  }
  if (scopeCheck.outcome === "unexpected") {
    return { outcome: "error", category: "unexpected_scope" };
  }

  let identity;
  try {
    identity = await getDriveAboutMe(tokenResult.accessToken);
  } catch {
    return { outcome: "error", category: "identity_check_failed" };
  }

  const envelope = encryptGoogleRefreshToken(tokenResult.refreshToken);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("upsert_google_connection", {
    p_google_account_email: identity.emailAddress,
    p_google_account_id: identity.permissionId,
    p_granted_scopes: tokenResult.grantedScopes,
    p_encrypted_refresh_token: envelope.encryptedRefreshToken,
    p_iv: envelope.iv,
    p_auth_tag: envelope.authTag,
    p_key_version: envelope.keyVersion,
  });

  if (error || !data) {
    return { outcome: "error", category: "malformed_response" };
  }

  return { outcome: "connected", connectionId: data.id };
}

export type VerifyGoogleConnectionResult =
  | { outcome: "success" }
  | { outcome: "error"; category: GoogleVerificationErrorCategory };

export async function loadDecryptedRefreshToken(
  supabase: Awaited<ReturnType<typeof createClient>>,
  connectionId: string,
): Promise<string | null> {
  const { data: envelopeRows, error } = await supabase.rpc(
    "get_google_connection_credentials",
    {
      p_connection_id: connectionId,
    },
  );

  const envelopeRow = envelopeRows?.[0];
  if (error || !envelopeRow) {
    return null;
  }

  return decryptGoogleRefreshToken({
    encryptedRefreshToken: envelopeRow.encrypted_refresh_token,
    iv: envelopeRow.iv,
    authTag: envelopeRow.auth_tag,
    keyVersion: envelopeRow.key_version,
  });
}

/**
 * The "Verificar conexão" action: loads and decrypts the refresh token on
 * the server, obtains a temporary access token, confirms the identity via
 * `about.get`, and records only safe verification metadata. Never lists
 * Drive files, never touches Forms, never creates or modifies a Google
 * resource.
 */
export async function verifyGoogleConnection(
  connectionId: string,
): Promise<VerifyGoogleConnectionResult> {
  const config = getGoogleOAuthConfig();
  if (!config) {
    return { outcome: "error", category: "not_configured" };
  }

  const supabase = await createClient();

  let refreshToken: string | null;
  try {
    refreshToken = await loadDecryptedRefreshToken(supabase, connectionId);
  } catch {
    await recordVerification(
      supabase,
      connectionId,
      "failure",
      "decryption_failed",
    );
    return { outcome: "error", category: "decryption_failed" };
  }

  if (!refreshToken) {
    await recordVerification(
      supabase,
      connectionId,
      "failure",
      "no_connection",
    );
    return { outcome: "error", category: "no_connection" };
  }

  let accessToken: string;
  try {
    const refreshed = await refreshAccessToken(config, refreshToken);
    accessToken = refreshed.accessToken;

    // A replacement refresh token is rare but must be persisted atomically
    // when Google does issue one — the existing envelope stays untouched
    // otherwise (session requirement: never drop a refresh token Google
    // didn't actually replace).
    if (refreshed.replacementRefreshToken) {
      const { data: connectionRow } = await supabase
        .from("google_connections")
        .select("google_account_email, google_account_id, granted_scopes")
        .eq("id", connectionId)
        .maybeSingle();

      if (connectionRow) {
        const envelope = encryptGoogleRefreshToken(
          refreshed.replacementRefreshToken,
        );
        await supabase.rpc("upsert_google_connection", {
          p_google_account_email: connectionRow.google_account_email,
          p_google_account_id: connectionRow.google_account_id,
          p_granted_scopes: connectionRow.granted_scopes,
          p_encrypted_refresh_token: envelope.encryptedRefreshToken,
          p_iv: envelope.iv,
          p_auth_tag: envelope.authTag,
          p_key_version: envelope.keyVersion,
        });
      }
    }
  } catch (error) {
    const category: GoogleVerificationErrorCategory = isGoogleApiError(error)
      ? error.category === "invalid_grant"
        ? "revoked"
        : error.category === "network"
          ? "network_error"
          : "provider_error"
      : "provider_error";
    await recordVerification(supabase, connectionId, "failure", category);
    return { outcome: "error", category };
  } finally {
    refreshToken = null;
  }

  let identity;
  try {
    identity = await getDriveAboutMe(accessToken);
  } catch {
    await recordVerification(
      supabase,
      connectionId,
      "failure",
      "provider_error",
    );
    return { outcome: "error", category: "provider_error" };
  }

  const { data: connection } = await supabase
    .from("google_connections")
    .select("google_account_email")
    .eq("id", connectionId)
    .maybeSingle();

  if (connection && connection.google_account_email !== identity.emailAddress) {
    await recordVerification(
      supabase,
      connectionId,
      "failure",
      "identity_mismatch",
    );
    return { outcome: "error", category: "identity_mismatch" };
  }

  await recordVerification(supabase, connectionId, "success", null);
  return { outcome: "success" };
}

async function recordVerification(
  supabase: Awaited<ReturnType<typeof createClient>>,
  connectionId: string,
  result: "success" | "failure",
  errorCategory: string | null,
) {
  await supabase.rpc("record_google_verification", {
    p_connection_id: connectionId,
    p_result: result,
    ...(errorCategory ? { p_error_category: errorCategory } : {}),
  });
}

export type ObtainDriveAccessTokenResult =
  | { outcome: "success"; accessToken: string }
  | { outcome: "error"; category: GoogleVerificationErrorCategory };

/**
 * Shared by the Drive folder provisioning flow (`driveProvisioning.ts`)
 * and `scripts/verify-drive.mjs`'s app-layer counterpart: decrypts the
 * stored refresh token, exchanges it for a short-lived access token kept
 * only in the caller's memory, and persists a replacement refresh token
 * atomically if Google issues one. Never records a verification event —
 * callers that are actually verifying the connection do that themselves.
 */
export async function obtainDriveAccessToken(
  connectionId: string,
): Promise<ObtainDriveAccessTokenResult> {
  const config = getGoogleOAuthConfig();
  if (!config) {
    return { outcome: "error", category: "not_configured" };
  }

  const supabase = await createClient();

  let refreshToken: string | null;
  try {
    refreshToken = await loadDecryptedRefreshToken(supabase, connectionId);
  } catch {
    return { outcome: "error", category: "decryption_failed" };
  }

  if (!refreshToken) {
    return { outcome: "error", category: "no_connection" };
  }

  try {
    const refreshed = await refreshAccessToken(config, refreshToken);

    if (refreshed.replacementRefreshToken) {
      const { data: connectionRow } = await supabase
        .from("google_connections")
        .select("google_account_email, google_account_id, granted_scopes")
        .eq("id", connectionId)
        .maybeSingle();

      if (connectionRow) {
        const envelope = encryptGoogleRefreshToken(
          refreshed.replacementRefreshToken,
        );
        await supabase.rpc("upsert_google_connection", {
          p_google_account_email: connectionRow.google_account_email,
          p_google_account_id: connectionRow.google_account_id,
          p_granted_scopes: connectionRow.granted_scopes,
          p_encrypted_refresh_token: envelope.encryptedRefreshToken,
          p_iv: envelope.iv,
          p_auth_tag: envelope.authTag,
          p_key_version: envelope.keyVersion,
        });
      }
    }

    return { outcome: "success", accessToken: refreshed.accessToken };
  } catch (error) {
    const category: GoogleVerificationErrorCategory = isGoogleApiError(error)
      ? error.category === "invalid_grant"
        ? "revoked"
        : error.category === "network"
          ? "network_error"
          : "provider_error"
      : "provider_error";
    return { outcome: "error", category };
  } finally {
    refreshToken = null;
  }
}

export type DisconnectGoogleConnectionResult =
  { outcome: "disconnected" } | { outcome: "error" };

/** Explicit, confirmed disconnect: revokes at Google (best-effort) then always marks the local connection disconnected and clears the credential. */
export async function disconnectGoogleConnection(
  connectionId: string,
): Promise<DisconnectGoogleConnectionResult> {
  const supabase = await createClient();

  try {
    const refreshToken = await loadDecryptedRefreshToken(
      supabase,
      connectionId,
    );
    if (refreshToken) {
      await revokeGoogleToken(refreshToken);
    }
  } catch {
    // Best-effort: a revoke/decryption failure never blocks the local disconnect below.
  }

  const { error } = await supabase.rpc("disconnect_google_connection", {
    p_connection_id: connectionId,
  });

  if (error) {
    return { outcome: "error" };
  }

  return { outcome: "disconnected" };
}
