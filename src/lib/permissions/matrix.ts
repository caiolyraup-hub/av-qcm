import type { RoleCode } from "@/types/domain";
import { PERMISSIONS, type PermissionKey } from "./catalog";

const ALL_PERMISSION_KEYS = PERMISSIONS.map((permission) => permission.key);

/**
 * Role → permission matrix for the MVP. This is an app-level refinement
 * layered on top of RLS, never a replacement for it (docs/RLS.md remains
 * the barrier that actually filters rows in the database) — a role here
 * can only be equal to or *narrower* than what its RLS policies allow,
 * never wider. Where the app matrix is intentionally stricter than RLS
 * (e.g. `projects.archive`/`projects.reactivate` reserved for
 * owner/administrator even though RLS would technically let an assigned
 * manager update `stage` to `archived`), that narrowing is a product
 * decision, not a security bug — RLS is still what would stop an actual
 * bypass attempt.
 *
 * Owner and Administrator intentionally hold the identical flat set
 * (mirrors `current_user_is_owner_or_admin()` in
 * `supabase/migrations/20260807000002_rls_isolation.sql`, and docs/RLS.md
 * seção 3: "Administrador: Mesmas permissões que Proprietário/Rosa"). The
 * one asymmetry the session requires — an administrator must never strip
 * the owner role from whoever holds it — is enforced by
 * `canChangeUserRoles`/`isProtectedOwnerRoleRemoval` in
 * `src/server/auth/authorize.ts`, not by removing a permission here. That
 * mirrors how the database itself protects owner-level invariants: by a
 * dedicated rule (trigger/function), not by carving a second class of
 * "owner-only" flat permissions that would only duplicate the real rule.
 *
 * `google.manage` (Dia 7, Sessão 1) is the first deliberate exception to
 * that "identical flat set" rule: Caio explicitly chose an owner-only
 * management model for the Google Workspace connection (administrator
 * keeps `google.view`, never `google.manage`) — a stricter model than
 * Trello's owner-or-administrator (`trello.manage`). This mirrors
 * `private.require_google_owner()` in
 * `supabase/migrations/20260817142759_add_google_workspace_connection.sql`,
 * which is itself stricter than `private.require_trello_owner_or_admin()` —
 * app and database stay equally strict, neither more permissive than the
 * other.
 */
const GOOGLE_MANAGE_ONLY_FOR_OWNER: PermissionKey = "google.manage";

export const ROLE_PERMISSIONS: Record<RoleCode, PermissionKey[]> = {
  owner: [...ALL_PERMISSION_KEYS],
  administrator: ALL_PERMISSION_KEYS.filter(
    (key) => key !== GOOGLE_MANAGE_ONLY_FOR_OWNER,
  ),

  salesperson: [
    "projects.create",
    "projects.view.draft",
    "projects.edit.commercial",
    "tasks.view.own",
    "tasks.create",
    "tasks.complete",
    "conversations.use",
    "conversations.view.own",
    "conversations.archive.own",
    "audit.create",
    "ai.chat.own_scope",
    "ai.chat.sales_support",
  ],

  manager: [
    "projects.view.assigned",
    "projects.edit.commercial",
    "projects.edit.stage",
    "projects.edit.health",
    "onboarding.create",
    "onboarding.edit",
    "onboarding.version",
    "design_brief.edit",
    "onboarding.history.view",
    "tasks.view.own",
    "tasks.view.assigned",
    "tasks.create",
    "tasks.edit",
    "tasks.complete",
    "tasks.archive",
    "tasks.recurrence.manage",
    "conversations.use",
    "conversations.view.own",
    "conversations.archive.own",
    "audit.view",
    "audit.create",
    "ai.chat.own_scope",
    "ai.chat.assigned_projects",
  ],

  operational: [
    "projects.view.assigned",
    "onboarding.create",
    "onboarding.edit",
    "onboarding.version",
    "design_brief.edit",
    "onboarding.history.view",
    "tasks.view.own",
    "tasks.view.assigned",
    "tasks.create",
    "tasks.complete",
    "conversations.use",
    "conversations.view.own",
    "conversations.archive.own",
    "audit.create",
    "ai.chat.own_scope",
    "ai.chat.operational_tasks",
  ],
};

/** Union of every permission held by any of the given roles (accumulable roles — docs/DOMAIN.md 3.1). */
export function permissionsForRoles(roles: RoleCode[]): Set<PermissionKey> {
  const union = new Set<PermissionKey>();

  for (const role of roles) {
    // `ROLE_PERMISSIONS[role]` is `undefined` if `role` didn't actually
    // come from the five known codes (e.g. unvalidated data reaching this
    // function) — falling back to an empty list keeps "negação por
    // padrão" true even for that case, instead of throwing on `for...of
    // undefined` (Dia 3, Sessão 3: found while writing integration tests
    // for unknown/corrupted role values).
    const permissions = ROLE_PERMISSIONS[role] ?? [];

    for (const permission of permissions) {
      union.add(permission);
    }
  }

  return union;
}
