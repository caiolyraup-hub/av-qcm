"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Internal email/password sign-in. There is no public sign-up path —
 * accounts are provisioned manually in Supabase Auth (see RUNBOOK.md)
 * and linked to `app_users.auth_user_id`.
 */
export async function login(formData: FormData) {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=supabase_not_configured");
  }

  const email = formData.get("email");
  const password = formData.get("password");
  const next = formData.get("next");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email ||
    !password
  ) {
    redirect("/login?error=missing_fields");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect("/login?error=invalid_credentials");
  }

  const nextPath =
    typeof next === "string" && next.startsWith("/") ? next : "/app";
  redirect(nextPath);
}
