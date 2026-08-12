import { getTrelloCredentials, isTrelloConfigured } from "./config";
import {
  isTrelloApiError,
  listAccessibleWorkspaces,
  verifyConnection,
} from "./adapter";
import type { TrelloWorkspace } from "./adapter";
import { describeTrelloErrorCategory } from "./errors";

/**
 * Live read-only connection state, computed on every page render (never
 * cached, never persisted) — the session prompt requires the read-only
 * check to prove an *actual successful response*, not just "a key is
 * present" (Session 1's `verify:trello` script only ever proved
 * configuration, not connection). Called directly from the
 * `/app/configuracoes/trello` Server Component, not through a Server
 * Action — a read has no reason to round-trip a redirect or put anything
 * in the URL.
 */
export type TrelloConnectionState =
  | { state: "not_configured" }
  | { state: "error"; message: string }
  | { state: "connected"; username: string; workspaces: TrelloWorkspace[] };

export async function getLiveTrelloConnectionState(): Promise<TrelloConnectionState> {
  if (!isTrelloConfigured()) {
    return { state: "not_configured" };
  }

  const credentials = getTrelloCredentials();
  if (!credentials) {
    return { state: "not_configured" };
  }

  try {
    const member = await verifyConnection(credentials);
    const workspaces = await listAccessibleWorkspaces(credentials);
    return {
      state: "connected",
      username: member.data.username,
      workspaces: workspaces.data,
    };
  } catch (error) {
    const category = isTrelloApiError(error) ? error.category : "unknown";
    return { state: "error", message: describeTrelloErrorCategory(category) };
  }
}
