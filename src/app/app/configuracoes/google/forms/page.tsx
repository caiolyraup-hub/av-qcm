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
import {
  getGoogleFormForProject,
  getGoogleFormsHealthSummary,
  listGoogleFormsForConnection,
  resolveProjectForFormProvisioning,
} from "@/server/google/formsQueries";
import {
  provisionOnboardingFormAction,
  verifyFormsTreeAction,
} from "@/server/google/formsActions";
import { describeFormsDriftStatus } from "@/server/google/formsErrors";
import {
  ONBOARDING_FORM_INTRO_NOTICE,
  ONBOARDING_FORM_QUESTIONS,
  ONBOARDING_FORM_SECTIONS,
  ONBOARDING_TEMPLATE_VERSION,
  ONBOARDING_TOTAL_QUESTIONS,
  ONBOARDING_TOTAL_SECTIONS,
  buildOnboardingDriveFileName,
  buildOnboardingFormTitle,
  computeOnboardingTemplateDigest,
} from "@/server/google/formsStructure";

// Sempre reavalia sessão, permissão e o estado real do formulário — nunca em cache.
export const dynamic = "force-dynamic";

interface FormsConfigPageProps {
  searchParams: Promise<{
    projectCode?: string;
    error?: string;
    success?: string;
    checked?: string;
    drift?: string;
  }>;
}

const PROVISIONING_STATE_STATUS: Record<string, StatusKind> = {
  reserved: "loading",
  creating: "loading",
  created_unverified: "loading",
  configuring: "loading",
  moving: "loading",
  active_unpublished: "healthy",
  error: "error",
  ambiguous: "attention",
  drifted: "attention",
  missing: "attention",
  archived: "empty",
};

