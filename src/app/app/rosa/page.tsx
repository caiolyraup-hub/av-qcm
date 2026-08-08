import { Card } from "@/components/ui/Card";
import { AssistantPanel } from "@/components/app/AssistantPanel";
import { MetricTile } from "@/components/app/MetricTile";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState } from "@/components/app/StateBlock";
import { getCurrentUser } from "@/server/auth/current-user";
import { canUseRosa } from "@/server/auth/authorize";

// Sempre reavalia a sessao e o papel.
export const dynamic = "force-dynamic";

const ROSA_CAPABILITIES = [
  "Responder perguntas globais da operação por conversa, não apenas por painel.",
  "Mostrar todos os gestores e projetos da organização.",
  "Transferir um projeto entre gestores, com justificativa obrigatória.",
  "Alterar papéis de um usuário, sempre com evento de auditoria.",
  "Ler conversas corporativas de qualquer funcionário, com aviso e log de acesso.",
  'Preparar o modo "ver como usuário", somente leitura.',
  "Destacar riscos, atrasos, carga por gestor e custos de IA.",
  "Nunca executar ação sensível sem confirmação humana explícita.",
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
        description={`Visão administrativa da AV de ${user.fullName}. Leitura sensível, riscos, carga, custos e modo ver como usuário continuam preparados como áreas futuras e condicionadas por permissão.`}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Acesso global"
          value="Preparado"
          status="normal"
          helper="Condicionado a canUseRosa()."
        />
        <MetricTile
          label="Riscos"
          value="Futuro"
          status="risk"
          helper="Sem cálculo real nesta sessão."
        />
        <MetricTile
          label="Carga"
          value="Futuro"
          status="attention"
          helper="Capacidade por gestor vem depois."
        />
        <MetricTile
          label="Custos de IA"
          value="Futuro"
          status="blocked"
          helper="Não há IA real conectada."
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]">
        <AssistantPanel
          assistantName={user.assistantName ?? "Rosa"}
          ownerName={user.fullName}
          compact
        />

        <Card>
          <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Área proprietária preparada
          </h2>
          <ul className="flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            {ROSA_CAPABILITIES.map((capability) => (
              <li key={capability} className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-0.5 text-zinc-400">
                  •
                </span>
                <span>{capability}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Limite desta sessão
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Nenhum dado de projeto, gestor, conversa ou custo real é consultado. A
          rota referencia autorização server-side por canUseRosa() e mantém a
          interface pronta para as próximas fases.
        </p>
      </Card>
    </>
  );
}
