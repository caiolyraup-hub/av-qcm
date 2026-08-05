# TASKS.md — Quadro de desenvolvimento

## Sessão atual

Dia 1, Sessão 1 — Fundação técnica e documental.

## Concluído

- Projeto Next.js (App Router, TypeScript estrito, Tailwind CSS, `src/`,
  alias `@/*`) criado e executável.
- Estrutura de pastas (`src/app`, `src/components`, `src/components/ui`,
  `src/lib`, `src/server`, `src/types`, `src/config`, `tests`).
- ESLint, Prettier, EditorConfig, `.gitignore`, versão do Node registrada
  (`.nvmrc`, `engines`).
- Scripts de qualidade no `package.json` (`dev`, `build`, `start`, `lint`,
  `typecheck`, `test`, `test:watch`, `format`, `format:check`).
- Testes unitários reais com Vitest para o payload de `/api/health`.
- Página inicial em português explicando que a fundação está pronta e que o
  sistema é interno.
- Rota `/api/health` funcional, sem expor dados sensíveis.
- `.env.example` documentando categorias de variáveis futuras.
- Documentação-base completa (README, AGENTS, CLAUDE, PRODUCT, ARCHITECTURE,
  DATA_MODEL, TASKS, DECISIONS, TESTING, RUNBOOK, PROMPT_LOG).

## Em andamento

- Nenhum item em andamento ao final desta sessão.

## Próximas sessões

- Definição do schema físico (migrations) e políticas de acesso no
  Supabase.
- Autenticação real de funcionários.
- Cadastro de clientes, projetos e onboarding.
- Papéis e permissões reais, incluindo o papel de Rosa.

## Bloqueios

- Nenhum bloqueio no encerramento desta sessão.

## Dívidas técnicas

- Nenhuma dívida técnica registrada nesta sessão (fundação criada do zero).

## Itens fora do MVP

- Chat de IA (Rosa funcional), geração de imagens, integrações externas
  (Supabase, OpenAI, Anthropic, Google, Trello, Cremona, Meta Ads), upload
  de planilhas, workflows recorrentes, dashboard definitivo, sistema
  completo de design, deploy, CI/CD e portal do cliente.
