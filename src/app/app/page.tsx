import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/server/auth/current-user";
import { canAccessAdminArea, canUseRosa } from "@/server/auth/authorize";

// Always re-checks the session — an internal profile must never be served
// from a cache shared between different signed-in users.
export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          AV da QCM — área interna
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Olá, {user.fullName}
        </h1>
      </header>

      <Card>
        <dl className="flex flex-col gap-3 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">E-mail</dt>
            <dd>{user.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">
              Código de gestor
            </dt>
            <dd>{user.managerCode ?? "Sem código de gestor"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">
              Assistente virtual
            </dt>
            <dd>{user.assistantName ?? "Ainda não definida"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Papéis</dt>
            <dd>{user.roles.join(", ") || "Nenhum papel atribuído"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">
              Acesso administrativo (Rosa)
            </dt>
            <dd>{user.canAccessRosaAdmin ? "Sim" : "Não"}</dd>
          </div>
        </dl>
      </Card>

      {canAccessAdminArea(user.roles) || canUseRosa(user.roles) ? (
        <nav className="flex gap-4 text-sm">
          {canAccessAdminArea(user.roles) ? (
            <a href="/app/admin" className="underline">
              Administração
            </a>
          ) : null}
          {canUseRosa(user.roles) ? (
            <a href="/app/rosa" className="underline">
              Painel de {user.assistantName ?? "Rosa"}
            </a>
          ) : null}
        </nav>
      ) : null}

      <form action="/logout" method="post">
        <button
          type="submit"
          className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
        >
          Sair
        </button>
      </form>
    </main>
  );
}
