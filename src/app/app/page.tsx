import { Card } from "@/components/ui/Card";
import { AssistantPanel } from "@/components/app/AssistantPanel";
import { MetricTile } from "@/components/app/MetricTile";
import { PageHeader } from "@/components/app/PageHeader";
import { TaskList } from "@/components/app/TaskList";
import { getCurrentUser } from "@/server/auth/current-user";
import { DEMO_NOTICE, TODAY_METRICS, TODAY_TASKS } from "@/lib/demo/shell-data";

// Always re-checks the session. The /app layout redirects unauthenticated
// access before this page renders.
// redirect("/login?next=/app") lives in src/app/app/layout.tsx.
export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  return (
    <>
      <PageHeader
        eyebrow="Hoje"
        title={`Olá, ${user.fullName}`}
        description="Central operacional do dia. A AV fica em primeiro plano para orientar análise, pendências e próximas ações."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TODAY_METRICS.map((metric) => (
          <MetricTile key={metric.label} {...metric} />
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.75fr)]">
        <AssistantPanel
          assistantName={user.assistantName ?? "AV"}
          ownerName={user.fullName}
        />

        <Card className="p-5">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Precisa ser feito hoje
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Lista de demonstração para o shell operacional.
          </p>
          <TaskList items={TODAY_TASKS} />
        </Card>
      </section>

      <Card className="p-4">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {DEMO_NOTICE}
        </p>
      </Card>
    </>
  );
}
