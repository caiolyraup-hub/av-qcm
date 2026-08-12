import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState, StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  listPortfolio,
  listUnassignedProjects,
} from "@/server/projects/queries";
import { HEALTH_STATUS_KIND, STAGE_LABELS } from "@/lib/projects/labels";

// Sempre reavalia a sessão e a carteira real.
export const dynamic = "force-dynamic";

export default async function CarteiraPage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  // Nenhum papel reconhecido: sem acesso à carteira (mesmo padrão de
  // "negação por padrão" usado em toda a aplicação e na RLS). Vendedor e
  // operacional têm acesso à página, mas RLS naturalmente devolve uma
  // carteira vazia para eles quando não têm perfil de gestor próprio —
  // não é um caso especial tratado aqui.
  if (user.roles.length === 0) {
    return <AccessDeniedState />;
  }

  const canSeeUnassigned = hasPermission(user.roles, "projects.view.all");
  const canTransfer = hasPermission(user.roles, "projects.transfer");

  const [portfolio, unassigned] = await Promise.all([
    listPortfolio(),
    canSeeUnassigned ? listUnassignedProjects() : Promise.resolve([]),
  ]);

  const managersWithProjects = portfolio.filter(
    (manager) => manager.projects.length > 0,
  );

  return (
    <>
      <PageHeader
        eyebrow="Carteira"
        title="Carteira de projetos"
        description="Responsabilidade operacional atual por gestor, com base em atribuições reais (project_assignments)."
      />

      {portfolio.length === 0 ? (
        <StateBlock
          status="empty"
          title="Nenhuma carteira visível"
          description="Sua conta não tem um perfil de gestor com projetos atribuídos, e não há outra carteira que você possa ver."
        />
      ) : (
        <section className="flex flex-col gap-4">
          {portfolio.map((manager) => (
            <Card key={manager.managerCode}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {manager.fullName} ({manager.managerCode})
                </h2>
                <StatusBadge
                  status="normal"
                  label={`${manager.projects.length} projeto${manager.projects.length === 1 ? "" : "s"}`}
                />
              </div>

              {manager.projects.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                  Nenhum projeto atribuído no momento.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {manager.projects.map((project) => (
                    <li
                      key={project.projectCode}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
                    >
                      <Link
                        href={`/app/clientes/${project.projectCode}`}
                        className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                      >
                        {project.projectCode} · {project.companyName}
                      </Link>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {STAGE_LABELS[project.stage]}
                      </span>
                      <StatusBadge
                        status={HEALTH_STATUS_KIND[project.health]}
                      />
                      {canTransfer ? (
                        <Link
                          href={`/app/clientes/${project.projectCode}/atribuir`}
                          className="text-xs font-medium text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
                        >
                          Transferir
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}

          {managersWithProjects.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Nenhum gestor tem projeto atribuído no momento.
            </p>
          ) : null}
        </section>
      )}

      {canSeeUnassigned ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Projetos sem gestor
          </h2>
          {unassigned.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              Nenhum projeto sem gestor no momento.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {unassigned.map((project) => (
                <li
                  key={project.projectCode}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
                >
                  <Link
                    href={`/app/clientes/${project.projectCode}`}
                    className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {project.projectCode} · {project.companyName}
                  </Link>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {STAGE_LABELS[project.stage]}
                  </span>
                  {canTransfer ? (
                    <Link
                      href={`/app/clientes/${project.projectCode}/atribuir`}
                      className="text-xs font-medium text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
                    >
                      Atribuir gestor
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Capacidade ainda não validada em operação — nenhum número desta página
        deve ser lido como estimativa de capacidade por gestor.
      </p>
    </>
  );
}
