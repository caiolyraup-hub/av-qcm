import { Card } from "@/components/ui/Card";
import { AssistantPanel } from "@/components/app/AssistantPanel";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { getCurrentUser } from "@/server/auth/current-user";

export const dynamic = "force-dynamic";

export default async function AvPage() {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  return (
    <>
      <PageHeader
        eyebrow="AV"
        title={`Comando central · ${user.assistantName ?? "AV"}`}
        description="Área dedicada para conversar com a AV, escolher contexto, pedir análises, revisar sugestões e autorizar ações futuras."
        actions={<StatusBadge status="blocked" label="IA real indisponível" />}
      />

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Uso corporativo
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          As conversas futuras com a AV serão registros corporativos da QCM. Use
          este espaço apenas para temas da operação, projetos, clientes,
          reuniões, tarefas, aprovações e decisões internas.
        </p>
      </Card>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <AssistantPanel
          assistantName={user.assistantName ?? "AV"}
          ownerName={user.fullName}
        />
        <div className="grid gap-3">
          <StateBlock
            status="blocked"
            title="Chat real ainda não implementado"
            description="Esta tela prepara a experiência conversacional sem chamar OpenAI, Anthropic ou qualquer roteador de modelos."
          />
          <StateBlock
            status="normal"
            title="Escopo da organização"
            description="Rosa poderá usar visão global quando as permissões, dados reais e auditoria estiverem funcionando."
          />
          <StateBlock
            status="empty"
            title="Escopo do projeto"
            description="Nenhum projeto real está selecionado. O contexto por projeto será usado quando Cliente 360 e banco estiverem conectados."
          />
          <StateBlock
            status="attention"
            title="Autorização humana preservada"
            description="Ações sensíveis serão sugeridas e preparadas pela AV, nunca executadas sem confirmação humana."
          />
        </div>
      </section>
    </>
  );
}
