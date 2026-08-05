# TASKS.md — Quadro de desenvolvimento

## Sessão atual

Dia 1, Sessão 2 — Domínio, fluxos, módulos, escopo e riscos.

## Concluído

**Sessão 1 (fundação técnica):**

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

**Sessão 2 (domínio e escopo, esta sessão):**

- `docs/DOMAIN.md` — glossário, personas, entidades, regras de negócio,
  eventos, estados conceituais, invariantes, dados obrigatórios/mutáveis,
  regras temporais e de aprovação humana.
- `docs/MODULES.md` — 21 módulos com finalidade, responsabilidades,
  entradas/saídas, dependências, eventos e fase prevista.
- `docs/FLOWS.md` — 20 fluxos operacionais ponta a ponta, com 4 diagramas
  Mermaid.
- `docs/SCOPE.md` — MVP de 21 dias úteis, fora do MVP, evoluções
  posteriores e critérios anti scope-creep.
- `docs/RISKS.md` — 35 riscos identificados (R-01 a R-35), com mitigação,
  contingência e responsável.
- `docs/OPEN_QUESTIONS.md` — 24 questões abertas, com recomendação
  preliminar e decisor.
- `docs/TRACEABILITY.md` — requisitos rastreados (`REQ-*`) até regra,
  fluxo, módulo, risco e situação atual.
- `PRODUCT.md`, `ARCHITECTURE.md`, `DATA_MODEL.md` atualizados para
  referenciar a nova documentação sem duplicá-la.

## Em andamento

- Nenhum item em andamento ao final desta sessão.

## Próximas sessões

- Cronograma detalhado do MVP (tradução das fases de `docs/MODULES.md`
  em dias úteis — ver `docs/OPEN_QUESTIONS.md` Q-SCP-01).
- Definição do schema físico (migrations) e políticas de acesso no
  Supabase (Dia 2).
- Autenticação real de funcionários.
- Cadastro de clientes, projetos e onboarding (Fase 1 do MVP).
- Papéis e permissões reais, incluindo o papel de Rosa.

## Bloqueios

- Nenhum bloqueio técnico no encerramento desta sessão. Diversas decisões
  de produto ficaram registradas como questões abertas (ver
  `docs/OPEN_QUESTIONS.md`) e precisam de decisão do Proprietário antes do
  Dia 2 em alguns casos (ex.: Q-ID-01/02/03, Q-SEC-01).

## Dívidas técnicas

- Nenhuma dívida técnica de código nesta sessão (nenhum arquivo em `src/`
  foi alterado). Dívida documental: nenhuma — todas as lacunas conhecidas
  foram registradas em `docs/OPEN_QUESTIONS.md` em vez de deixadas
  implícitas.

## Itens fora do MVP

Ver lista normativa completa em [`docs/SCOPE.md`](./docs/SCOPE.md).
