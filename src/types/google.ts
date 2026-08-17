export type GoogleConnectionStatus =
  "connected" | "needs_reauth" | "disconnected" | "error";

/** Safe metadata only — never a token, never the encrypted envelope. Shown as-is in /app/configuracoes/google. */
export interface GoogleConnectionSummary {
  id: string;
  googleAccountEmail: string;
  grantedScopes: string[];
  status: GoogleConnectionStatus;
  connectedAt: string;
  reauthorizedAt: string | null;
  lastVerifiedAt: string | null;
  lastVerificationResult: "success" | "failure" | null;
  lastErrorCategory: string | null;
  disconnectedAt: string | null;
}

export type GoogleOAuthCallbackErrorCategory =
  | "access_denied"
  | "missing_code"
  | "missing_state"
  | "state_expired"
  | "state_mismatch"
  | "state_reused"
  | "invalid_verifier"
  | "token_exchange_failed"
  | "missing_refresh_token"
  | "insufficient_scope"
  | "unexpected_scope"
  | "identity_mismatch"
  | "identity_check_failed"
  | "session_mismatch"
  | "malformed_response"
  | "not_configured";

export type GoogleVerificationErrorCategory =
  | "not_configured"
  | "no_connection"
  | "decryption_failed"
  | "revoked"
  | "needs_reauth"
  | "insufficient_scope"
  | "unexpected_scope"
  | "identity_mismatch"
  | "provider_error"
  | "network_error"
  | "malformed_response";

/** The state payload stored in the short-lived HttpOnly OAuth cookie — never readable by client JS. */
export interface GoogleOAuthPendingState {
  state: string;
  codeVerifier: string;
  userId: string;
  organizationId: string;
  returnPath: string;
  createdAt: string;
}
