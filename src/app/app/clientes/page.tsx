import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { listAccessibleProjects } from "@/server/projects/queries";
import { HEALTH_STATUS_KIND, STAGE_LABELS } from "@/lib/projects/labels";

// Sempre reavalia a sessão, o papel e a lista real de projetos.
export const dynamic = "force-dynamic";

interface ClientesPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function ClientesPage({
  searchParams,
}: ClientesPageProps) {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const { q } = await searchParams;
  const canCreate = hasPermission(user.roles, "projects.create");
  const projects = await listAccessibleProjects(q);

  return (
    <>
      <PageHeader
        eyebrow="Clientes"
        title="Clientes e projetos"
        description="Lista real de projetos visíveis para a sua conta, de acordo com o seu papel e a organização."
        actions={
          canCreate ? (
            <Link
              href="/app/clientes/novo"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-900"
            >
              Novo projeto
            </Link>
          ) : undefined
        }
      />

      <Card className="p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
            Buscar por código do projeto ou nome do cliente
            <input
              type="search"
              name="q"
              defaultValue={q ?? ""}
              placeholder="Ex.: 00001 ou nome da empresa"
              aria-describedby="busca-clientes-ajuda"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
            />
          </label>
          <button
            type="submit"
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Buscar
          </button>
        </form>
        <p
          id="busca-clientes-ajuda"
          className="mt-2 text-xs text-zinc-500 dark:text-zinc-400"
        >
          A busca é feita no servidor: código exato de 5 dígitos ou parte do
          nome do cliente.
        </p>
      </Card>

      {projects.length === 0 ? (
        <StateBlock
          status="empty"
          title={q ? "Nenhum projeto encontrado" : "Nenhum projeto visível"}
          description={
            q
              ? `Nenhum projeto corresponde a "${q}" dentro do que sua conta pode ver.`
              : "Ainda não há projetos cadastrados que sua conta possa ver. Quando um projeto for criado e você tiver acesso a ele, ele aparecerá aqui."
          }
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:border-zinc-800 dark:text-zinc-400">
                <th scope="col" className="px-4 py-3">
                  Código
                </th>
                <th scope="col" className="px-4 py-3">
                  Cliente
                </th>
                <th scope="col" className="px-4 py-3">
                  Estágio
                </th>
                <th scope="col" className="px-4 py-3">
                  Saúde
                </th>
                <th scope="col" className="px-4 py-3">
                  Gestor
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr
                  key={project.projectCode}
                  className="border-b border-zinc-100 last:border-0 dark:border-zinc-900"
                >
                  <td className="px-4 py-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                    <Link
                      href={`/app/clientes/${project.projectCode}`}
                      className="font-semibold text-zinc-950 underline-offset-2 hover:underline dark:text-zinc-50"
                    >
                      {project.projectCode}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-900 dark:text-zinc-100">
                    <Link
                      href={`/app/clientes/${project.projectCode}`}
                      className="hover:underline"
                    >
                      {project.companyName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {STAGE_LABELS[project.stage]}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={HEALTH_STATUS_KIND[project.health]} />
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {project.managerName
                      ? `${project.managerName} (${project.managerCode})`
                      : "Sem gestor atribuído"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
