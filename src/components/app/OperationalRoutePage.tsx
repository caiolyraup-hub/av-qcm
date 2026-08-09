import Link from "next/link";
import { Card } from "@/components/ui/Card";
import {
  ROUTE_INFORMATION,
  type FutureAction,
  type RouteConnection,
  type RouteInformationArchitecture,
} from "@/config/information-architecture";
import { getAppRoute } from "@/config/navigation";
import type { AppRouteKey } from "@/config/navigation";
import { PageHeader } from "./PageHeader";
import { StateBlock } from "./StateBlock";
import { StatusBadge } from "./StatusBadge";

interface OperationalRoutePageProps {
  routeKey: Exclude<AppRouteKey, "hoje" | "av" | "rosa" | "admin">;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function FutureActionItem({ action }: { action: FutureAction }) {
  if (action.href && !action.disabledReason) {
    return (
      <Link
        href={action.href}
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        {action.label}
      </Link>
    );
  }

  const reasonId = action.disabledReason
    ? `future-action-reason-${slugify(action.label)}`
    : undefined;

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled
        aria-describedby={reasonId}
        className="rounded-md border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-500 disabled:cursor-not-allowed dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
      >
        {action.label}
      </button>
      {action.disabledReason ? (
        <p id={reasonId} className="text-xs text-zinc-500 dark:text-zinc-400">
          {action.disabledReason}
        </p>
      ) : null}
    </div>
  );
}

function ConnectionItem({ connection }: { connection: RouteConnection }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          {connection.label}
        </p>
        <StatusBadge status={connection.status} />
      </div>
      <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {connection.description}
      </p>
    </>
  );

  if (connection.href) {
    return (
      <Link
        href={connection.href}
        className="block rounded-md border border-zinc-200 bg-white p-4 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      {content}
    </div>
  );
}

export function OperationalRoutePage({ routeKey }: OperationalRoutePageProps) {
  const route = getAppRoute(routeKey);
  const information: RouteInformationArchitecture = ROUTE_INFORMATION[routeKey];

  return (
    <>
      <PageHeader
        eyebrow={route.label}
        title={route.title}
        description={route.description}
        actions={<StatusBadge status="blocked" label="Dados reais ausentes" />}
      />

      <Card className="p-4">
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {information.notice}
        </p>
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        {information.sections.map((section) => (
          <StateBlock
            key={section.title}
            status={section.status}
            title={section.title}
            description={`${section.description} ${section.items.join(" ")}`}
          />
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.72fr)]">
        <Card>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Próximas ações previstas
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Ações que orientam a navegação, sem executar workflow real nesta
            sessão.
          </p>
          <div className="mt-4 flex flex-wrap items-start gap-2">
            {information.futureActions.map((action) => (
              <FutureActionItem key={action.label} action={action} />
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Indisponível agora
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            {information.unavailable.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="text-zinc-400">
                  -
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section>
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Conexões com outras áreas
        </h2>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {information.connections.map((connection) => (
            <ConnectionItem key={connection.label} connection={connection} />
          ))}
        </div>
      </section>
    </>
  );
}
