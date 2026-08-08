import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/server/auth/current-user";
import { canAccessAdminArea } from "@/server/auth/authorize";
import { permissionsForRoles } from "@/lib/permissions/matrix";

// Sempre reavalia a sessão e o papel — uma tela administrativa nunca pode
// vir de um cache compartilhado entre usuários diferentes.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/app/admin");
  }

  if (!canAccessAdminArea(user.roles)) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Acesso negado
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Sua conta ({user.email}) não tem permissão para acessar a área
          administrativa. Isso exige o papel de Proprietário ou Administrador.
        </p>
      </main>
    );
  }

  const permissions = [...permissionsForRoles(user.roles)].sort();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          AV da QCM — área administrativa
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Administração
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Esta é a fundação da área administrativa (Dia 3, Sessão 2) — a visão
          completa da Rosa, com dados reais de usuários, projetos e
          transferências, chega no Dia 4 (interface) e sessões seguintes.
        </p>
      </header>

      <Card>
        <dl className="flex flex-col gap-3 text-sm text-zinc-700 dark:text-zinc-300">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Usuário</dt>
            <dd>{user.fullName}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Papéis</dt>
            <dd>{user.roles.join(", ") || "Nenhum papel atribuído"}</dd>
          </div>
        </dl>
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Permissões concedidas pelos seus papéis
        </h2>
        <ul className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
          {permissions.map((permission) => (
            <li key={permission} className="font-mono text-xs">
              {permission}
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        A visão proprietária completa (Rosa) vive em{" "}
        <a href="/app/rosa" className="underline">
          /app/rosa
        </a>
        .
      </p>
    </main>
  );
}
