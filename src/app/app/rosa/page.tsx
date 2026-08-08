import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/server/auth/current-user";
import { canUseRosa } from "@/server/auth/authorize";

// Sempre reavalia a sessão e o papel — o painel proprietário nunca pode
// vir de um cache compartilhado entre usuários diferentes.
export const dynamic = "force-dynamic";

const ROSA_CAPABILITIES = [
  "Responder perguntas globais da operação (conversa, não apenas painel).",
  "Mostrar todos os gestores e projetos da organização.",
  "Transferir um projeto entre gestores, com justificativa obrigatória.",
  "Alterar papéis de um usuário, sempre com evento de auditoria.",
  "Ler conversas corporativas de qualquer funcionário, com aviso de uso corporativo e log de acesso.",
  'Entrar no modo "ver como usuário" (somente leitura nesta fase).',
  "Destacar riscos, atrasos, carga por gestor e custos de IA.",
  "Nunca executar uma ação destrutiva ou sensível sem confirmação humana explícita.",
];

export default async function RosaPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/app/rosa");
  }

  if (!canUseRosa(user.roles)) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Acesso negado
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Sua conta ({user.email}) não tem permissão para acessar o painel de
          Rosa. Isso exige o papel de Proprietário ou Administrador.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          Painel proprietário
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          {user.assistantName ?? "Rosa"}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Esta é a visão administrativa de {user.assistantName ?? "Rosa"}, a AV
          de {user.fullName}. Toda leitura ou exportação sensível feita a partir
          daqui é um registro corporativo, sujeito a auditoria — nunca um espaço
          pessoal.
        </p>
      </header>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          O que este painel fará (documentado nesta sessão, implementado nas
          próximas)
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

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Nenhum dado de projeto/gestor/conversa real é consultado ainda — isso é
        o Dia 4 (interface) em diante. Detalhes completos em{" "}
        <code>docs/ADMIN_EXPERIENCE.md</code>.
      </p>
    </main>
  );
}
