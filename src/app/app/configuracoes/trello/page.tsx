import { redirect } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { Card } from "@/components/ui/Card";
import type { StatusKind } from "@/types/ui";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { listAssignableProjects } from "@/server/tasks/queries";
import {
  getDateOnlyDuePolicy,
  getDateOnlyFixedHour,
  isCardDescriptionSyncApproved,
  isTrelloConfigured,
} from "@/server/trello/config";
import { getLiveTrelloConnectionState } from "@/server/trello/status";
import {
  getTrelloHealthSummary,
  listActionableTrelloOutbox,
  listTaskTrelloLinks,
  listTasksWithoutTrelloLink,
  listTrelloBoardLinks,
} from "@/server/trello/queries";
import { computeCardDueIso } from "@/server/trello/provisioning";
import {
  forceRetryOutboxItemAction,
  provisionTrelloBoardAction,
  runManualTrelloSyncAction,
  syncOneTaskAction,
} from "@/server/trello/actions";
import { TASK_STATUS_LIST_NAMES, TASK_STATUS_ORDER } from "@/types/trello";
import type { TrelloBoardLinkSummary } from "@/types/trello";

// Sempre reavalia sessão, permissão e o estado real de conexão com o Trello.
export const dynamic = "force-dynamic";

interface TrelloConfigPageProps {
  searchParams: Promise<{
    error?: string;
    success?: string;
    processed?: string;
    succeeded?: string;
    failed?: string;
  }>;
}

const BOARD_STATE_LABEL: Record<TrelloBoardLinkSummary["syncState"], string> = {
  not_configured: "Não configurado",
  pending: "Provisionamento pendente",
  connected: "Quadro conectado",
  error: "Erro recuperável",
  ambiguous: "Ambíguo — ação manual necessária no Trello",
};

const BOARD_STATE_STATUS: Record<
  TrelloBoardLinkSummary["syncState"],
  StatusKind
> = {
  not_configured: "empty",
  pending: "loading",
  connected: "healthy",
  error: "error",
  ambiguous: "attention",
};

