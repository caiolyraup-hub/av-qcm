# PROMPT_LOG.md — Histórico de sessões

## Dia 1, Sessão 1

- **Objetivo da sessão:** criar a fundação técnica e documental da AV da
  QCM — projeto Next.js executável, padrões de código, documentação-base e
  repositório preparado para as sessões seguintes, sem implementar
  autenticação, banco de dados, integrações externas ou fluxos
  operacionais.
- **Data de execução:** 2026-08-05.
- **Ferramenta executora:** Claude Code.
- **Resumo do que foi realizado:**
  - Projeto Next.js criado (App Router, TypeScript estrito, Tailwind CSS,
    `src/`, alias `@/*`, `npm` como único gerenciador).
  - Estrutura de pastas `src/app`, `src/components`, `src/components/ui`,
    `src/lib`, `src/server`, `src/types`, `src/config`, `tests`.
  - ESLint, Prettier, EditorConfig, `.gitignore` ajustado, `.nvmrc` e
    `engines` no `package.json`.
  - Scripts de qualidade completos no `package.json`.
  - Página inicial em português explicando o estado da fundação e o
    caráter interno do sistema.
  - Rota `/api/health` retornando estado, nome do serviço, ambiente e
    timestamp, sem dados sensíveis.
  - `.env.example` documentando categorias de variáveis futuras, sem
    valores reais.
  - Onze documentos-base criados e preenchidos (README, AGENTS, CLAUDE,
    PRODUCT, ARCHITECTURE, DATA_MODEL, TASKS, DECISIONS, TESTING,
    RUNBOOK, PROMPT_LOG).
- **Testes executados:** `npm run format:check`, `npm run lint`,
  `npm run typecheck`, `npm run test`, `npm run build` — todos com
  sucesso. Verificação manual da página inicial e de `/api/health` com o
  servidor de desenvolvimento local.
- **Commit final:** `d507e37` — `chore: bootstrap AV QCM foundation`.

## Dia 1, Sessão 2

- **Objetivo da sessão:** transformar as regras de negócio da AV da QCM em
  documentação de produto rastreável — domínio, personas, fluxos, módulos,
  escopo do MVP e riscos — sem implementar nenhuma funcionalidade.
