/**
 * Resolves the public Supabase configuration shared by the browser,
 * server and proxy clients. Supabase itself is optional until a real
 * project exists (this session prepares the code, it does not connect a
 * remote project) — every caller must handle `SupabaseNotConfiguredError`
 * instead of assuming these variables are present, so the build and every
 * page keep working before Supabase is wired up.
 */

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Supabase ainda não está configurado. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em .env.local.",
    );
    this.name = "SupabaseNotConfiguredError";
  }
}

export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function getSupabaseEnv(): SupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new SupabaseNotConfiguredError();
  }

  return { url, publishableKey };
}
