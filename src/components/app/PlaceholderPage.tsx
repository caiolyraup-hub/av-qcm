import { Card } from "@/components/ui/Card";
import type { StatusKind } from "./StatusBadge";
import { MetricTile } from "./MetricTile";
import { PageHeader } from "./PageHeader";
import {
  AccessDeniedState,
  EmptyState,
  ErrorState,
  LoadingState,
  StateBlock,
} from "./StateBlock";

interface PlaceholderMetric {
  label: string;
  value: string;
  status: StatusKind;
}

interface PlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
  metrics: PlaceholderMetric[];
}

export function PlaceholderPage({
  eyebrow,
  title,
  description,
  metrics,
}: PlaceholderPageProps) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <section className="grid gap-4 md:grid-cols-3">
        {metrics.map((metric) => (
          <MetricTile
            key={metric.label}
            label={metric.label}
            value={metric.value}
            status={metric.status}
            helper="Placeholder sem dado real conectado."
          />
        ))}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Estrutura preparada
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Esta área já usa o shell interno, a navegação comum e os estados
            visuais padronizados. O conteúdo operacional real entra nas sessões
            correspondentes do cronograma.
          </p>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <EmptyState />
          <LoadingState />
          <ErrorState />
          <AccessDeniedState />
        </div>
      </section>
      <section className="grid gap-3 md:grid-cols-4">
        <StateBlock
          status="attention"
          title="Atenção"
          description="Ponto que exige leitura do gestor."
        />
        <StateBlock
          status="risk"
          title="Risco"
          description="Algo pode comprometer prazo ou qualidade."
        />
        <StateBlock
          status="critical"
          title="Crítico"
          description="Demanda prioridade operacional."
        />
        <StateBlock
          status="blocked"
          title="Bloqueado"
          description="Depende de uma ação ou decisão humana."
        />
      </section>
    </>
  );
}
