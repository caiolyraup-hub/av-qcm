import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { getCurrentUser } from "@/server/auth/current-user";

// Reavalia a sessao para toda area interna. O shell mostra dados do usuario,
// entao nunca pode ser servido de cache compartilhado.
export const dynamic = "force-dynamic";

export default async function InternalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  return <AppShell user={user}>{children}</AppShell>;
}
