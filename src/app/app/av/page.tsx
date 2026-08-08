import { AssistantPanel } from "@/components/app/AssistantPanel";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";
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
        description="Área dedicada para conversar com a AV, escolher projeto, pedir análises, revisar sugestões e autorizar ações futuras."
      />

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
            title="Centro da operação"
            description="As demais áreas apoiam a conversa, mas o fluxo principal será pedir, revisar e autorizar pela AV."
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
