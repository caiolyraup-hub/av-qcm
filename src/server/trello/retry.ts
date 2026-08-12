import type { TrelloErrorCategory } from "./adapter";

/**
 * Conservative bounded retry envelope proposed for Dia 6, Sessão 3: at
 * most 3 attempts for genuinely retryable failures, with backoff state
 * persisted in `task_trello_outbox` (`next_eligible_retry_at`) — never
 * an infinite loop, never a blocking sleep inside a request, never
 * background execution. "Retry now" (bypassing the backoff gate) stays
 * an explicit owner/admin action via `force_claim_trello_outbox_item`,
 * not something this module decides.
 */

const MAX_ATTEMPTS = 3;

/**
 * Only network interruption, timeout, HTTP 429 and HTTP 5xx are worth an
 * automatic retry — a validation error, a missing/ambiguous resource, a
 * credential problem or an unexpected response shape will not fix itself
 * by asking Trello again (session prompt: "Do not blindly retry
 * 400/401/403/missing board/missing list/ambiguous marker/invalid
 * response/RLS denial").
 */
const RETRYABLE_CATEGORIES: ReadonlySet<TrelloErrorCategory> = new Set([
  "network",
  "timeout",
  "rate_limited",
  "server_error",
]);

export function isRetryableCategory(category: string): boolean {
  return RETRYABLE_CATEGORIES.has(category as TrelloErrorCategory);
}

/**
 * Backoff after the Nth failed attempt (1-indexed) — short and
 * conservative, not tuned against any documented Trello guidance (the
 * official docs specify no `Retry-After` header or backoff requirement,
 * see docs/TRELLO_INTEGRATION.md seção 2.3), just enough spacing to avoid
 * hammering a transient failure or an active rate-limit window.
 */
const BACKOFF_SECONDS_BY_ATTEMPT: Record<number, number> = {
  1: 30,
  2: 120,
};

export interface RetryDecision {
  /** Whether the outbox row should become eligible for another automatic claim. */
  shouldReoffer: boolean;
  /** `null` when `shouldReoffer` is false, or when eligible immediately. */
  nextEligibleRetryAt: string | null;
}

/**
 * Decides whether a failed outbox attempt should become automatically
 * eligible again, and when. `attemptCount` is the count *after* this
 * failed attempt (already incremented by `claim_trello_outbox_batch`).
 * Once `MAX_ATTEMPTS` is reached, or the category isn't retryable, the
 * row stops being automatically eligible — only an explicit "tentar
 * agora" (owner/admin) can force another attempt from there.
 */
export function decideRetry(params: {
  category: string;
  attemptCount: number;
  now?: Date;
}): RetryDecision {
  if (!isRetryableCategory(params.category)) {
    return { shouldReoffer: false, nextEligibleRetryAt: null };
  }

  if (params.attemptCount >= MAX_ATTEMPTS) {
    return { shouldReoffer: false, nextEligibleRetryAt: null };
  }

  const backoffSeconds = BACKOFF_SECONDS_BY_ATTEMPT[params.attemptCount] ?? 120;
  const now = params.now ?? new Date();
  const nextEligibleRetryAt = new Date(
    now.getTime() + backoffSeconds * 1000,
  ).toISOString();

  return { shouldReoffer: true, nextEligibleRetryAt };
}

export function getMaxAttempts(): number {
  return MAX_ATTEMPTS;
}
