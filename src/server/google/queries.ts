import { createClient } from "@/lib/supabase/server";
import type {
  GoogleConnectionStatus,
  GoogleConnectionSummary,
} from "@/types/google";

/**
 * Read-only Google Workspace connection query. Same convention as
 * `src/server/trello/queries.ts`: authenticated server client only,
 * RLS (`google_connections_select_owner_or_admin`) already scopes the
 * result to the caller's organization and to owner/administrator. Never
 * selects anything from `private.google_connection_credentials` — that
 * table has no Data API exposure at all (docs/GOOGLE_WORKSPACE.md).
 */

const GOOGLE_CONNECTION_SELECT =
  "id, google_account_email, granted_scopes, status, connected_at, reauthorized_at, last_verified_at, last_verification_result, last_error_category, disconnected_at";

interface GoogleConnectionRow {
  id: string;
  google_account_email: string;
  granted_scopes: string[];
  status: string;
  connected_at: string;
  reauthorized_at: string | null;
  last_verified_at: string | null;
  last_verification_result: string | null;
  last_error_category: string | null;
  disconnected_at: string | null;
}

function mapConnectionRow(row: GoogleConnectionRow): GoogleConnectionSummary {
  return {
    id: row.id,
    googleAccountEmail: row.google_account_email,
    grantedScopes: row.granted_scopes,
    status: row.status as GoogleConnectionStatus,
    connectedAt: row.connected_at,
    reauthorizedAt: row.reauthorized_at,
    lastVerifiedAt: row.last_verified_at,
    lastVerificationResult:
      row.last_verification_result as GoogleConnectionSummary["lastVerificationResult"],
    lastErrorCategory: row.last_error_category,
    disconnectedAt: row.disconnected_at,
  };
}

/** The organization's single logical Google connection row, or `null` when none exists yet. */
export async function getGoogleConnection(): Promise<GoogleConnectionSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("google_connections")
    .select(GOOGLE_CONNECTION_SELECT)
    .maybeSingle<GoogleConnectionRow>();

  if (error || !data) {
    return null;
  }

  return mapConnectionRow(data);
}