- **Data de execução:** 2026-08-05.
- **Ferramenta executora:** Claude Code.
- **Arquivos afetados:** criados `docs/DOMAIN.md`, `docs/MODULES.md`,
  `docs/FLOWS.md`, `docs/SCOPE.md`, `docs/RISKS.md`,
  `docs/OPEN_QUESTIONS.md`, `docs/TRACEABILITY.md`; atualizados
  `PRODUCT.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `TASKS.md`,
  `DECISIONS.md`, `README.md`, `PROMPT_LOG.md`. Nenhum arquivo em `src/`,
  `package.json` ou lockfile foi alterado.
- **Resultado:** domínio formalizado (glossário, personas, regras
  temporais e de aprovação, estados conceituais), 21 módulos mapeados, 20
  fluxos documentados com 4 diagramas Mermaid, escopo do MVP (21 dias
  úteis) delimitado, 35 riscos e 24 questões abertas registrados, com
  rastreabilidade entre requisitos, fluxos, módulos e riscos.
- **Commit final:** `7a80254` — `docs: define AV QCM domain and MVP scope`.

## Dia 1, Sessão 3

- **Objetivo da sessão:** integrar a fundação técnica (Sessão 1) com a
  documentação estratégica (Sessão 2), corrigir inconsistências
  (cronograma genérico por fases, fuso horário hipotético), consolidar
  decisões do Plano Mestre que já estavam tomadas, criar CI local e
  formalizar convenções de desenvolvimento e definição de pronto — sem
  implementar banco de dados, autenticação ou integrações.
- **Data de execução:** 2026-08-05.
- **Ferramenta executora:** Claude Code.
- **Baseline:** branch `d01-s02-dominio`, commit `7a80254` (com `d507e37`
  confirmado na ancestralidade), árvore limpa, sem remote. Branch
  `d01-s03-integracao` criada a partir de `7a80254`.
- **Arquivos criados:** `docs/DEVELOPMENT_WORKFLOW.md`,
  `docs/DEFINITION_OF_DONE.md`, `CONTRIBUTING.md`,
  `.github/workflows/ci.yml`, `.github/pull_request_template.md`.
- **Arquivos atualizados:** `docs/MODULES.md`, `docs/RISKS.md`,
  `docs/TRACEABILITY.md`, `docs/DOMAIN.md`, `docs/SCOPE.md`,
  `docs/OPEN_QUESTIONS.md`, `PRODUCT.md`, `ARCHITECTURE.md`,
  `DATA_MODEL.md`, `TASKS.md`, `DECISIONS.md`, `README.md`, `AGENTS.md`,
  `TESTING.md`, `RUNBOOK.md`. Nenhum arquivo em `src/`, `package.json` ou
  lockfile foi alterado; `CLAUDE.md` não precisou de alteração.
- **Resultado:** cronograma oficial de 21 dias úteis aplicado em toda a
  documentação; fuso corrigido para `America/Maceio`; decisões de
  identificação, Rosa/auditoria, papéis acumuláveis, Cremona orientado a
  eventos e contratos de completude de onboarding/formulário de design
  consolidados; 13 de 24 questões abertas resolvidas, nenhuma bloqueando
  o Dia 2; CI local criada e validada (não executada no GitHub — sem
  remote); estratégia de branches/worktrees e definição de pronto
  formalizadas.
- **Testes executados:** `git diff --check` (sem erros), verificação de
  links relativos e de IDs cruzados (`R-*`, `REQ-*`, `Q-*`) sem
  referências quebradas, `npm run format:check`, `npm run lint`,
  `npm run typecheck`, `npm run test` (3/3), `npm run build` — todos com
  sucesso.
- **Commit final:** `89ac4b4` — `chore: finalize day 1 integration
standards`.

## Dia 2, Sessão 1

- **Objetivo da sessão:** criar a fundação do banco de dados e do
  isolamento lógico da aplicação — entidades centrais, migration SQL,
  códigos e relações principais — preparando o sistema para
  Supabase/Postgres, sem conectar em Supabase remoto, sem autenticação
  real, sem RLS final e sem integrações externas.
- **Data de execução:** 2026-08-07.
- **Ferramenta executora:** Claude Code.
- **Baseline:** branch `d01-s03-integracao`, commit `89ac4b4`, árvore
  limpa, sem remote. Branch `d02-s01-banco-entidades` criada a partir de
  `89ac4b4`.
- **Arquivos criados:** `supabase/migrations/20260807000001_core_schema.sql`,
  `supabase/seed.sql`, `src/types/domain.ts`, `src/lib/codes.ts`,
  `tests/codes.test.ts`, `tests/schema.test.ts`.
- **Arquivos atualizados:** `DATA_MODEL.md`, `ARCHITECTURE.md`,
  `DECISIONS.md`, `TASKS.md`, `TESTING.md`, `docs/TRACEABILITY.md`,
  `docs/OPEN_QUESTIONS.md`.
- **Resultado:** doze tabelas centrais criadas em SQL puro
  (`organizations`, `app_users`, `roles`, `user_roles`,
  `manager_profiles`, `companies`, `decision_makers`, `projects`,
  `project_assignments`, `onboarding_records`, `design_brief_versions`,
  `audit_logs`); código de gestor (3 dígitos, `001` reservado para Caio)
  e código de projeto (5 dígitos) gerados por sequence do Postgres, com
  constraint de formato e trigger de imutabilidade; estágio operacional
  (11 valores) e saúde do projeto (4 valores) como colunas
  independentes; histórico de atribuição/transferência apensável;
  auditoria com os onze campos exigidos por `docs/DOMAIN.md` 5.12 e
  append-only por trigger; `organization_id` presente em toda tabela
  sensível, preparando RLS sem exigir reshape; seed local com a
  organização QCM e Caio Lyra como gestor `001`; funções puras de
  validação/formatação de código em TypeScript, com 34 testes Vitest
  (código + schema por string) sem dependência de banco real.
- **Testes executados:** `npm run format:check`, `npm run lint`,
  `npm run typecheck`, `npm run test` (34/34), `npm run build` — todos
  com sucesso.
- **Commit final:** `8a71127` — `feat: add core database schema`.

## Dia 2, Sessão 2

- **Objetivo da sessão:** revisar a consistência do schema, política de
  retenção, riscos de segurança e ameaças do banco criado na Sessão 1;
  corrigir problemas reais e pequenos; documentar claramente o que a
  Sessão 3 precisa implementar em RLS — sem conectar Supabase remoto,
  sem autenticação real, sem RLS final e sem integrações externas.
- **Data de execução:** 2026-08-07.
- **Ferramenta executora:** Claude Code.
- **Baseline:** branch `d02-s01-banco-entidades`, commit `8a71127`,
  árvore limpa, sem remote. Branch `d02-s02-revisao-seguranca-retencao`
  criada a partir de `8a71127`.
- **Arquivos criados:** `docs/THREAT_MODEL.md`, `docs/RETENTION.md`,
  `tests/security-docs.test.ts`.
- **Arquivos atualizados:**
  `supabase/migrations/20260807000001_core_schema.sql` (7 correções
  aditivas), `tests/schema.test.ts` (8 testes novos), `DATA_MODEL.md`,
  `ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`, `TESTING.md`,
  `RUNBOOK.md`, `docs/RISKS.md`, `docs/TRACEABILITY.md`.
  `docs/OPEN_QUESTIONS.md` não foi alterado — nenhuma questão nova foi
  decidida nesta sessão de auditoria. `supabase/seed.sql` foi revisado e
  não precisou de correção (consistente com o schema, sem segredo).
- **Resultado:** migration revisada linha a linha; sete correções
  pequenas e aditivas aplicadas (índice de `audit_logs.created_at`;
  índice único parcial garantindo um único gestor atual por projeto;
  índice parcial de apoio à RLS; `project_assignments` tornada
  append-only por trigger; FK composta impedindo decisor de empresa
  errada em um projeto; checks de consistência de datas/estado em
  `project_assignments`, `onboarding_records` e
  `design_brief_versions`); `docs/THREAT_MODEL.md` criado com 16
  ameaças (14 pedidas + 2 encontradas nesta revisão: divergência de
  `organization_id` entre entidades relacionadas, e nullability de
  `current_manager_id`/`decision_maker_id` frente à invariante de
  domínio); `docs/RETENTION.md` criado cobrindo nove categorias de
  dado; seção "Preparação para RLS" adicionada a `DATA_MODEL.md` com
  a lista de trabalho completa da Sessão 3; reconciliação documentada
  entre o `stage` físico (11 valores) e a máquina de estados conceitual
  de `docs/DOMAIN.md` (mais granular, por design).
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (54/54 — 20 testes novos),
  `npm run build` — todos com sucesso.
- **Commit final:** ver hash registrado no relatório final da sessão.
