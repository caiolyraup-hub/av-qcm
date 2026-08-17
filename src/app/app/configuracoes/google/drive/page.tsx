import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { Card } from "@/components/ui/Card";
import type { StatusKind } from "@/types/ui";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { getGoogleConnection } from "@/server/google/queries";
import { previewProjectFolderPlan } from "@/server/google/driveProvisioning";
import {
  getGoogleDriveHealthSummary,
  listGoogleDriveFoldersForConnection,
  resolveProjectForProvisioning,
} from "@/server/google/driveQueries";
import {
  provisionProjectFoldersAction,
  verifyDriveTreeAction,
} from "@/server/google/driveActions";
import { describeDriftStatus } from "@/server/google/driveErrors";
import type { DriveFolderKind } from "@/server/google/driveStructure";

// Sempre reavalia sessão, permissão e o estado real das pastas — nunca em cache.
export const dynamic = "force-dynamic";

interface DriveConfigPageProps {
  searchParams: Promise<{
    projectCode?: string;
    error?: string;
    success?: string;
    checked?: string;
    drift?: string;
  }>;
}

const FOLDER_KIND_LABEL: Record<DriveFolderKind, string> = {
  root: "Raiz",
  client_collection: "Coleção de clientes",
  project_root: "Pasta do projeto",
  onboarding: "Onboarding",
  briefing: "Briefing",
  creatives: "Criativos",
  campaigns: "Campanhas",
  meetings: "Reuniões",
  reports: "Relatórios",
  documents: "Documentos",
};

const PROVISIONING_STATE_STATUS: Record<string, StatusKind> = {
  reserved: "loading",
  provisioning: "loading",
  active: "healthy",
  error: "error",
  ambiguous: "attention",
  missing: "attention",
  archived: "empty",
};

