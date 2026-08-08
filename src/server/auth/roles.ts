import type { RoleCode } from "@/types/domain";

/**
 * Pure role-decision functions. Callers always pass a list of role codes
 * already loaded from `user_roles`/`roles` (see `current-user.ts`) — never
 * from Supabase `user_metadata`, which the end user can edit client-side
 * (docs/RLS.md seção 1).
 */

export function hasRole(roles: RoleCode[], role: RoleCode): boolean {
  return roles.includes(role);
}

export function isOwner(roles: RoleCode[]): boolean {
  return hasRole(roles, "owner");
}

export function isAdministrator(roles: RoleCode[]): boolean {
  return hasRole(roles, "administrator");
}

/**
 * Mirrors `current_user_is_owner_or_admin()` in
 * `supabase/migrations/20260807000002_rls_isolation.sql` — Rosa's full
 * administrative view is the `owner` role, never a hardcoded email
 * (docs/DOMAIN.md seção 5.12).
 */
export function isOwnerOrAdministrator(roles: RoleCode[]): boolean {
  return isOwner(roles) || isAdministrator(roles);
}

/** Whether this set of roles grants access to Rosa's administrative view. */
export function canAccessRosaAdmin(roles: RoleCode[]): boolean {
  return isOwnerOrAdministrator(roles);
}
