# TASKS.md — Quadro de desenvolvimento

## Sessão atual

Dia 2, Sessão 2 — Revisão de segurança, consistência e retenção.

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

**Dia 2, Sessão 1 (banco e isolamento — fundação, esta sessão):**

- `supabase/migrations/20260807000001_core_schema.sql` criada: schema
  central em SQL puro (organizações, usuários internos, papéis, código
  de gestor, clientes/decisores, projetos, histórico de atribuição,
  cascas de onboarding/formulário de design, auditoria).
- Geração de código de gestor (3 dígitos) e de projeto (5 dígitos) via
  sequence do Postgres, com constraint de formato e trigger de
  imutabilidade — sem RLS ainda (Dia 2, Sessão 3).
- `supabase/seed.sql` criado: organização QCM Digital, cinco papéis do
  sistema, Caio Lyra como usuário e gestor `001`.
- `src/types/domain.ts` (estágio/saúde de projeto, código de papel) e
  `src/lib/codes.ts` (validação/formatação pura de códigos) criados.
- `tests/codes.test.ts` (validação, formatação, padding, rejeição de
  limites) e `tests/schema.test.ts` (a migration contém as tabelas
  centrais e os campos de isolamento/auditoria) criados — 34 testes no
  total, todos sem dependência de banco real.
- `DATA_MODEL.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `TESTING.md`,
  `docs/TRACEABILITY.md`, `docs/OPEN_QUESTIONS.md` atualizados.

**Dia 2, Sessão 2 (revisão de segurança, consistência e retenção, esta
sessão):**

- Migration da Sessão 1 revisada linha a linha; 7 correções pequenas e
  aditivas aplicadas (nenhuma tabela/coluna removida ou renomeada):
  índice de `audit_logs.created_at`; índice único parcial garantindo um
  único gestor atual por projeto; índice parcial de apoio à RLS da
  Sessão 3; checks de consistência de datas/estado em
  `project_assignments`; `project_assignments` tornada append-only por
  trigger (fechamento permitido, reescrita/exclusão bloqueadas); FK
  composta impedindo que um projeto referencie decisor de outra
  empresa; checks de consistência `status`/`completed_at` em
  `onboarding_records`/`design_brief_versions`.
- `docs/THREAT_MODEL.md` criado: 16 ameaças (14 pedidas + 2 encontradas
  na revisão), cada uma com descrição, impacto, probabilidade,
  mitigação no MVP e o que testar depois.
- `docs/RETENTION.md` criado: política de retenção por categoria de
  dado (onboarding, briefing de design, planilhas/métricas, memória
  trimestral/anual, conversas corporativas, auditoria, Drive,
  credenciais).
- Seção "Preparação para RLS" adicionada a `DATA_MODEL.md`: tabelas que
  precisam de política, tabelas globais, escopo por papel
  (Proprietário/Rosa, gestor, vendedor, operacional, auditoria,
  conversas), lista de testes de isolamento para a Sessão 3.
- 20 novos testes Vitest (`tests/schema.test.ts` ampliado +
  `tests/security-docs.test.ts` criado) — 54 testes no total, todos sem
  banco real.
- `DATA_MODEL.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `TASKS.md`,
  `TESTING.md`, `RUNBOOK.md`, `PROMPT_LOG.md`, `docs/RISKS.md`,
  `docs/TRACEABILITY.md` atualizados. `docs/OPEN_QUESTIONS.md` não
  precisou de alteração — nenhuma questão nova foi decidida nesta
  sessão (é uma sessão de auditoria, não de decisão de produto).

## Em andamento

- Nenhum item em andamento. Verificações obrigatórias desta sessão
  (`format`, `lint`, `typecheck`, `test`, `build`) passaram — ver
  `PROMPT_LOG.md`.

## Próximas sessões (Dia 2 em diante)

| Dia | Tema                                       | Depende de           |
| --: | ------------------------------------------ | -------------------- |
|   2 | Banco e isolamento — RLS (Sessão 3 do dia) | Revisão desta sessão |
|   3 | Autenticação, papéis e Rosa                | Dia 2                |
|   4 | Interface funcional (shell)                | Dia 3                |
|   5 | Projetos e carteira (+ webhook Cremona)    | Dia 2, Dia 3         |

Cronograma completo dos 21 dias em [`docs/MODULES.md`](./docs/MODULES.md).

## Bloqueios

- Nenhum bloqueio técnico ou de produto que impeça a Sessão 3 do Dia 2.
  Questões abertas remanescentes (ver `docs/OPEN_QUESTIONS.md`) são
  classificadas como "bloqueia um dia futuro", "não bloqueadora",
  "decisão configurável pela Rosa" ou "validação de piloto" — nenhuma
  como "bloqueia o Dia 2".

## Dívidas técnicas

- RLS ainda não existe sobre o schema — previsto para a Sessão 3 do
  Dia 2. A lista de trabalho (tabelas, escopo por papel, testes) já
  está pronta em `DATA_MODEL.md`, seção "Preparação para RLS".
- `projects.current_manager_id` e `.decision_maker_id` continuam
  opcionais no schema físico, apesar da invariante "todo projeto tem
  gestor responsável" (`docs/DOMAIN.md` seção 8) — decisão adiada
  conscientemente para o Dia 5 (ver `docs/THREAT_MODEL.md` T-16).
- `organization_id` de um registro pode divergir do `organization_id`
  da entidade que ele referencia (ex.: `manager_profiles` vs.
  `app_users`) sem que nada no banco detecte isso hoje — documentado
  como ameaça (`docs/THREAT_MODEL.md` T-15), correção fica para a
  camada de aplicação/RLS da Sessão 3.
- Colunas estruturadas dos contratos de 26 campos (onboarding) e 17
  campos (formulário de design) ainda não existem — `onboarding_records`
  e `design_brief_versions` guardam apenas uma casca versionada
  (`data jsonb`) até o Dia 11.
- Nenhuma conexão com Supabase remoto foi criada; a migration e o seed
  só foram validados como SQL (schema testado por string, não executado
  contra um Postgres real nesta sessão — ver `TESTING.md`).

## Itens fora do MVP

Ver lista normativa completa em [`docs/SCOPE.md`](./docs/SCOPE.md).
