import type { RoleCode } from "@/types/domain";
import type { ViewAsSession } from "@/types/permissions";
import {
  SENSITIVE_ACTIONS,
  type SensitiveActionKey,
} from "@/lib/permissions/catalog";
import { hasAnyPermission, hasPermission } from "./permissions";

const SENSITIVE_ACTION_KEYS = new Set<string>(
  SENSITIVE_ACTIONS.map((action) => action.key),
);

/** Whether an action key is in the sensitive-actions list (requires human confirmation + audit once the UI exists — docs/THREAT_MODEL.md T-14). */
export function isSensitiveAction(
  action: string,
): action is SensitiveActionKey {
  return SENSITIVE_ACTION_KEYS.has(action);
}

/**
 * Access to `/app/admin` — the general administrative area. Deliberately
 * narrower than "is owner or administrator" as a raw role check: it goes
 * through the permission matrix so a future role change only needs to
 * touch `src/lib/permissions/matrix.ts`, not this function.
 */
export function canAccessAdminArea(roles: RoleCode[]): boolean {
  return hasAnyPermission(roles, ["users.view", "roles.matrix.view"]);
}

/** Access to `/app/rosa` — Rosa's administrative/overview experience. */
export function canUseRosa(roles: RoleCode[]): boolean {
  return hasPermission(roles, "rosa.overview.view");
}

export interface UserRoleChangeRequest {
  targetCurrentRoles: RoleCode[];
  targetNextRoles: RoleCode[];
}

/**
 * True when a role change would strip the `owner` role from whoever
 * currently holds it. This is the one asymmetry the session requires
 * between Proprietário/Rosa and Administrador (docs/RLS.md seção 3:
 * administrator has the same flat permissions as owner, but must never
 * be able to demote the real owner) — enforced as a dedicated rule, the
 * same pattern already used at the database layer for other invariants
 * (e.g. `prevent_code_update()` for manager/project codes) rather than a
 * second, parallel set of "owner-only" permissions.
 */
export function isProtectedOwnerRoleRemoval(
  request: UserRoleChangeRequest,
): boolean {
  return (
    request.targetCurrentRoles.includes("owner") &&
    !request.targetNextRoles.includes("owner")
  );
}

/** Whether `actorRoles` may perform the given role change on a target user. */
export function canChangeUserRoles(
  actorRoles: RoleCode[],
  request: UserRoleChangeRequest,
): boolean {
  if (!hasPermission(actorRoles, "users.roles.manage")) {
    return false;
  }

  return !isProtectedOwnerRoleRemoval(request);
}

/**
 * Whether `actorUserId` may read a conversation owned by
 * `conversationOwnerId`. Everyone may read their own; reading someone
 * else's requires the corporate-conversations permission (Rosa/
 * Proprietário/Administrador today — docs/DOMAIN.md seção 5.12).
 */
export function canReadConversation(
  actorRoles: RoleCode[],
  actorUserId: string,
  conversationOwnerId: string,
): boolean {
  if (actorUserId === conversationOwnerId) {
    return hasPermission(actorRoles, "conversations.view.own");
  }

  return hasPermission(actorRoles, "conversations.view.corporate");
}

/**
 * Whether reading a conversation must generate an audit event before/along
 * the read (docs/DOMAIN.md seção 5.12: "abertura/exportação de conversas
 * pela Rosa é auditável"). Reading one's own conversation never requires
 * this — only access to someone else's does.
 */
export function requiresAuditForConversationAccess(
  actorUserId: string,
  conversationOwnerId: string,
): boolean {
  return actorUserId !== conversationOwnerId;
}

/** Whether `roles` may enter Rosa's "ver como usuário" mode at all. */
export function canEnterViewAsMode(roles: RoleCode[]): boolean {
  return hasPermission(roles, "rosa.view_as.use");
}

/**
 * Starts a "ver como usuário" session, or returns `null` when the caller
 * isn't allowed to use the mode. The session is always `readOnly: true`
 * by construction — there is no parameter or code path in this function
 * that can produce a writable view-as session (prompt da sessão: "modo
 * inicialmente somente leitura").
 */
export function startViewAsSession(
  roles: RoleCode[],
  targetUserId: string,
): ViewAsSession | null {
  if (!canEnterViewAsMode(roles)) {
    return null;
  }

  return { targetUserId, readOnly: true };
}
