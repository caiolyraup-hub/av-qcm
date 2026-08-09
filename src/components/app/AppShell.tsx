import type { ReactNode } from "react";
import type { CurrentUser } from "@/server/auth/current-user";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface AppShellProps {
  user: CurrentUser;
  children: ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 lg:flex dark:bg-zinc-950 dark:text-zinc-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-zinc-950 focus:shadow-lg dark:focus:bg-zinc-900 dark:focus:text-zinc-50"
      >
        Pular para o conteúdo
      </a>
      <Sidebar assistantName={user.assistantName ?? "AV"} roles={user.roles} />
      <div className="min-w-0 flex-1">
        <Topbar user={user} />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
