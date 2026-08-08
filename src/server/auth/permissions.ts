import type { RoleCode } from "@/types/domain";
import type { PermissionKey } from "@/lib/permissions/catalog";
import { permissionsForRoles } from "@/lib/permissions/matrix";

/**
 * Core permission checks. Always operate on role codes already loaded
 * from the database (`user_roles`/`roles`, see `current-user.ts`) — never
 * from Supabase `user_metadata`. A permission key that no role in the
 * matrix grants is denied by default: `Set.has` simply returns `false`,
 * there is no implicit "allow" path anywhere in this file.
 */

export function hasPermission(
  roles: RoleCode[],
  permission: PermissionKey,
): boolean {
  return permissionsForRoles(roles).has(permission);
}

export function hasAnyPermission(
  roles: RoleCode[],
  permissions: PermissionKey[],
): boolean {
  const granted = permissionsForRoles(roles);
  return permissions.some((permission) => granted.has(permission));
}

export function hasAllPermissions(
  roles: RoleCode[],
  permissions: PermissionKey[],
): boolean {
  const granted = permissionsForRoles(roles);
  return permissions.every((permission) => granted.has(permission));
}
