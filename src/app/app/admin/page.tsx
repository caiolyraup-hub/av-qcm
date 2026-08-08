import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState, StateBlock } from "@/components/app/StateBlock";
import { canAccessAdminArea } from "@/server/auth/authorize";
import { getCurrentUser } from "@/server/auth/current-user";
import { permissionsForRoles } from "@/lib/permissions/matrix";

// Sempre reavalia a sessão e o papel.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  if (!canAccessAdminArea(user.roles)) {
    // AccessDeniedState renders "Acesso negado" inside the shared shell.
    return <AccessDeniedState />;
  }

  const permissions = [...permissionsForRoles(user.roles)].sort();

  return (
    <>
      <PageHeader
        eyebrow="Administração"
        title="Permissões e administração"
        description="Área administrativa interna para usuários, papéis e matriz de permissões. Continua sem gestão real de usuários, projetos ou transferências nesta sessão."
      />

      <section className="grid gap-4 lg:grid-cols-[minmax(280px,0.45fr)_minmax(0,1fr)]">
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
          <ul className="grid gap-1 text-sm text-zinc-700 sm:grid-cols-2 dark:text-zinc-300">
            {permissions.map((permission) => (
              <li key={permission} className="font-mono text-xs">
                {permission}
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="grid gap-3 lg:grid-cols-3">
        <StateBlock
          status="normal"
          title="Matriz de permissões"
          description="A matriz existe em código e continua sem edição real por tela."
        />
        <StateBlock
          status="blocked"
          title="Usuários reais"
          description="Criação, edição e desativação de usuários ainda não estão implementadas."
        />
        <StateBlock
          status="attention"
          title="Rosa"
          description="A visão proprietária completa segue separada e condicionada por canUseRosa()."
        />
      </section>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        A visão proprietária completa vive em{" "}
        <Link href="/app/rosa" className="underline">
          /app/rosa
        </Link>
        .
      </p>
    </>
  );
}
