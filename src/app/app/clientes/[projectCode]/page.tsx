import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { findProjectByCode } from "@/server/projects/queries";
import { HEALTH_STATUS_KIND, STAGE_LABELS } from "@/lib/projects/labels";
import { isValidProjectCode } from "@/lib/projects/validation";
import { CLIENTE_360_SECTIONS } from "@/config/information-architecture";

// Sempre reavalia a sessão e consulta o projeto real a cada acesso.
export const dynamic = "force-dynamic";

interface Cliente360PageProps {
  params: Promise<{
    projectCode: string;
  }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}

const SUCCESS_MESSAGES: Record<string, string> = {
  atribuido: "Atribuição/transferência registrada com sucesso.",
};

export default async function Cliente360Page({
  params,
  searchParams,
}: Cliente360PageProps) {
  const { projectCode } = await params;
  const { error, success } = await searchParams;

  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  // Valida o formato do parâmetro de rota antes de consultar o banco — não
  // repassa um valor qualquer da URL para a consulta.
  if (!isValidProjectCode(projectCode)) {
    notFound();
  }

  const project = await findProjectByCode(projectCode);

  // Mesmo resultado ("não encontrado") para: código inexistente, projeto de
  // outra organização e projeto fora do escopo do usuário — nenhum deles
  // pode ser distinguível a partir da URL (docs/RLS.md, Scope 5 da sessão).
  if (!project) {
    notFound();
  }

  const canTransfer = hasPermission(user.roles, "projects.transfer");

  return (
    <>
      <PageHeader
        eyebrow="Cliente 360"
        title={project.companyName}
        description={`Projeto ${project.projectCode}${
          project.companySegment ? ` · ${project.companySegment}` : ""
        }`}
        actions={<StatusBadge status={HEALTH_STATUS_KIND[project.health]} />}
      />

      {success && SUCCESS_MESSAGES[success] ? (
        <p
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {SUCCESS_MESSAGES[success]}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Dados do projeto
          </h2>
          <dl className="mt-3 flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Código</dt>
              <dd className="font-mono">{project.projectCode}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Estágio</dt>
              <dd>{STAGE_LABELS[project.stage]}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Saúde</dt>
              <dd>
                <StatusBadge status={HEALTH_STATUS_KIND[project.health]} />
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">
                Gestor responsável
              </dt>
              <dd>
                {project.managerName
                  ? `${project.managerName} (${project.managerCode})`
                  : "Sem gestor atribuído"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Criado em</dt>
              <dd>{new Date(project.createdAt).toLocaleString("pt-BR")}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">
                Atualizado em
              </dt>
              <dd>{new Date(project.updatedAt).toLocaleString("pt-BR")}</dd>
            </div>
          </dl>

          {canTransfer ? (
            <Link
              href={`/app/clientes/${project.projectCode}/atribuir`}
              className="mt-4 inline-block rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {project.managerCode ? "Transferir projeto" : "Atribuir gestor"}
            </Link>
          ) : null}
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Decisor
          </h2>
          {project.decisionMakerName ? (
            <dl className="mt-3 flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500 dark:text-zinc-400">Nome</dt>
                <dd>{project.decisionMakerName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500 dark:text-zinc-400">Contato</dt>
                <dd>{project.decisionMakerContact ?? "Não informado"}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              Nenhum decisor registrado para este projeto.
            </p>
          )}
        </Card>
      </section>

      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Histórico de atribuição
        </h2>
        {project.assignmentHistory.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Este projeto ainda não foi atribuído a nenhum gestor.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            {project.assignmentHistory.map((entry, index) => (
              <li
                key={`${entry.managerCode}-${entry.assignedAt}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <span>
                  {entry.managerName} ({entry.managerCode})
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {new Date(entry.assignedAt).toLocaleDateString("pt-BR")} –{" "}
                  {entry.isCurrent
                    ? "atual"
                    : entry.unassignedAt
                      ? new Date(entry.unassignedAt).toLocaleDateString("pt-BR")
                      : "—"}
                </span>
                {entry.isCurrent ? (
                  <StatusBadge status="normal" label="Atual" />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {CLIENTE_360_SECTIONS.filter(
          (section) => section !== "Visão geral",
        ).map((section) => (
          <Card key={section} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {section}
              </h2>
              <StatusBadge status="empty" />
            </div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Ainda não implementado nesta sessão — preparado para dados reais
              de uma sessão futura.
            </p>
          </Card>
        ))}
      </section>
    </>
  );
}
