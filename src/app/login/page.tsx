import { Card } from "@/components/ui/Card";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { login } from "./actions";

const ERROR_MESSAGES: Record<string, string> = {
  supabase_not_configured:
    "Supabase ainda não está configurado neste ambiente. Configure as variáveis de ambiente antes de entrar (ver RUNBOOK.md).",
  missing_fields: "Preencha e-mail e senha.",
  invalid_credentials: "E-mail ou senha inválidos.",
  invalid_callback:
    "Não foi possível confirmar o acesso. Tente entrar novamente.",
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string; next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  const errorMessage = params.error
    ? (ERROR_MESSAGES[params.error] ?? "Não foi possível entrar.")
    : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          AV da QCM — acesso interno
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Entrar
        </h1>
      </header>

      <Card>
        {!configured ? (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            Supabase ainda não está configurado neste ambiente. Defina{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> para habilitar o
            login (ver <code>RUNBOOK.md</code>).
          </p>
        ) : (
          <form action={login} className="flex flex-col gap-4">
            <input type="hidden" name="next" value={params.next ?? "/app"} />
            {errorMessage ? (
              <p className="text-sm text-red-700 dark:text-red-400">
                {errorMessage}
              </p>
            ) : null}
            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              E-mail
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-zinc-700 dark:text-zinc-300">
              Senha
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>
            <button
              type="submit"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-900"
            >
              Entrar
            </button>
          </form>
        )}
      </Card>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Não há cadastro público. Contas de funcionários da QCM Digital são
        criadas manualmente pela administração.
      </p>
    </main>
  );
}
