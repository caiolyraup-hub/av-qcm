import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState, StateBlock } from "@/components/app/StateBlock";
import { SubmitButton } from "@/components/app/SubmitButton";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  findProjectByCode,
  listEligibleManagers,
} from "@/server/projects/queries";
import { isValidProjectCode } from "@/lib/projects/validation";
import { transferProjectAction } from "@/server/projects/actions";

// Sempre reavalia sessão, permissão e a carteira real de gestores.
export const dynamic = "force-dynamic";

interface AtribuirPageProps {
  params: Promise<{ projectCode: string }>;
  searchParams: Promise<{ error?: string }>;
}

export default async function AtribuirProjetoPage({
  params,
  searchParams,
}: AtribuirPageProps) {
  const { projectCode } = await params;
  const { error } = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/app/clientes/${projectCode}/atribuir`);
  }

  if (!isValidProjectCode(projectCode)) {
    notFound();
  }

  const project = await findProjectByCode(projectCode);
  if (!project) {
    notFound();
  }

  if (!hasPermission(user.roles, "projects.transfer")) {
    return <AccessDeniedState />;
  }

  const managers = await listEligibleManagers();
  const eligibleManagers = managers.filter(
    (manager) =>
      manager.isActive && manager.managerCode !== project.managerCode,
  );

  const isTransfer = Boolean(project.managerCode);
  const returnTo = `/app/clientes/${project.projectCode}`;

  return (
    <>
      <PageHeader
        eyebrow="Cliente 360"
        title={isTransfer ? "Transferir projeto" : "Atribuir gestor"}
        description={`Projeto ${project.projectCode} · ${project.companyName}`}
      />

      {eligibleManagers.length === 0 ? (
        <StateBlock
          status="blocked"
          title="Nenhum gestor elegível disponível"
          description="Não há, no momento, outro gestor ativo com o papel de gestor para receber este projeto."
        />
      ) : (
        <Card>
          <form action={transferProjectAction} className="flex flex-col gap-6">
            <input
              type="hidden"
              name="projectCode"
              value={project.projectCode}
            />
            <input type="hidden" name="returnTo" value={returnTo} />

            {error ? (
              <p
                role="alert"
                className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
              >
                {error}
              </p>
            ) : null}

            <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
              <p>
                <strong>Gestor atual:</strong>{" "}
                {project.managerName
                  ? `${project.managerName} (${project.managerCode})`
                  : "Nenhum — este projeto ainda não foi atribuído"}
              </p>
              <p className="mt-1">
                O histórico de atribuição é preservado — esta ação nunca apaga
                um registro anterior, apenas fecha a atribuição atual e cria uma
                nova.
              </p>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Novo gestor responsável
              </legend>
              {eligibleManagers.map((manager) => (
                <label
                  key={manager.managerCode}
                  className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300"
                >
                  <input
                    type="radio"
                    name="managerCode"
                    value={manager.managerCode}
                    required
                  />
                  {manager.fullName} ({manager.managerCode})
                </label>
              ))}
            </fieldset>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Motivo (opcional)
              <textarea
                name="reason"
                maxLength={500}
                rows={3}
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>

            <label className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                name="confirm"
                value="true"
                required
                aria-describedby="confirm-help"
                className="mt-1"
              />
              <span id="confirm-help">
                Confirmo que quero{" "}
                {isTransfer
                  ? "transferir a responsabilidade operacional deste projeto para o gestor selecionado"
                  : "atribuir este projeto ao gestor selecionado"}
                . Esta ação é registrada em auditoria e muda quem é responsável
                pelo projeto a partir de agora.
              </span>
            </label>

            <div>
              <SubmitButton pendingLabel="Registrando...">
                {isTransfer
                  ? "Confirmar transferência"
                  : "Confirmar atribuição"}
              </SubmitButton>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
