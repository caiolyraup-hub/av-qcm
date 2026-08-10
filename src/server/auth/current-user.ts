import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ROLE_CODES, type RoleCode } from "@/types/domain";
import {
  canAccessRosaAdmin,
  isAdministrator,
  isOwner,
} from "@/server/auth/roles";

/**
 * Safe, server-only view of the signed-in internal user. Roles, manager
 * code and assistant name always come from the database
 * (`app_users`/`manager_profiles`/`user_roles`/`roles`), never from
 * Supabase `user_metadata` — that field is editable by the end user and
 * must never be used for authorization (docs/RLS.md seção 1).
 */
export interface CurrentUser {
  authUserId: string;
  appUserId: string;
  organizationId: string;
  email: string;
  fullName: string;
  managerCode: string | null;
  assistantName: string | null;
  roles: RoleCode[];
  isOwner: boolean;
  isAdministrator: boolean;
  canAccessRosaAdmin: boolean;
}

interface AppUserRow {
  id: string;
  organization_id: string;
  email: string;
  full_name: string;
  assistant_name: string | null;
  // manager_profiles.user_id is `unique`, so PostgREST resolves this embed
  // as a to-one relationship (a single object), not a to-many array — same
  // reasoning as UserRoleRow.roles below.
  manager_profiles: { manager_code: string } | null;
}

interface UserRoleRow {
  // Each user_roles row references exactly one roles row via role_id — a
  // many-to-one ("belongs to") embed, which PostgREST always returns as a
  // single object rather than an array, regardless of how many user_roles
  // rows share the same role_id. Confirmed against the real Supabase
  // project in the Dia 5, Sessão 1 login test (this was previously typed
  // as an array and crashed with "row.roles.map is not a function" the
  // first time it ran against real PostgREST instead of a static test).
  roles: { code: string } | null;
}

/**
 * Resolves the currently authenticated internal user, or `null` when
 * there is no session, Supabase isn't configured yet, or the
 * authenticated Supabase user has no linked `app_users` row (e.g. an
 * `auth.users` entry created before Day 3's provisioning step ran).
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const authUserId = claimsData?.claims.sub;

  if (!authUserId) {
    return null;
  }

  const { data: appUser }: { data: AppUserRow | null } = await supabase
    .from("app_users")
    .select(
      "id, organization_id, email, full_name, assistant_name, manager_profiles(manager_code)",
    )
    .eq("auth_user_id", authUserId)
    .eq("is_active", true)
    .maybeSingle();

  if (!appUser) {
    return null;
  }

  const { data: roleRows }: { data: UserRoleRow[] | null } = await supabase
    .from("user_roles")
    .select("roles(code)")
    .eq("user_id", appUser.id);

  // Validates against the known role codes, not just truthiness — a
  // corrupted/unexpected value in `roles.code` must never be cast to
  // `RoleCode` and silently reach the permission matrix (Dia 3, Sessão 3:
  // hardened alongside the `permissionsForRoles` fallback for the same
  // scenario).
  const roles = (roleRows ?? [])
    .map((row) => row.roles?.code)
    .filter(
      (code): code is RoleCode =>
        typeof code === "string" &&
        (ROLE_CODES as readonly string[]).includes(code),
    );

  return {
    authUserId,
    appUserId: appUser.id,
    organizationId: appUser.organization_id,
    email: appUser.email,
    fullName: appUser.full_name,
    managerCode: appUser.manager_profiles?.manager_code ?? null,
    assistantName: appUser.assistant_name,
    roles,
    isOwner: isOwner(roles),
    isAdministrator: isAdministrator(roles),
    canAccessRosaAdmin: canAccessRosaAdmin(roles),
  };
}
