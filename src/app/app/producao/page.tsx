import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import {
  listAccessibleTasks,
  listAssignableProjects,
  listAssignableUsers,
} from "@/server/tasks/queries";
import {
  archiveTaskAction,
  createTaskAction,
  updateTaskDetailsAction,
  updateTaskStatusAction,
} from "@/server/tasks/actions";
import {
  NEXT_STATUS_ACTIONS,
  TASK_STATUS_KIND,
  TASK_STATUS_LABELS,
} from "@/lib/tasks/labels";

// Sempre reavalia a sessão e a lista real de tarefas.
export const dynamic = "force-dynamic";

const RETURN_TO = "/app/producao";

const SUCCESS_MESSAGES: Record<string, string> = {
  criada: "Tarefa criada com sucesso.",
  atualizada: "Tarefa atualizada com sucesso.",
  arquivada: "Tarefa arquivada com sucesso.",
};

interface ProducaoPageProps {
  searchParams: Promise<{ error?: string; success?: string }>;
}

export default async function ProducaoPage({
  searchParams,
}: ProducaoPageProps) {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const { error, success } = await searchParams;

  const canCreate = hasPermission(user.roles, "tasks.create");
  const canEdit = hasPermission(user.roles, "tasks.edit");
  const canComplete = hasPermission(user.roles, "tasks.complete");
  const canArchive = hasPermission(user.roles, "tasks.archive");

  const [tasks, assignableUsers, assignableProjects] = await Promise.all([
    listAccessibleTasks(),
    canCreate || canEdit ? listAssignableUsers() : Promise.resolve([]),
    canCreate ? listAssignableProjects() : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Produção"
        title="Tarefas"
        description="Tarefas reais visíveis para a sua conta. A AV é a fonte da verdade — o Trello, quando conectado, será só um espelho."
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

      {canCreate ? (
        <Card>
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Nova tarefa
          </h2>
          <form action={createTaskAction} className="mt-3 flex flex-col gap-4">
            <input type="hidden" name="returnTo" value={RETURN_TO} />

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Título
              <input
                type="text"
                name="title"
                required
                maxLength={200}
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Descrição (opcional)
              <textarea
                name="description"
                rows={2}
                maxLength={2000}
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
                Projeto (opcional — deixe em branco para tarefa da organização)
                <select
                  name="projectCode"
                  defaultValue=""
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                >
                  <option value="">Nenhum (tarefa da organização)</option>
                  {assignableProjects.map((project) => (
                    <option
                      key={project.projectCode}
                      value={project.projectCode}
                    >
                      {project.projectCode} · {project.companyName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
                Responsável (opcional)
                <select
                  name="responsibleUserId"
                  defaultValue=""
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                >
                  <option value="">Sem responsável definido</option>
                  {assignableUsers.map((assignable) => (
                    <option key={assignable.id} value={assignable.id}>
                      {assignable.fullName}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
                Prazo — data (opcional)
                <input
                  type="date"
                  name="dueDate"
                  className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
                Prazo — hora (opcional)
                <input
                  type="time"
                  name="dueTime"
                  aria-describedby="due-time-help"
                  className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                />
              </label>
            </div>
            <p
              id="due-time-help"
              className="text-xs text-zinc-500 dark:text-zinc-400"
            >
              Horário em America/Maceio. Só pode ser definido junto com uma
              data.
            </p>

            <div>
              <SubmitButton pendingLabel="Criando tarefa...">
                Criar tarefa
              </SubmitButton>
            </div>
          </form>
        </Card>
      ) : null}

      {tasks.length === 0 ? (
        <StateBlock
          status="empty"
          title="Nenhuma tarefa visível"
          description="Ainda não há tarefas reais que sua conta possa ver. Quando uma tarefa for criada e você tiver acesso a ela, ela aparecerá aqui."
        />
      ) : (
        <section className="flex flex-col gap-3">
          {tasks.map((task) => (
            <Card key={task.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {task.title}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {task.projectCode
                      ? `${task.projectCode} · ${task.companyName}`
                      : "Tarefa da organização"}
                    {task.responsibleName
                      ? ` · Responsável: ${task.responsibleName}`
                      : " · Sem responsável"}
                    {task.dueDate ? ` · Prazo: ${task.dueDate}` : ""}
                    {task.dueTime ? ` ${task.dueTime}` : ""}
                  </p>
                  {task.description ? (
                    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                      {task.description}
                    </p>
                  ) : null}
                </div>
                <StatusBadge
                  status={TASK_STATUS_KIND[task.status]}
                  label={TASK_STATUS_LABELS[task.status]}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {canComplete &&
                  NEXT_STATUS_ACTIONS[task.status].map((action) => (
                    <form key={action.status} action={updateTaskStatusAction}>
                      <input type="hidden" name="taskId" value={task.id} />
                      <input
                        type="hidden"
                        name="newStatus"
                        value={action.status}
                      />
                      <input type="hidden" name="returnTo" value={RETURN_TO} />
                      <SubmitButton
                        pendingLabel="Salvando..."
                        className="!border !border-zinc-300 !bg-white !text-zinc-700 dark:!border-zinc-700 dark:!bg-zinc-900 dark:!text-zinc-300"
                      >
                        {action.label}
                      </SubmitButton>
                    </form>
                  ))}

                {canArchive && !task.archivedAt ? (
                  <form action={archiveTaskAction}>
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="returnTo" value={RETURN_TO} />
                    <button
                      type="submit"
                      className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      Arquivar
                    </button>
                  </form>
                ) : null}
              </div>

              {canEdit ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Editar responsável e prazo
                  </summary>
                  <form
                    action={updateTaskDetailsAction}
                    className="mt-2 grid gap-3 sm:grid-cols-3"
                  >
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="returnTo" value={RETURN_TO} />

                    <label className="flex flex-col gap-1 text-xs text-zinc-700 dark:text-zinc-300">
                      Responsável
                      <select
                        name="responsibleUserId"
                        defaultValue={task.responsibleUserId ?? ""}
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                      >
                        <option value="">Sem responsável</option>
                        {assignableUsers.map((assignable) => (
                          <option key={assignable.id} value={assignable.id}>
                            {assignable.fullName}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 text-xs text-zinc-700 dark:text-zinc-300">
                      Data do prazo
                      <input
                        type="date"
                        name="dueDate"
                        defaultValue={task.dueDate ?? ""}
                        className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs text-zinc-700 dark:text-zinc-300">
                      Hora do prazo
                      <input
                        type="time"
                        name="dueTime"
                        defaultValue={task.dueTime ?? ""}
                        className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                      />
                    </label>

                    <div className="sm:col-span-3">
                      <SubmitButton pendingLabel="Salvando...">
                        Salvar alterações
                      </SubmitButton>
                    </div>
                  </form>
                </details>
              ) : null}
            </Card>
          ))}
        </section>
      )}
    </>
  );
}
