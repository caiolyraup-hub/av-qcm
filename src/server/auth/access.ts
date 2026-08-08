import type { AccessState } from "@/types/permissions";

/**
 * Resolves a single access state for a route/action, instead of every
 * call site re-deriving "is there a user? does it have permission? does
 * this need confirmation?" independently. Order matters and is
 * deliberate: no session always wins over no permission (send someone to
 * `/login`, not a bare "acesso negado" that leaks that the resource
 * exists), and a granted-but-sensitive action always asks for
 * confirmation before "allowed" — never the other way around.
 */
export function resolveAccessState(params: {
  isAuthenticated: boolean;
  hasPermission: boolean;
  isSensitive?: boolean;
}): AccessState {
  if (!params.isAuthenticated) {
    return "requires-login";
  }

  if (!params.hasPermission) {
    return "denied";
  }

  if (params.isSensitive) {
    return "requires-confirmation";
  }

  return "allowed";
}