export default async function TrelloConfigPage({
  searchParams,
}: TrelloConfigPageProps) {
  const { error, success, processed, succeeded, failed } = await searchParams;

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/app/configuracoes/trello");
  }

  if (!hasPermission(user.roles, "trello.view")) {
    return <AccessDeniedState />;
  }

  const canManage = hasPermission(user.roles, "trello.manage");
  const configured = isTrelloConfigured();

  const connection = configured
    ? await getLiveTrelloConnectionState()
    : ({ state: "not_configured" } as const);

  const [boardLinks, candidateTasks, actionableOutbox, assignableProjects] =
    await Promise.all([
      listTrelloBoardLinks(),
      canManage ? listTasksWithoutTrelloLink() : Promise.resolve([]),
      canManage ? listActionableTrelloOutbox() : Promise.resolve([]),
      canManage ? listAssignableProjects() : Promise.resolve([]),
    ]);
  const [healthSummary, taskLinks] = canManage
    ? await Promise.all([getTrelloHealthSummary(), listTaskTrelloLinks()])
    : [null, []];

  const connectedBoards = boardLinks.filter(
    (link) => link.syncState === "connected",
  );
  const boardByContext = new Map(
    connectedBoards.map((link) => [link.projectId, link]),
  );

  const dateOnlyPolicy = getDateOnlyDuePolicy();
  const fixedHour = getDateOnlyFixedHour();
  const descriptionApproved = isCardDescriptionSyncApproved();

  return (
    <>
      <PageHeader
        eyebrow="Configurações"
        title="Trello"
        description="Provisionamento de quadro e projeção de tarefas reais da AV para o Trello. Nenhuma ação nesta tela é automática — cada mutação exige confirmação explícita, e o Trello nunca é a fonte da verdade."
      />

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {success === "quadro_conectado" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Quadro provisionado/conectado com sucesso.
        </p>
      ) : null}
      {success === "card_sincronizado" ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Tarefa projetada no Trello com sucesso.
        </p>
      ) : null}
      {success === "sincronizacao_executada" ? (
        <p className="rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-700 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-300">
          Sincronização manual executada: {processed ?? 0} item(ns)
          processado(s), {succeeded ?? 0} com sucesso, {failed ?? 0} com falha
          (voltam para a fila pendente).
        </p>
      ) : null}

      {/* Estado de conexão — leitura em tempo real, nunca em cache. */}
      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Estado da conexão
        </h2>
        <div className="mt-3">
          {connection.state === "not_configured" ? (
            <div className="flex flex-col gap-2">
              <StatusBadge status="empty" label="Não configurado" />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Nenhuma credencial encontrada. Configure a credencial do Trello
                diretamente no ambiente local do servidor. Nunca cole esse valor
                em conversa, log, print ou documentação.
              </p>
            </div>
          ) : connection.state === "error" ? (
            <div className="flex flex-col gap-2">
              <StatusBadge status="error" label="Erro de conexão" />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {connection.message}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <StatusBadge status="healthy" label="Conexão verificada" />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Autenticado como <strong>{connection.username}</strong>.
                Workspaces acessíveis:{" "}
                {connection.workspaces.length === 0
                  ? "nenhum"
                  : connection.workspaces
                      .map((workspace) => workspace.displayName)
                      .join(", ")}
                .
              </p>
            </div>
          )}
        </div>
      </Card>

      {canManage && healthSummary ? (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Saúde da integração
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                A AV é a fonte da verdade. A sincronização automática em segundo
                plano não está ativa e webhooks do Trello não estão ativos.
              </p>
            </div>
            <StatusBadge
              status={
                healthSummary.blockedOrAmbiguousCount > 0
                  ? "attention"
                  : "healthy"
              }
              label={
                healthSummary.blockedOrAmbiguousCount > 0
                  ? "Ação manual necessária"
                  : "Sem bloqueios conhecidos"
              }
            />
          </div>

          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                Cards vinculados
              </dt>
              <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {healthSummary.linkedCardCount}
              </dd>
            </div>
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                Fila pendente elegível
              </dt>
              <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {healthSummary.pendingOutboxCount}
              </dd>
            </div>
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                Aguardando retry
              </dt>
              <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {healthSummary.retryWaitingCount}
              </dd>
            </div>
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                Bloqueados/ambíguos
              </dt>
              <dd className="mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {healthSummary.blockedOrAmbiguousCount}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
            Última reconciliação:{" "}
            {healthSummary.lastReconciliationAt ?? "nunca"} · Última
            sincronização bem-sucedida:{" "}
            {healthSummary.lastSuccessfulSyncAt ?? "nunca"}.
          </p>
        </Card>
      ) : null}

      {/* Quadros mapeados — org-wide e por projeto. */}
      <Card>
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Quadros vinculados
        </h2>
        {boardLinks.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Nenhum quadro provisionado ainda.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {boardLinks.map((link) => (
              <li
                key={link.id}
                className="rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {link.projectCode
                      ? `${link.companyName ?? ""} (${link.projectCode})`
                      : "Contexto organizacional (sem projeto)"}
                  </span>
                  <StatusBadge
                    status={BOARD_STATE_STATUS[link.syncState]}
                    label={BOARD_STATE_LABEL[link.syncState]}
                  />
                </div>
                {link.externalBoardUrl ? (
                  <a
                    href={link.externalBoardUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1 inline-block text-xs text-sky-700 underline dark:text-sky-400"
                  >
                    Abrir quadro no Trello
                  </a>
                ) : null}
                {link.lastErrorCategory ? (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    Última falha: {link.lastErrorCategory}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {!canManage ? (
        <Card>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Sua conta pode visualizar esta tela, mas não tem permissão para
            configurar ou sincronizar o Trello (restrito a
            proprietário/administrador).
          </p>
        </Card>
      ) : null}

      {canManage && connection.state === "connected" ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Provisionar novo quadro
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Cria (ou adota, se já existir um quadro com o marcador desta AV) um
            quadro real no workspace selecionado, com exatamente estas quatro
            listas, nesta ordem:{" "}
            {TASK_STATUS_ORDER.map(
              (status) => TASK_STATUS_LIST_NAMES[status],
            ).join(" → ")}
            .
          </p>

          <form
            action={provisionTrelloBoardAction}
            className="mt-4 flex flex-col gap-4"
          >
            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Contexto
              <select
                name="projectCode"
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              >
                <option value="">
                  Organizacional (sem projeto — quadro único)
                </option>
                {assignableProjects.map((project) => (
                  <option key={project.projectCode} value={project.projectCode}>
                    {project.companyName} ({project.projectCode})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Workspace do Trello
              <select
                name="workspaceId"
                required
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              >
                <option value="">Selecione...</option>
                {connection.workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.displayName}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Nome do quadro
              <input
                type="text"
                name="boardName"
                required
                minLength={3}
                maxLength={100}
                placeholder="QCM — Empresa — 00000"
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>

            <label className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                name="confirm"
                value="true"
                required
                className="mt-1"
              />
              <span>
                Confirmo a criação (ou adoção) deste quadro real no Trello, com
                as quatro listas acima. Esta ação chama a API real do Trello.
              </span>
            </label>

            <div>
              <SubmitButton pendingLabel="Provisionando...">
                Provisionar quadro
              </SubmitButton>
            </div>
          </form>
        </Card>
      ) : null}

      {canManage && connectedBoards.length > 0 ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Projetar uma tarefa real
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Contrato de campos enviados ao card: título da tarefa, lista =
            estado atual, código do projeto (se houver), prazo (
            {descriptionApproved
              ? "descrição incluída"
              : "descrição NÃO incluída"}
            , política de prazo sem horário:{" "}
            {dateOnlyPolicy === "none"
              ? "nenhum prazo enviado"
              : dateOnlyPolicy}
            {dateOnlyPolicy === "fixed_hour" ? ` às ${fixedHour}h` : ""}) e o
            marcador de sincronização da AV.
          </p>

          {candidateTasks.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              Nenhuma tarefa ativa sem card do Trello no momento.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {candidateTasks.map((task) => {
                const board = boardByContext.get(task.projectId);
                const due = computeCardDueIso({
                  dueDate: task.dueDate,
                  dueTime: task.dueTime,
                  dateOnlyPolicy,
                  fixedHour,
                });

                return (
                  <li
                    key={task.id}
                    className="rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                  >
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                      {task.title}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Projeto: {task.projectCode ?? "nenhum (organizacional)"} ·
                      Lista destino:{" "}
                      {TASK_STATUS_LIST_NAMES[
                        task.status as keyof typeof TASK_STATUS_LIST_NAMES
                      ] ?? task.status}{" "}
                      · Prazo enviado: {due ?? "nenhum"}
                    </p>

                    {!board ? (
                      <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                        Quadro não configurado para este contexto — provisione o
                        quadro acima antes de sincronizar.
                      </p>
                    ) : (
                      <form
                        action={syncOneTaskAction}
                        className="mt-2 flex items-center gap-3"
                      >
                        <input type="hidden" name="taskId" value={task.id} />
                        <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                          <input
                            type="checkbox"
                            name="confirm"
                            value="true"
                            required
                          />
                          Confirmo a criação deste card real no Trello.
                        </label>
                        <SubmitButton
                          pendingLabel="Sincronizando..."
                          className="px-3 py-1 text-xs"
                        >
                          Sincronizar
                        </SubmitButton>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : null}

      {canManage && taskLinks.length > 0 ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Reconciliação de cards vinculados
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            A prévia é somente leitura: compara o estado atual da tarefa na AV
            com o card real do Trello antes de qualquer correção.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {taskLinks.map((link) => (
              <li
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {link.taskTitle ?? link.taskId}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Estado AV: {link.taskStatus ?? "não encontrado"} · Sync:{" "}
                    {link.syncState} · Última checagem:{" "}
                    {link.lastReconciliationStatus ?? "nunca"}
                    {link.lastErrorCategory
                      ? ` · Falha segura: ${link.lastErrorCategory}`
                      : ""}
                  </p>
                </div>
                <Link
                  href={`/app/configuracoes/trello/tarefas/${link.taskId}`}
                  className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Abrir reconciliação
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {canManage ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Fila de sincronização pendente
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Mudanças em tarefas já projetadas ficam nesta fila até uma
            sincronização manual — não há worker automático nem execução em
            segundo plano. Eventos pendentes da mesma tarefa são coalescidos em
            uma única leitura do estado atual da AV.
          </p>

          {actionableOutbox.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              Nenhum item pendente.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {actionableOutbox.map((item) => (
                <li
                  key={item.id}
                  className="text-sm text-zinc-700 dark:text-zinc-300"
                >
                  {item.taskTitle} — {item.operation} ({item.status}, tentativa{" "}
                  {item.attemptCount})
                  {item.lastErrorCategory
                    ? ` — última falha: ${item.lastErrorCategory}`
                    : ""}
                  {item.nextEligibleRetryAt
                    ? ` — próxima tentativa elegível: ${item.nextEligibleRetryAt}`
                    : ""}
                  {item.status === "failed" || item.nextEligibleRetryAt ? (
                    <form
                      action={forceRetryOutboxItemAction}
                      className="mt-2 flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="outboxId" value={item.id} />
                      <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          name="confirm"
                          value="true"
                          required
                        />
                        Confirmo tentar novamente este item agora.
                      </label>
                      <SubmitButton
                        pendingLabel="Tentando..."
                        className="px-3 py-1 text-xs"
                      >
                        Tentar agora
                      </SubmitButton>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          {actionableOutbox.length > 0 ? (
            <form action={runManualTrelloSyncAction} className="mt-4">
              <SubmitButton pendingLabel="Sincronizando...">
                Processar até 5 tarefas pendentes agora
              </SubmitButton>
            </form>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
