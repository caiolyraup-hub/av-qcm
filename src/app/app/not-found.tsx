import Link from "next/link";
import { PageHeader } from "@/components/app/PageHeader";
import { StateBlock } from "@/components/app/StateBlock";

/**
 * Shared "não encontrado" for every route inside `/app` — used explicitly
 * by project-code lookups (`notFound()` in
 * src/app/app/clientes/[projectCode]/page.tsx) so a nonexistent code, a
 * cross-organization code and a code outside the caller's scope all
 * produce this exact same page, with no hint about which case it was
 * (session prompt Scope 5: direct URL enumeration must not leak whether an
 * inaccessible project exists).
 */
export default function AppNotFound() {
  return (
    <>
      <PageHeader
        eyebrow="Não encontrado"
        title="Página ou projeto não encontrado"
        description="O que você está tentando abrir não existe ou sua conta não tem acesso a ele."
      />

      <StateBlock
        status="empty"
        title="Nada para mostrar aqui"
        description="Verifique o código do projeto ou volte para a lista de clientes."
      />

      <Link
        href="/app/clientes"
        className="w-fit rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        Voltar para Clientes
      </Link>
    </>
  );
}
