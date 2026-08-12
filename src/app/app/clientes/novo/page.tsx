import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/PageHeader";
import { AccessDeniedState } from "@/components/app/StateBlock";
import { SubmitButton } from "@/components/app/SubmitButton";
import { Card } from "@/components/ui/Card";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/permissions";
import { createProjectAction } from "@/server/projects/actions";

// Sempre reavalia a sessão e a permissão de criação.
export const dynamic = "force-dynamic";

interface NovoProjetoPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function NovoProjetoPage({
  searchParams,
}: NovoProjetoPageProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/app/clientes/novo");
  }

  if (!hasPermission(user.roles, "projects.create")) {
    return <AccessDeniedState />;
  }

  const { error } = await searchParams;

  return (
    <>
      <PageHeader
        eyebrow="Clientes"
        title="Novo projeto"
        description="Cadastro do primeiro registro de um cliente novo: empresa, decisor e o projeto inicial. O código do projeto é gerado pelo banco de dados — não pode ser escolhido aqui."
      />

      <Card>
        <form action={createProjectAction} className="flex flex-col gap-6">
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-400"
            >
              {error}
            </p>
          ) : null}

          <fieldset className="flex flex-col gap-4">
            <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Empresa (cliente)
            </legend>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Nome da empresa
              <input
                type="text"
                name="companyName"
                required
                maxLength={200}
                aria-describedby="company-name-help"
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>
            <p
              id="company-name-help"
              className="text-xs text-zinc-500 dark:text-zinc-400"
            >
              Obrigatório. Use o nome real do cliente selecionado.
            </p>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Segmento (opcional)
              <input
                type="text"
                name="companySegment"
                maxLength={200}
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Decisor
            </legend>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Nome do decisor
              <input
                type="text"
                name="decisionMakerName"
                required
                maxLength={200}
                aria-describedby="decision-maker-help"
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>
            <p
              id="decision-maker-help"
              className="text-xs text-zinc-500 dark:text-zinc-400"
            >
              Obrigatório. Pessoa responsável pelas decisões do cliente.
            </p>

            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Contato (opcional)
              <input
                type="text"
                name="decisionMakerContact"
                maxLength={200}
                placeholder="Telefone, e-mail ou outro contato"
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>
          </fieldset>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            O projeto será criado no estágio inicial (cadastro/rascunho), sem
            gestor atribuído. A atribuição a um gestor é feita depois, em uma
            etapa separada.
          </p>

          <div>
            <SubmitButton pendingLabel="Criando projeto...">
              Criar projeto
            </SubmitButton>
          </div>
        </form>
      </Card>
    </>
  );
}
