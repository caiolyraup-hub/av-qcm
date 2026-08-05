# TASKS.md — Quadro de desenvolvimento

## Sessão atual

Dia 1, Sessão 3 — Integração, decisões, CI e definição de pronto.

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

**Sessão 2 (domínio e escopo):**

- `docs/DOMAIN.md`, `docs/MODULES.md`, `docs/FLOWS.md`, `docs/SCOPE.md`,
  `docs/RISKS.md`, `docs/OPEN_QUESTIONS.md`, `docs/TRACEABILITY.md`
  criados.
- `PRODUCT.md`, `ARCHITECTURE.md`, `DATA_MODEL.md` atualizados para
  referenciar a nova documentação sem duplicá-la.

**Sessão 3 (integração, decisões, CI e definição de pronto, esta
sessão):**

- Baseline validada: commits das Sessões 1 (`d507e37`) e 2 (`7a80254`)
  confirmados na ancestralidade; branch `d01-s03-integracao` criada a
  partir de `7a80254`.
- Cronograma oficial de 21 dias úteis aplicado a `docs/MODULES.md`,
  `docs/RISKS.md`, `docs/TRACEABILITY.md`, substituindo a convenção de
  fases da Sessão 2.
- Fuso horário oficial corrigido para `America/Maceio` (era hipótese
  `America/Sao_Paulo`).
- Decisões de identificação consolidadas (códigos automáticos, únicos,
  imutáveis, não reutilizáveis; UUID interno do projeto).
- Escopo de acesso e auditoria da Rosa formalizado.
- Papéis acumuláveis formalizados.
- Escopo do Cremona corrigido (entrada por webhook orientada a eventos
  incluída no MVP).
- Contratos mínimos de completude do onboarding (26 campos) e do
  formulário de design (17 campos) documentados para o Dia 2/Dia 11-12.
- `docs/OPEN_QUESTIONS.md` revisado: 13 de 24 questões resolvidas;
  nenhuma questão remanescente bloqueia o Dia 2.
- `docs/DEVELOPMENT_WORKFLOW.md` criado (regra das três sessões,
  paralelismo, propriedade de arquivos, branches, worktrees, handoff).
- `docs/DEFINITION_OF_DONE.md` criado (seis definições de pronto).
- `CONTRIBUTING.md` criado.
- `.github/workflows/ci.yml` e `.github/pull_request_template.md`
  criados (CI local, validada mas não executada no GitHub).
- `README.md`, `AGENTS.md`, `TESTING.md`, `RUNBOOK.md`, `PROMPT_LOG.md`
  atualizados.

## Em andamento

- Nenhum item em andamento. Todas as verificações obrigatórias
  (`git diff --check`, links, IDs cruzados, `format:check`, `lint`,
  `typecheck`, `test`, `build`) passaram nesta sessão — ver
  `PROMPT_LOG.md`. **Dia 1 (Sessões 1–3) está concluído.**

## Próximas sessões (Dia 2 em diante)

| Dia | Tema                                                | Depende de                                                       |
| --: | --------------------------------------------------- | ---------------------------------------------------------------- |
|   2 | Banco e isolamento (schema físico, RLS, migrations) | Contratos de completude e decisões de identificação desta sessão |
|   3 | Autenticação, papéis e Rosa                         | Dia 2                                                            |
|   4 | Interface funcional (shell)                         | Dia 3                                                            |
|   5 | Projetos e carteira (+ webhook Cremona)             | Dia 2, Dia 3                                                     |

Cronograma completo dos 21 dias em [`docs/MODULES.md`](./docs/MODULES.md).

## Bloqueios

- Nenhum bloqueio técnico ou de produto que impeça o início do Dia 2.
  Questões abertas remanescentes (ver `docs/OPEN_QUESTIONS.md`) são
  classificadas como "bloqueia um dia futuro", "não bloqueadora",
  "decisão configurável pela Rosa" ou "validação de piloto" — nenhuma
  como "bloqueia o Dia 2".

## Dívidas técnicas

- Nenhuma dívida técnica de código (nenhum arquivo em `src/`,
  `package.json` ou lockfile foi alterado nas Sessões 2 e 3). A CI criada
  nesta sessão ainda não foi executada no GitHub (sem remote configurado)
  — validada apenas localmente.

## Itens fora do MVP

Ver lista normativa completa em [`docs/SCOPE.md`](./docs/SCOPE.md).
