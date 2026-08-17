/**
 * Shapes for the app-level permission matrix (Day 3, Session 2). Role
 * assignment itself lives in the database (`user_roles`/`roles`, RLS-
 * enforced since Day 2 Session 3) — these types describe the catalog of
 * fine-grained capabilities and sensitive actions layered on top of that,
 * in code, for the current MVP (see DECISIONS.md).
 */

export type PermissionDomain =
  | "users"
  | "roles"
  | "projects"
  | "onboarding"
  | "tasks"
  | "trello"
  | "google"
  | "conversations"
  | "audit"
  | "rosa"
  | "ai";

export interface PermissionDefinition {
  key: string;
  domain: PermissionDomain;
  label: string;
  description: string;
}

export interface SensitiveActionDefinition {
  key: string;
  label: string;
  description: string;
}

/**
 * Rosa's "ver como usuário" mode: always read-only by construction — no
 * code path this session lets a view-as session carry any write flag.
 */
export interface ViewAsSession {
  targetUserId: string;
  readOnly: true;
}

/**
 * The four states any protected route or action can resolve to (Dia 3,
 * Sessão 3) — a single value a page/component can switch on instead of
 * re-deriving "is there a user? does it have permission? is this a
 * sensitive action?" ad hoc at every call site.
 */
export type AccessState =
  "allowed" | "denied" | "requires-login" | "requires-confirmation";