export default async function GoogleDriveProvisioningPage({
  searchParams,
}: DriveConfigPageProps) {
  const { projectCode, error, success, checked, drift } = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/app/configuracoes/google/drive");
  }

  if (!hasPermission(user.roles, "google.view")) {
    return <AccessDeniedState />;
  }

  const canManage = hasPermission(user.roles, "google.manage");
  const connection = await getGoogleConnection();
  const isConnected = connection && connection.status === "connected";

  const healthSummary = isConnected
    ? await getGoogleDriveHealthSummary(connection.id)
    : null;
  const existingMappings = isConnected
    ? await listGoogleDriveFoldersForConnection(connection.id)
    : [];

  const trimmedCode = projectCode?.trim();
  const project = trimmedCode
    ? await resolveProjectForProvisioning(trimmedCode)
    : null;
  const preview =
    project && isConnected
      ? await previewProjectFolderPlan({
          connectionId: connection.id,
          organizationId: user.organizationId,
          projectId: project.id,
          projectCode: project.projectCode,
          companyName: project.companyName,
        })
      : null;

  const allActive = preview
    ? preview.every((item) => item.existing?.provisioning_state === "active")
    : false;
  const anyExisting = preview ? preview.some((item) => item.existing) : false;

  return (
    <>
      <PageHeader
        eyebrow="Configurações"
        title="Google Drive — pastas de projeto"
        description="Provisionamento controlado de pastas reais no Google Drive para um projeto real por vez. Nenhum arquivo, formulário ou compartilhamento é criado por esta tela — só pastas."
      />

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {success === "pastas_provisionadas" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Árvore de pastas provisionada com sucesso para o projeto {projectCode}
          .
        </p>
      ) : null}
      {success === "drive_verificado" ? (
        <p className="rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-700 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300">
          Verificação concluída: {checked ?? 0} pasta(s) checada(s),{" "}
          {drift ?? 0} com diferença em relação ao Drive real.
        </p>
      ) : null}

      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Estado da conexão
        </h2>
        {!isConnected ? (
          <div className="mt-3 flex flex-col gap-2">
            <StatusBadge status="empty" label="Sem conexão ativa" />
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Conecte o Google Workspace em{" "}
              <a href="/app/configuracoes/google" className="underline">
                /app/configuracoes/google
              </a>{" "}
              antes de provisionar pastas.
            </p>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            <StatusBadge
              status="healthy"
              label={`Conectado — ${connection.googleAccountEmail}`}
            />
            {healthSummary ? (
              <dl className="grid gap-3 sm:grid-cols-5">
                <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Ativas
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.active}
                  </dd>
                </div>
                <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Em andamento
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.reservedOrProvisioning}
                  </dd>
                </div>
                <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Erro
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.error}
                  </dd>
                </div>
                <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Ambíguas
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.ambiguous}
                  </dd>
                </div>
                <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Ausentes
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.missing}
                  </dd>
                </div>
              </dl>
            ) : null}
            {canManage ? (
              <form action={verifyDriveTreeAction}>
                <input
                  type="hidden"
                  name="connectionId"
                  value={connection.id}
                />
                <SubmitButton
                  pendingLabel="Verificando..."
                  className="px-3 py-1 text-xs"
                >
                  Verificar árvore no Drive real
                </SubmitButton>
              </form>
            ) : null}
          </div>
        )}
      </Card>

      {isConnected ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Pré-visualizar provisionamento de um projeto real
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Digite o código de 5 dígitos de um projeto real já existente na AV.
            Nenhuma pasta é criada só por pré-visualizar.
          </p>
          <form method="get" className="mt-3 flex gap-2">
            <input
              type="text"
              name="projectCode"
              defaultValue={trimmedCode}
              placeholder="00001"
              pattern="[0-9]{5}"
              maxLength={5}
              required
              className="w-32 rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="submit"
              className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 dark:border-zinc-700 dark:text-zinc-50"
            >
              Pré-visualizar
            </button>
          </form>

          {trimmedCode && !project ? (
            <p className="mt-3 text-sm text-red-700 dark:text-red-400">
              Nenhum projeto real com o código {trimmedCode} foi encontrado
              nesta organização.
            </p>
          ) : null}

          {project && preview ? (
            <div className="mt-4 flex flex-col gap-3">
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                Projeto:{" "}
                <strong>
                  {project.projectCode} — {project.companyName}
                </strong>{" "}
                · Conta Google: <strong>{connection.googleAccountEmail}</strong>{" "}
                · Total de pastas: <strong>{preview.length}</strong>
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {preview.map(({ node, existing }) => (
                  <li
                    key={node.kind}
                    className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                  >
                    <StatusBadge
                      status={
                        existing
                          ? (PROVISIONING_STATE_STATUS[
                              existing.provisioning_state
                            ] ?? "empty")
                          : "empty"
                      }
                      label={
                        existing ? existing.provisioning_state : "será criada"
                      }
                    />
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {FOLDER_KIND_LABEL[node.kind]}:
                    </span>
                    <span className="font-medium text-zinc-950 dark:text-zinc-50">
                      {node.name}
                    </span>
                    {existing?.provisioning_state === "active" &&
                    existing.external_folder_id &&
                    (canManage || hasPermission(user.roles, "google.view")) ? (
                      <a
                        href={`https://drive.google.com/drive/folders/${existing.external_folder_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto text-xs underline"
                      >
                        Abrir no Drive
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>

              {allActive ? (
                <p className="text-sm text-emerald-700 dark:text-emerald-300">
                  Esta árvore já está totalmente provisionada — nada será
                  recriado.
                </p>
              ) : canManage ? (
                <form
                  action={provisionProjectFoldersAction}
                  className="flex flex-col gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800"
                >
                  <input
                    type="hidden"
                    name="connectionId"
                    value={connection.id}
                  />
                  <input type="hidden" name="projectId" value={project.id} />
                  <input
                    type="hidden"
                    name="projectCode"
                    value={project.projectCode}
                  />
                  <input
                    type="hidden"
                    name="companyName"
                    value={project.companyName}
                  />
                  <label className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      name="confirm"
                      value="true"
                      required
                      className="mt-1"
                    />
                    <span>
                      Confirmo que quero criar{" "}
                      {anyExisting
                        ? "as pastas ainda pendentes"
                        : "estas " + preview.length + " pastas"}{" "}
                      reais no Google Drive da conta{" "}
                      <strong>{connection.googleAccountEmail}</strong>, para o
                      projeto real{" "}
                      <strong>
                        {project.projectCode} — {project.companyName}
                      </strong>
                      , com os nomes exatos listados acima. Esta ação chama a
                      API real do Google Drive.
                    </span>
                  </label>
                  <SubmitButton pendingLabel="Provisionando...">
                    Provisionar pastas reais
                  </SubmitButton>
                </form>
              ) : (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Só o proprietário pode confirmar o provisionamento real.
                </p>
              )}
            </div>
          ) : null}
        </Card>
      ) : null}

      {isConnected && existingMappings.length > 0 ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Mapeamentos existentes nesta organização
          </h2>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {existingMappings.map((row) => (
              <li
                key={row.id}
                className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <StatusBadge
                  status={
                    PROVISIONING_STATE_STATUS[row.provisioning_state] ?? "empty"
                  }
                  label={row.provisioning_state}
                />
                <span className="text-zinc-500 dark:text-zinc-400">
                  {FOLDER_KIND_LABEL[row.folder_kind as DriveFolderKind] ??
                    row.folder_kind}
                  :
                </span>
                <span className="font-medium text-zinc-950 dark:text-zinc-50">
                  {row.actual_last_known_name ?? row.expected_name}
                </span>
                <span className="ml-auto text-xs text-zinc-500 dark:text-zinc-400">
                  {describeDriftStatus(row.last_verification_status)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