export default async function GoogleFormsProvisioningPage({
  searchParams,
}: FormsConfigPageProps) {
  const { projectCode, error, success, checked, drift } = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/app/configuracoes/google/forms");
  }

  if (!hasPermission(user.roles, "google.view")) {
    return <AccessDeniedState />;
  }

  const canManage = hasPermission(user.roles, "google.manage");
  const connection = await getGoogleConnection();
  const isConnected = connection && connection.status === "connected";

  const healthSummary = isConnected
    ? await getGoogleFormsHealthSummary(connection.id)
    : null;
  const existingMappings = isConnected
    ? await listGoogleFormsForConnection(connection.id)
    : [];

  const trimmedCode = projectCode?.trim();
  const project =
    trimmedCode && isConnected
      ? await resolveProjectForFormProvisioning(trimmedCode, connection.id)
      : null;
  const existingForm = project
    ? await getGoogleFormForProject(project.id)
    : null;

  const approvedTitle = project
    ? buildOnboardingFormTitle(project.projectCode, project.companyName)
    : null;
  const expectedDriveFileName = project
    ? buildOnboardingDriveFileName(project.projectCode, project.companyName)
    : null;
  const templateDigest = computeOnboardingTemplateDigest();

  return (
    <>
      <PageHeader
        eyebrow="Configurações"
        title="Google Forms — formulário de onboarding"
        description="Provisionamento controlado de exatamente um formulário real, não publicado, por projeto real. Nenhuma resposta é coletada, nenhum compartilhamento é configurado por esta tela."
      />

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {success === "formulario_provisionado" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Formulário de onboarding provisionado com sucesso para o projeto{" "}
          {projectCode}.
        </p>
      ) : null}
      {success === "formularios_verificados" ? (
        <p className="rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-700 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300">
          Verificação concluída: {checked ?? 0} formulário(s) checado(s),{" "}
          {drift ?? 0} com diferença em relação ao Google real.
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
              antes de provisionar um formulário.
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
                    Ativos
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.activeUnpublished}
                  </dd>
                </div>
                <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Em andamento
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.inProgress}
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
                    Ambíguos/diferença
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                    {healthSummary.ambiguousOrDrifted}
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
              <form action={verifyFormsTreeAction}>
                <input
                  type="hidden"
                  name="connectionId"
                  value={connection.id}
                />
                <SubmitButton
                  pendingLabel="Verificando..."
                  className="px-3 py-1 text-xs"
                >
                  Verificar formulários no Google real
                </SubmitButton>
              </form>
            ) : null}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Template aprovado — onboarding v{ONBOARDING_TEMPLATE_VERSION}
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {ONBOARDING_TOTAL_SECTIONS} seções, {ONBOARDING_TOTAL_QUESTIONS}{" "}
          perguntas. Digest:{" "}
          <code className="text-xs">{templateDigest.slice(0, 16)}…</code>
        </p>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {ONBOARDING_FORM_INTRO_NOTICE}
        </p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {ONBOARDING_FORM_SECTIONS.map((section) => (
            <li key={section.key}>
              <span className="font-medium text-zinc-950 dark:text-zinc-50">
                {section.title}
              </span>
              <ul className="mt-1 flex flex-col gap-0.5 pl-4 text-xs text-zinc-600 dark:text-zinc-400">
                {ONBOARDING_FORM_QUESTIONS.filter(
                  (question) => question.sectionKey === section.key,
                ).map((question) => (
                  <li key={question.key}>
                    {question.title}
                    {question.required ? "" : " (opcional)"}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Card>

      {isConnected ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Pré-visualizar provisionamento de um projeto real
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Digite o código de 5 dígitos de um projeto real já existente na AV,
            com a árvore de pastas do Drive já provisionada. Nenhum formulário é
            criado só por pré-visualizar.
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
              nesta organização com a pasta &quot;01 — Onboarding&quot; já
              ativa. Provisione e verifique a árvore de pastas do Drive primeiro
              em{" "}
              <a href="/app/configuracoes/google/drive" className="underline">
                /app/configuracoes/google/drive
              </a>
              .
            </p>
          ) : null}

          {project && approvedTitle && expectedDriveFileName ? (
            <div className="mt-4 flex flex-col gap-3">
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Projeto
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    {project.projectCode} — {project.companyName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Conta Google
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    {connection.googleAccountEmail}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Título do formulário
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    {approvedTitle}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Nome do arquivo no Drive
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    {expectedDriveFileName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Pasta de destino
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    01 — Onboarding
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                    Total de recursos reais criados
                  </dt>
                  <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                    1 (um formulário, não publicado)
                  </dd>
                </div>
              </dl>

              {existingForm ? (
                <div className="flex items-center gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  <StatusBadge
                    status={
                      PROVISIONING_STATE_STATUS[
                        existingForm.provisioning_state
                      ] ?? "empty"
                    }
                    label={existingForm.provisioning_state}
                  />
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    Já existe um mapeamento para este projeto — repetir a
                    confirmação nunca cria um segundo formulário.
                  </span>
                </div>
              ) : null}

              {existingForm?.provisioning_state === "active_unpublished" ? (
                <p className="text-sm text-emerald-700 dark:text-emerald-300">
                  Este formulário já está totalmente provisionado — nada será
                  recriado.
                </p>
              ) : canManage ? (
                <form
                  action={provisionOnboardingFormAction}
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
                  <input
                    type="hidden"
                    name="destinationFolderMappingId"
                    value={project.onboardingFolderMappingId}
                  />
                  <input
                    type="hidden"
                    name="destinationFolderExternalId"
                    value={project.onboardingFolderExternalId}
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
                      Confirmo que quero criar exatamente 1 (um) formulário
                      real, <strong>não publicado</strong>, no Google Forms da
                      conta <strong>{connection.googleAccountEmail}</strong>,
                      para o projeto real{" "}
                      <strong>
                        {project.projectCode} — {project.companyName}
                      </strong>
                      , com o título <strong>{approvedTitle}</strong>, template
                      onboarding v{ONBOARDING_TEMPLATE_VERSION} (
                      {ONBOARDING_TOTAL_QUESTIONS} perguntas), movido para a
                      pasta &quot;01 — Onboarding&quot; no Drive. Esta ação
                      chama a API real do Google. Nenhuma resposta, permissão de
                      compartilhamento ou planilha vinculada é configurada.
                    </span>
                  </label>
                  <SubmitButton pendingLabel="Provisionando...">
                    Provisionar formulário real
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
                <span className="font-medium text-zinc-950 dark:text-zinc-50">
                  {row.actual_last_known_drive_file_name ??
                    row.expected_drive_file_name}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  ({row.publish_state})
                </span>
                <span className="ml-auto text-xs text-zinc-500 dark:text-zinc-400">
                  {describeFormsDriftStatus(row.last_verification_status)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
