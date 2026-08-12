import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { AssistantPanel } from "@/components/app/AssistantPanel";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { TODAY_SECTIONS } from "@/config/information-architecture";
import { getCurrentUser } from "@/server/auth/current-user";
import { listTasksDueToday } from "@/server/tasks/queries";
import { TASK_STATUS_KIND, TASK_STATUS_LABELS } from "@/lib/tasks/labels";

// Always re-checks the session. The /app layout redirects unauthenticated
// access before this page renders.
// redirect("/login?next=/app") lives in src/app/app/layout.tsx.
export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const tasksDueToday = await listTasksDueToday();

  return (
    <>
      <PageHeader
        eyebrow="Hoje"
        title={`Olá, ${user.fullName}`}
        description="Central operacional do dia. Aqui a equipe entende o que precisa de atenção e usa a AV como caminho principal para analisar, revisar e autorizar ações."
        actions={<StatusBadge status="blocked" label="Dados reais ausentes" />}
      />

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <AssistantPanel
          assistantName={user.assistantName ?? "AV"}
          ownerName={user.fullName}
        />

        <Card>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Caminhos rápidos
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Atalhos para as áreas que vão alimentar a conversa com a AV. Eles
            não executam automações reais nesta sessão.
          </p>
          <div className="mt-4 grid gap-2">
            <Link
              href="/app/av"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Conversar com a AV
            </Link>
            <Link
              href="/app/clientes/00000"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Ver modelo Cliente 360
            </Link>
            <Link
              href="/app/producao"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Revisar tarefas reais
            </Link>
          </div>
        </Card>
      </section>

      <section>
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Tarefas de hoje (dados reais)
        </h2>
        {tasksDueToday.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Nenhuma tarefa com prazo para hoje visível para sua conta.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {tasksDueToday.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
              >
                <span className="text-zinc-900 dark:text-zinc-100">
                  {task.title}
                  {task.dueTime ? ` · ${task.dueTime}` : ""}
                </span>
                <StatusBadge
                  status={TASK_STATUS_KIND[task.status]}
                  label={TASK_STATUS_LABELS[task.status]}
                />
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/app/producao"
          className="mt-3 inline-block text-xs font-medium text-zinc-600 underline-offset-2 hover:underline dark:text-zinc-400"
        >
          Ver todas as tarefas em Produção
        </Link>
      </section>

      <section>
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          O que mais precisa de atenção?
        </h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {TODAY_SECTIONS.map((section) => (
            <StateBlock
              key={section.title}
              status={section.status}
              title={section.title}
              description={`${section.description} ${section.items.join(" ")}`}
            />
          ))}
        </div>
      </section>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Estado atual
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Projetos e tarefas já usam dados reais do banco. IA, Trello, Google,
          Cremona, Meta Ads e rotinas automáticas ainda não estão conectados.
        </p>
      </Card>
    </>
  );
}
