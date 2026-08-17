import { GOOGLE_REQUIRED_SCOPES } from "./config";

export type ScopeCheckResult =
  | { outcome: "ok" }
  | { outcome: "insufficient"; missing: string[] }
  | { outcome: "unexpected"; extra: string[] };

/**
 * Verifies the scopes Google actually granted — never trusts what was
 * requested. `drive.file` must be present; anything beyond the requested
 * set is treated as an unexpected, broader authorization model and
 * rejected rather than silently accepted (session requirement: "fail if a
 * broader unexpected authorization model was configured").
 */
export function checkGrantedScopes(
  grantedScopes: readonly string[],
): ScopeCheckResult {
  const granted = new Set(grantedScopes);
  const required = new Set<string>(GOOGLE_REQUIRED_SCOPES);

  const missing = [...required].filter((scope) => !granted.has(scope));
  if (missing.length > 0) {
    return { outcome: "insufficient", missing };
  }

  const extra = [...granted].filter((scope) => !required.has(scope));
  if (extra.length > 0) {
    return { outcome: "unexpected", extra };
  }

  return { outcome: "ok" };
}
