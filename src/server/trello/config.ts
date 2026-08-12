import type { TrelloCredentials } from "./adapter";

/**
 * Reads Trello credentials from the server process environment only —
 * never a `NEXT_PUBLIC_` variable, never sent to the browser. Mirrors
 * `src/lib/supabase/env.ts`'s "optional until configured" pattern: the
 * rest of the app must keep working when these are absent, not throw at
 * import time.
 */

export function isTrelloConfigured(): boolean {
  return Boolean(process.env.TRELLO_API_KEY && process.env.TRELLO_TOKEN);
}

export function getTrelloCredentials(): TrelloCredentials | null {
  const apiKey = process.env.TRELLO_API_KEY;
  const token = process.env.TRELLO_TOKEN;

  if (!apiKey || !token) {
    return null;
  }

  return { apiKey, token };
}

/** Optional — see .env.example. Never authoritative for the UI's own workspace selection. */
export function getConfiguredTrelloWorkspaceId(): string | null {
  return process.env.TRELLO_WORKSPACE_ID || null;
}

const DATE_ONLY_DUE_POLICIES = ["end_of_day", "fixed_hour", "none"] as const;
export type DateOnlyDuePolicy = (typeof DATE_ONLY_DUE_POLICIES)[number];

/**
 * How a date-only task deadline (no time defined) becomes a Trello `due`
 * timestamp. `"none"` — no deadline sent to Trello until the AV task has
 * a time — is the only safe default: Caio has not yet chosen between
 * end-of-day and a fixed hour, both in `America/Maceio` (session prompt:
 * "Do not invent behavior for date-only tasks"). Any other value in the
 * environment that isn't one of the three recognized policies also falls
 * back to `"none"`, never to a guess.
 */
export function getDateOnlyDuePolicy(): DateOnlyDuePolicy {
  const raw = process.env.TRELLO_DATE_ONLY_DUE_POLICY;
  return (DATE_ONLY_DUE_POLICIES as readonly string[]).includes(raw ?? "")
    ? (raw as DateOnlyDuePolicy)
    : "none";
}

/** Only meaningful when `getDateOnlyDuePolicy()` is `"fixed_hour"`. Defaults to 9 (09:00 America/Maceio). */
export function getDateOnlyFixedHour(): number {
  const raw = Number(process.env.TRELLO_DATE_ONLY_FIXED_HOUR);
  return Number.isInteger(raw) && raw >= 0 && raw <= 23 ? raw : 9;
}

/** Whether free-text task descriptions may be sent to Trello card bodies — false until Caio explicitly approves it. */
export function isCardDescriptionSyncApproved(): boolean {
  return process.env.TRELLO_SYNC_TASK_DESCRIPTION === "true";
}
