import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";
import { StatusBadge } from "@/components/app/StatusBadge";
import { CLIENTE_360_SECTIONS } from "@/config/information-architecture";

interface Cliente360PageProps {
  params: Promise<{
    projectCode: string;
  }>;
}

export default async function Cliente360Page({ params }: Cliente360PageProps) {
  const { projectCode } = await params;

  return (
    <>
      <PageHeader
        eyebrow="Cliente 360"
        title="Projeto não carregado"
        description={`Modelo estrutural para o projeto ${projectCode}. Como não há banco real conectado nem projeto consultado, esta página não inventa dados de cliente.`}
        actions={<StatusBadge status="empty" label="Sem dados reais" />}
      />

      <StateBlock
        status="blocked"
        title="Cliente 360 indisponível"
        description="A visão completa do cliente será habilitada quando projetos reais, permissões por carteira e dados operacionais estiverem conectados."
      />

      <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {CLIENTE_360_SECTIONS.map((section) => (
          <Card key={section} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {section}
              </h2>
              <StatusBadge status="empty" />
            </div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Seção preparada para dados reais do projeto. Nenhuma informação
              operacional foi consultada nesta sessão.
            </p>
          </Card>
        ))}
      </section>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Próximo caminho
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Quando houver um projeto real, esta página poderá levar a conversa
          para a AV com o contexto do projeto selecionado.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/app/av"
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Abrir AV
          </Link>
          <Link
            href="/app/clientes"
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Voltar para Clientes
          </Link>
        </div>
      </Card>
    </>
  );
}
