import { Card } from "@/components/ui/Card";
import { APP_CONFIG } from "@/config/app";

const FUNDACAO_PRONTA = [
  "Projeto Next.js com TypeScript estrito configurado",
  "Padrões de código (ESLint e Prettier) definidos",
  "Testes automatizados configurados com Vitest",
  "Rota de verificação de saúde disponível em /api/health",
  "Documentação inicial do produto e da engenharia registrada",
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          Sistema interno da QCM Digital
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          {APP_CONFIG.name}
        </h1>
        <p className="text-base text-zinc-600 dark:text-zinc-400">
          {APP_CONFIG.description}
        </p>
      </header>

      <Card>
        <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Fundação técnica pronta
        </h2>
        <ul className="flex flex-col gap-2">
          {FUNDACAO_PRONTA.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 text-emerald-600 dark:text-emerald-400"
              >
                ✓
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Este é um sistema de uso exclusivamente interno da QCM Digital. Clientes
        não têm e não terão acesso a esta aplicação.
      </p>
    </main>
  );
}
