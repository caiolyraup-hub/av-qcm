import type { CurrentUser } from "@/server/auth/current-user";
import { StatusBadge } from "./StatusBadge";

const ROLE_LABELS: Record<string, string> = {
  owner: "Proprietário",
  administrator: "Administrador",
  salesperson: "Vendedor",
  manager: "Gestor",
  operational: "Operacional",
};

interface TopbarProps {
  user: CurrentUser;
}

export function Topbar({ user }: TopbarProps) {
  const roles =
    user.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ") ||
    "Sem papel";

  return (
    <div className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            {user.fullName}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {user.email} · Gestor {user.managerCode ?? "sem código"} · {roles}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="healthy" label={user.assistantName ?? "AV"} />
          {user.canAccessRosaAdmin ? (
            <StatusBadge status="normal" label="Acesso administrativo" />
          ) : null}
          <form action="/logout" method="post" className="lg:hidden">
            <button
              type="submit"
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
            >
              Sair
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
