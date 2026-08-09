import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { AssistantPanel } from "@/components/app/AssistantPanel";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState, StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { canUseRosa } from "@/server/auth/authorize";
import { getCurrentUser } from "@/server/auth/current-user";

// Sempre reavalia a sessão e o papel.
export const dynamic = "force-dynamic";

const ROSA_AREAS = [
  {
    title: "Visão geral da organização",
    status: "normal" as const,
    description:
      "Mostrará saúde da operação inteira quando projetos e métricas reais existirem.",
  },
  {
    title: "Projetos críticos",
    status: "risk" as const,
    description:
      "Levará do risco ao projeto ou gestor responsável, sem decisão automática.",
  },
  {
    title: "Gestores e capacidade observada",
    status: "attention" as const,
    description:
      "Capacidade será baseada em dados observados, ainda não validada em operação.",
  },
  {
    title: "Falhas de automação",
    status: "blocked" as const,
    description:
      "Trello, Google, Cremona e Meta Ads ainda não estão conectados.",
  },
  {
    title: "Custos de IA",
    status: "blocked" as const,
    description: "Não há camada de IA nem custo real registrado.",
  },
  {
    title: "Conversas corporativas",
    status: "blocked" as const,
    description:
      "Acesso futuro exige auditoria; conversas reais ainda não existem.",
  },
  {
    title: "Auditoria",
    status: "normal" as const,
    description:
      "A estrutura de auditoria existe no banco, mas a tela de consulta real ainda não.",
  },
  {
    title: "Usuários e permissões",
    status: "normal" as const,
    description:
      "A matriz de permissões existe em código; edição real em tela ainda não foi criada.",
  },
  {
    title: 'Modo "ver como usuário"',
    status: "blocked" as const,
    description:
      "Modo futuro será somente leitura e condicionado por permissão.",
  },
];

export default async function RosaPage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  if (!canUseRosa(user.roles)) {
    // AccessDeniedState renders "Acesso negado" inside the shared shell.
    return <AccessDeniedState />;
  }

  return (
    <>
      <PageHeader
        eyebrow="Rosa"
        title={`${user.assistantName ?? "Rosa"} · visão proprietária`}
        description="Área proprietária para a visão administrativa da organização. A rota continua condicionada a canUseRosa() e não consulta dados reais de projeto, conversa, gestor ou custo."
        actions={<StatusBadge status="blocked" label="Sem dados reais" />}
      />

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.78fr)]">
        <AssistantPanel
          assistantName={user.assistantName ?? "Rosa"}
          ownerName={user.fullName}
          compact
        />

        <Card>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Caminhos proprietários futuros
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Rosa deverá conectar risco, carteira, gestor, auditoria e conversa
            em um fluxo administrativo único, sempre com confirmação humana para
            ações sensíveis.
          </p>
          <div className="mt-4 grid gap-2">
            <Link
              href="/app/carteira"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Ver estrutura da carteira
            </Link>
            <Link
              href="/app/clientes"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Ver estrutura de clientes
            </Link>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                disabled
                aria-describedby="view-as-note"
                className="rounded-md border border-zinc-300 bg-zinc-50 px-3 py-2 text-left text-sm font-medium text-zinc-500 disabled:cursor-not-allowed dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
              >
                Entrar no modo ver como usuário
              </button>
              <p
                id="view-as-note"
                className="text-xs text-zinc-500 dark:text-zinc-400"
              >
                Disponível apenas quando usuários reais e auditoria estiverem
                conectados.
              </p>
            </div>
          </div>
        </Card>
      </section>

      <section>
        <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          Organização da visão Rosa
        </h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          {ROSA_AREAS.map((area) => (
            <StateBlock
              key={area.title}
              status={area.status}
              title={area.title}
              description={area.description}
            />
          ))}
        </div>
      </section>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Limite desta sessão
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Nenhuma leitura cruzada de conversas, transferência de projeto, gestão
          de usuários, impersonação ou consulta real de custo foi implementada.
          A tela apenas organiza a arquitetura da área proprietária.
        </p>
      </Card>
    </>
  );
}
