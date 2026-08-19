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
- **Commit final:** `0e5f98e` — `docs: review database security and
retention`.

## Dia 2, Sessão 3

- **Objetivo da sessão:** aplicar a primeira versão funcional de RLS
  (Row Level Security) e criar testes de isolamento — as travas que
  definem quem pode ver, criar, alterar ou não acessar cada tipo de
  dado — sem conectar Supabase remoto, sem autenticação real e sem
  implementar UI ou integrações externas.
- **Data de execução:** 2026-08-07.
- **Ferramenta executora:** Claude Code.
- **Baseline:** branch `d02-s02-revisao-seguranca-retencao`, commit
  `0e5f98e`, árvore limpa, sem remote — confirmado via `git status` e
  `git log --oneline -5` antes de qualquer alteração, conforme
  instrução explícita da sessão (o relatório anterior citou um hash
  possivelmente truncado). Branch `d02-s03-rls-isolamento` criada a
  partir de `0e5f98e`.
- **Arquivos criados:**
  `supabase/migrations/20260807000002_rls_isolation.sql`,
  `docs/RLS.md`, `tests/rls.test.ts`.
- **Arquivos atualizados:** `DATA_MODEL.md`, `ARCHITECTURE.md`,
  `DECISIONS.md`, `TESTING.md`, `TASKS.md`, `RUNBOOK.md`,
  `docs/THREAT_MODEL.md`, `docs/TRACEABILITY.md`. `docs/OPEN_QUESTIONS.md`
  não precisou de alteração — nenhuma questão de produto foi decidida
  nesta sessão (trabalho de engenharia sobre decisões já tomadas).
- **Resultado:** coluna `app_users.auth_user_id` adicionada (preparação
  para o Supabase Auth do Dia 3, sem chave estrangeira para
  `auth.users`, sem login real); oito funções auxiliares de autorização
  (`current_app_user_id`, `current_organization_id`,
  `current_user_has_role`, `current_user_is_owner`,
  `current_user_is_admin`, `current_user_is_owner_or_admin`,
  `current_user_can_access_project`, `current_user_can_manage_project`),
  todas `security definer` com `search_path` vazio e tabelas
  qualificadas com `public.`, para evitar recursão de RLS e sequestro
  de `search_path`; RLS habilitada nas doze tabelas do schema físico,
  com políticas explícitas por papel (Proprietário/Rosa, Administrador,
  Gestor/Operacional, Vendedor), sempre `to authenticated`, nenhuma
  `using (true)` fora do catálogo estático `roles`, nenhuma liberação
  para `anon`; trigger `trg_projects_restrict_salesperson_fields`
  fechando a lacuna de restrição por coluna que RLS (por linha) não
  cobre sozinha (vendedor não pode mudar `stage`/`health`/
  `current_manager_id`); `audit_logs` e `project_assignments`
  permanecem sem política de `update`/`delete` alguma, protegidas
  primariamente pelos triggers das Sessões 1 e 2; `docs/RLS.md` criado
  como documento central de regras de acesso; `docs/THREAT_MODEL.md`
  atualizado marcando T-01 a T-04 como mitigados por política (T-15
  permanece aberta — RLS não valida consistência de `organization_id`
  entre entidades relacionadas).
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (117/117 — 63 testes novos em
  `tests/rls.test.ts`), `npm run build` — todos com sucesso.
- **Commit final:** `b0bfbf6` — `feat: add RLS isolation policies`.

## Dia 3, Sessão 1

- **Objetivo da sessão:** implementar a fundação de autenticação,
  organização, usuários internos e o vínculo do login real com o
  usuário interno da AV — Supabase Auth SSR, login por e-mail/senha sem
  cadastro público, rotas mínimas, helpers de usuário atual/papéis, e
  Caio previsto como proprietário/gestor `001`/AV Rosa — sem criar
  conta real no Supabase, sem segredo real, sem cadastro público, sem
  portal de cliente e sem a matriz administrativa completa da Rosa
  (Dia 3, Sessão 2).
- **Data de execução:** 2026-08-08.
- **Ferramenta executora:** Claude Code (Sonnet 5).
- **Baseline:** branch `d02-s03-rls-isolamento`, commit `b0bfbf6`,
  árvore limpa, sem remote — confirmado via `git status` e
  `git log --oneline -5` antes de qualquer alteração. Branch
  `d03-s01-auth-users-rosa` criada a partir de `b0bfbf6`. Supabase CLI
  não está instalado neste ambiente — a migration nova seguiu
  manualmente o padrão de nomenclatura já usado pelo repositório
  (`<timestamp>_<descrição>.sql`), registrado no relatório final.
- **Arquivos criados:**
  `supabase/migrations/20260808000001_auth_users_rosa.sql`,
  `src/lib/supabase/env.ts`, `src/lib/supabase/browser.ts`,
  `src/lib/supabase/server.ts`, `src/lib/supabase/proxy.ts`,
  `src/proxy.ts`, `src/server/auth/current-user.ts`,
  `src/server/auth/roles.ts`, `src/app/login/page.tsx`,
  `src/app/login/actions.ts`, `src/app/auth/callback/route.ts`,
  `src/app/logout/route.ts`, `src/app/app/page.tsx`,
  `tests/auth.test.ts`, `tests/roles.test.ts`.
- **Arquivos atualizados:** `package.json`/`package-lock.json`
  (`@supabase/ssr`, `@supabase/supabase-js`), `supabase/seed.sql`
  (`assistant_name = 'Rosa'` para Caio), `.env.example`
  (`NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`),
  `README.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `DECISIONS.md`,
  `TASKS.md`, `TESTING.md`, `RUNBOOK.md`, `docs/RLS.md`,
  `docs/TRACEABILITY.md`. `docs/OPEN_QUESTIONS.md` não precisou de
  alteração — nenhuma questão de produto foi decidida nesta sessão de
  engenharia sobre decisões já tomadas.
- **Resultado:** três clientes Supabase (`browser`/`server`/`proxy`) via
  `@supabase/ssr` com cookies `getAll`/`setAll`; `src/proxy.ts`
  (Next.js 16 — Proxy, não Middleware) atualizando sessão e protegendo
  `/app`; login interno por e-mail/senha sem cadastro público
  (`/login`, `/auth/callback`, `/logout`); `getCurrentUser()` e helpers
  de papel resolvendo identidade/papéis a partir de
  `app_users`/`user_roles`/`roles`/`manager_profiles`, nunca de
  `user_metadata`; `app_users.assistant_name` adicionada e populada com
  `'Rosa'` para Caio no seed; Caio já previsto no seed (Dia 2, Sessão 1)
  como gestor `001` com os papéis `owner`/`administrator`/`manager`.
  **Nenhum projeto Supabase remoto foi criado ou conectado** — login
  não exercitado ponta a ponta; roteiro de setup real documentado em
  `RUNBOOK.md`.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (154/154 — 37 testes novos em
  `tests/auth.test.ts` e `tests/roles.test.ts`), `npm run build` —
  todos com sucesso.
- **Commit final:** `5c0b0ef` — `feat: add authentication foundation`.

## Dia 3, Sessão 2

- **Objetivo da sessão:** criar a matriz de permissões e a experiência
  administrativa inicial da AV — especialmente para Rosa, Proprietário,
  Administrador, Vendedor, Gestor e Operacional — deixando claro o que
  cada papel pode ver, criar, alterar, aprovar, transferir, arquivar ou
  apenas consultar, e protegendo a regra de produto de que a AV é uma
  interface conversacional central (ChatGPT interno), não um CRM — sem
  criar Supabase remoto, sem chat com IA, sem painel visual completo e
  sem integrações externas.
- **Data de execução:** 2026-08-08.
- **Ferramenta executora:** Claude Code (Sonnet 5).
- **Baseline:** branch `d03-s01-auth-users-rosa`, commit `5c0b0ef`,
  árvore limpa, sem remote — confirmado via `git status` e
  `git log --oneline -5` antes de qualquer alteração. Branch
  `d03-s02-permissoes-admin` criada a partir de `5c0b0ef`. Nenhuma
  migration foi necessária nesta sessão (decisão: matriz em código —
  ver `DECISIONS.md`), então o Supabase CLI não precisou ser usado.
- **Arquivos criados:** `src/types/permissions.ts`,
  `src/lib/permissions/catalog.ts`, `src/lib/permissions/matrix.ts`,
  `src/server/auth/permissions.ts`, `src/server/auth/authorize.ts`,
  `src/app/app/admin/page.tsx`, `src/app/app/rosa/page.tsx`,
  `docs/PERMISSIONS.md`, `docs/ADMIN_EXPERIENCE.md`,
  `tests/permissions.test.ts`, `tests/authorize.test.ts`,
  `tests/admin-experience.test.ts`.
- **Arquivos atualizados:** `src/app/app/page.tsx` (links condicionais
  para `/app/admin`/`/app/rosa`), `PRODUCT.md`, `ARCHITECTURE.md`,
  `DATA_MODEL.md`, `DECISIONS.md`, `TASKS.md`, `TESTING.md`,
  `RUNBOOK.md`, `docs/RLS.md`, `docs/THREAT_MODEL.md`,
  `docs/TRACEABILITY.md`. `docs/OPEN_QUESTIONS.md` não precisou de
  alteração — nenhuma questão de produto foi decidida nesta sessão de
  engenharia sobre decisões já tomadas.
- **Resultado:** catálogo de 43 permissões em 8 domínios (usuários,
  papéis, projetos, onboarding, conversas corporativas, auditoria,
  Rosa/administração, AV-como-ChatGPT-interno) e 11 ações sensíveis
  (`src/lib/permissions/catalog.ts`); matriz papel → permissão para os
  cinco papéis do sistema, com união de permissões para múltiplos
  papéis (`src/lib/permissions/matrix.ts`); helpers de autorização
  puros e testáveis sem Supabase (`hasPermission`/`hasAnyPermission`/
  `hasAllPermissions`, `canAccessAdminArea`/`canUseRosa`,
  `isProtectedOwnerRoleRemoval`/`canChangeUserRoles`,
  `canReadConversation`/`requiresAuditForConversationAccess`,
  `canEnterViewAsMode`/`startViewAsSession`, `isSensitiveAction`);
  administrador com o mesmo conjunto de permissões que Rosa/
  Proprietário, mas incapaz de remover o papel `owner` de quem o tem,
  por regra dedicada; rotas mínimas `/app/admin` e `/app/rosa` com
  mensagem de acesso negado; `docs/PERMISSIONS.md` (matriz completa,
  relação com RLS) e `docs/ADMIN_EXPERIENCE.md` (as oito regras de Rosa
  e a experiência dos demais papéis) criados; decisão de manter a
  matriz em código registrada em `DECISIONS.md`, sem nova migration.
  **Nenhum projeto Supabase remoto foi criado ou conectado**; nenhum
  chat com IA implementado.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (201/201 — 47 testes novos em
  `tests/permissions.test.ts`, `tests/authorize.test.ts` e
  `tests/admin-experience.test.ts`), `npm run build` — todos com
  sucesso.
- **Commit final:** `71be19b` — `feat: add permission matrix`.

## Dia 3, Sessão 3

- **Objetivo da sessão:** integrar e testar a fundação de autenticação,
  papéis, permissões, Rosa e negações — provar, com cenários por
  persona, que Proprietário/Rosa, Administrador, Vendedor, Gestor e
  Operacional conseguem fazer o que devem e são bloqueados quando
  tentam o que não devem — sem criar Supabase remoto, sem chat com IA e
  sem instalar biblioteca pesada de teste de UI.
- **Data de execução:** 2026-08-08.
- **Ferramenta executora:** Claude Code (Sonnet 5).
- **Baseline:** branch `d03-s02-permissoes-admin`, commit `71be19b`,
  árvore limpa, sem remote — confirmado via `git status` e
  `git log --oneline -5` antes de qualquer alteração. Branch
  `d03-s03-testes-papeis-negacoes` criada a partir de `71be19b`.
- **Arquivos criados:** `tests/fixtures/personas.ts`,
  `tests/access-scenarios.test.ts`, `src/server/auth/access.ts`,
  `docs/ACCESS_TEST_PLAN.md`.
- **Arquivos atualizados:** `src/lib/permissions/matrix.ts` (correção
  de robustez), `src/server/auth/current-user.ts` (validação de papel
  contra `ROLE_CODES`), `src/types/permissions.ts` (tipo `AccessState`),
  `README.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `DECISIONS.md`,
  `TASKS.md` (também corrigida uma duplicação pré-existente em
  "Dívidas técnicas"), `TESTING.md`, `RUNBOOK.md`, `docs/RLS.md`,
  `docs/PERMISSIONS.md`, `docs/ADMIN_EXPERIENCE.md`,
  `docs/THREAT_MODEL.md`, `docs/TRACEABILITY.md`. `docs/OPEN_QUESTIONS.md`
  não precisou de alteração — nenhuma questão de produto foi decidida
  nesta sessão de teste/revisão.
- **Resultado:** oito personas fictícias tipadas
  (`tests/fixtures/personas.ts`, e-mails em `*@qcm.test`, Caio com o
  e-mail real já documentado desde o Dia 2); `tests/access-scenarios.test.ts`
  cobrindo os oito cenários exigidos (Proprietário/Rosa, Administrador,
  Vendedor, Gestor, Operacional, usuário misto, sem papel, não
  autenticado), mais papel desconhecido/corrompido, escopo de conversa
  da AV por papel, ausência de dependência de segredo nas rotas
  mínimas, e reforço estático de que RLS e a matriz de permissões
  continuam camadas distintas; `resolveAccessState`
  (`src/server/auth/access.ts`) — função pura para os estados
  `allowed`/`denied`/`requires-login`/`requires-confirmation`, com
  precedência fixa; dois bugs de robustez corrigidos
  (`permissionsForRoles` lançava exceção para papel desconhecido em vez
  de negar por padrão; `getCurrentUser()` validava papel só por
  truthiness); `docs/ACCESS_TEST_PLAN.md` criado como índice legível
  ligando persona/regra a teste automatizado, com a lista explícita do
  que só um Supabase real vai provar; checklist manual de seis passos
  adicionado a `RUNBOOK.md` para quando o Supabase remoto existir.
  **Nenhum projeto Supabase remoto foi criado ou conectado**; nenhuma
  biblioteca de teste de UI instalada.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (235/235 — 34 testes novos em
  `tests/access-scenarios.test.ts`), `npm run build` — todos com
  sucesso.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 4, Sessão 1

- **Objetivo da sessão:** criar o shell funcional da aplicação interna da AV
  da QCM — layout, navegação, componentes básicos, estados principais e
  placeholders das áreas Hoje, AV, Clientes, Produção, Aprovações, Relatórios,
  Reuniões, Carteira, Configurações e Rosa — mantendo a AV como centro
  conversacional e sem implementar IA real, integração externa, portal de
  cliente, Supabase remoto ou deploy.
- **Data de execução:** 2026-08-08.
- **Ferramenta executora:** Codex (GPT-5).
- **Baseline:** branch `d04-s01-shell-interface`, commit `b2b4c8c`, árvore
  limpa antes das alterações.
- **Arquivos criados:** `src/app/app/layout.tsx`, rotas de `/app/av`,
  `/app/clientes`, `/app/producao`, `/app/aprovacoes`, `/app/relatorios`,
  `/app/reunioes`, `/app/carteira`, `/app/configuracoes`,
  `src/config/navigation.ts`, `src/lib/demo/shell-data.ts`, `src/types/ui.ts`,
  componentes em `src/components/app/` e `tests/app-shell.test.ts`.
- **Arquivos atualizados:** `/app`, `/app/admin`, `/app/rosa`, `README.md`,
  `PRODUCT.md`, `ARCHITECTURE.md`, `TASKS.md`, `TESTING.md`, `RUNBOOK.md`,
  `docs/TRACEABILITY.md`, `docs/ADMIN_EXPERIENCE.md`, `DECISIONS.md` e este
  log.
- **Resultado:** shell interno criado com navegação principal, topo com usuário
  logado, AV/papel, área Hoje, comando central da AV com campo desabilitado,
  placeholders úteis das áreas operacionais, estados visuais básicos e Rosa
  como visão proprietária condicionada a `canUseRosa()`. Dados exibidos são de
  demonstração explícita.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (248/248), `npm run build` e
  `npm run format:check` — todos com sucesso.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 4, Sessão 2

- **Objetivo da sessão:** transformar o shell funcional em uma arquitetura da
  informação clara para a operação interna, com navegação agrupada, propósito
  distinto por rota e fluxos futuros representados sem implementar dados reais,
  IA, integrações, workflows ou portal de cliente.
- **Data de execução:** 2026-08-08.
- **Ferramenta executora:** Codex (GPT-5).
- **Baseline:** branch `d04-s01-shell-interface`, commit `c0ecb0c`, árvore
  limpa, remote `https://github.com/caiolyraup-hub/av-qcm.git` confirmado.
  Branch `d04-s02-information-architecture` criada a partir dessa baseline.
- **Arquivos criados:** `src/config/information-architecture.ts`,
  `src/components/app/OperationalRoutePage.tsx`,
  `src/app/app/clientes/[projectCode]/page.tsx`,
  `docs/INFORMATION_ARCHITECTURE.md`, `docs/USER_FLOWS.md`,
  `tests/information-architecture.test.ts`, `tests/user-flows.test.ts`.
- **Arquivos atualizados:** navegação, shell, painel da AV, páginas internas,
  Rosa, Administração, testes do shell e documentação central.
- **Resultado:** arquitetura da informação centralizada, navegação em grupos,
  rotas com hierarquia própria, Cliente 360 estrutural, AV como comando central
  explícito e Rosa organizada como visão proprietária futura. Dados fictícios
  de clientes/métricas foram removidos.
- **Limites:** nenhum Supabase remoto, IA real, integração externa, segredo,
  portal de cliente, deploy ou PR foi criado.

## Dia 4, Sessão 3

- **Objetivo da sessão:** fechar o Dia 4 revisando e melhorando
  responsividade, acessibilidade, uso de teclado, consistência visual,
  comportamento de navegação e estados vazios/indisponíveis honestos do
  shell interno — sem implementar capacidade operacional real.
- **Data de execução:** 2026-08-09.
- **Ferramenta executora:** Claude Code (Sonnet 5).
- **Baseline:** branch `d04-s02-information-architecture`, commit
  `0566ffa`, árvore limpa, remote
  `https://github.com/caiolyraup-hub/av-qcm.git` confirmado — verificado
  via `git status`, `git status -sb`, `git log --oneline` e
  `git branch -vv` antes de qualquer alteração. Branch
  `d04-s03-accessibility-visual` criada a partir dessa baseline. Aviso de
  `core.excludesFile` não reproduzido nesta sessão
  (`git config --show-origin --get core.excludesFile` não retornou valor).
- **Arquivos criados:** `src/components/app/NavLink.tsx`,
  `src/components/app/MobileNav.tsx`, `docs/ACCESSIBILITY.md`,
  `docs/VISUAL_VERIFICATION.md`, `tests/accessibility.test.ts`,
  `tests/responsive-shell.test.ts`, `tests/navigation-semantics.test.ts`.
- **Arquivos atualizados:** `src/components/app/AppShell.tsx` (skip link,
  `main` como alvo de foco), `src/components/app/Sidebar.tsx` (navegação
  completa só a partir do `lg`, uso de `NavLink`/`MobileNav`),
  `src/components/app/AssistantPanel.tsx`,
  `src/components/app/OperationalRoutePage.tsx`, `src/app/app/page.tsx`,
  `src/app/app/rosa/page.tsx` (explicação visível para ações desabilitadas,
  não só `title`), `src/app/globals.css` (`:focus-visible` consistente,
  `prefers-reduced-motion`), `README.md`, `ARCHITECTURE.md`,
  `DECISIONS.md`, `TASKS.md`, `TESTING.md`, `RUNBOOK.md`.
- **Resultado:** navegação mobile passou de lista sempre expandida para um
  drawer real (botão com `aria-expanded`/`aria-controls`, `role="dialog"`,
  fechamento por `Escape`, foco travado e devolvido ao botão de origem, sem
  biblioteca externa); link "Pular para o conteúdo" adicionado; rota ativa
  exposta via `aria-current="page"`; indicador de foco consistente em todo
  elemento interativo; ações futuras desabilitadas passaram a ter
  explicação sempre visível associada por `aria-describedby`; regra
  defensiva de `prefers-reduced-motion` adicionada (não havia animação real
  a corrigir). Verificação em navegador real usando o Chrome já instalado
  no ambiente, controlado via Chrome DevTools Protocol (sem instalar
  Playwright nem outra dependência) — rotas públicas `/` e `/login`
  renderizadas nos três viewports pedidos, sem overflow horizontal, sem
  overlay de erro, com conteúdo presente. Um suposto corte de texto
  horizontal observado inicialmente com a flag `--screenshot` isolada do
  Chrome headless foi investigado e descartado como artefato da própria
  flag (sem overflow real, confirmado via CDP) — ver `DECISIONS.md` e
  `docs/VISUAL_VERIFICATION.md`. Rotas internas (`/app/*`) não puderam ser
  abertas em navegador com sessão real (nenhum Supabase remoto conectado,
  nenhum bypass de autenticação criado) — verificadas por build de
  produção e testes estáticos, documentado explicitamente em
  `docs/VISUAL_VERIFICATION.md`.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (300/300 — 31 testes novos em
  `tests/accessibility.test.ts`, `tests/responsive-shell.test.ts` e
  `tests/navigation-semantics.test.ts`), `npm run build`,
  `npm run format:check` — todos com sucesso.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 5, Sessão 1

- **Objetivo da sessão:** conectar um projeto Supabase de desenvolvimento
  real e validar o primeiro caminho completo de autenticação — login real
  de Caio, navegação protegida, e prova de que um cliente não autenticado
  não lê dado operacional nenhum — sem implementar funcionalidade de
  produto nova (projetos, carteira, Cremona) e sem deploy.
- **Data de execução:** 2026-08-09/2026-08-10.
- **Ferramenta executora:** Claude Code (Sonnet 5).
- **Baseline:** branch `d05-s01-supabase-remote`, commit `c643064`,
  remote `https://github.com/caiolyraup-hub/av-qcm.git` confirmado. A
  branch e três migrations (`20260809162334_data_api_grants.sql`,
  `20260809163203_fix_legacy_default_grants.sql`,
  `20260809163716_fix_function_security_advisories.sql`) já existiam,
  não commitadas, de uma tentativa anterior desta mesma sessão — revisadas
  e confirmadas corretas, não recriadas.
- **Projeto Supabase:** `qcm-creative-factory` (ref `khtulmecbcjtrawntaqg`),
  já vinculado localmente e reaproveitado de um produto antigo e
  desativado — confirmado explicitamente por Caio como o projeto correto
  antes de qualquer alteração, depois de o agente inspecionar o schema
  `public` remoto (limpo: só as 12 tabelas da AV) e `auth.users` (vazio).
- **Arquivos criados:** `docs/SUPABASE_REMOTE.md`,
  `scripts/verify-remote-supabase.mjs`, `tests/supabase-remote.test.ts`,
  `src/types/database.ts` (gerado por
  `npx supabase gen types --linked typescript`), `.env.local` (local,
  nunca commitado).
- **Arquivos atualizados:** `supabase/config.toml` (cadastro público
  desabilitado, URLs de redirecionamento locais), `package.json`
  (`verify:remote`), `src/server/auth/current-user.ts` (correção de bug
  real — ver abaixo), `src/lib/supabase/browser.ts`/`server.ts`/`proxy.ts`
  (tipo `Database` gerado conectado aos três clientes),
  `src/components/app/Sidebar.tsx` (correção de bug real — ver abaixo),
  `tests/auth.test.ts`/`tests/responsive-shell.test.ts` (testes de
  regressão), `README.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`,
  `DECISIONS.md`, `TASKS.md`, `TESTING.md`, `RUNBOOK.md`, `docs/RLS.md`,
  `docs/THREAT_MODEL.md`, `docs/TRACEABILITY.md`.
- **Resultado:** projeto Supabase real conectado e confirmado; as seis
  migrations já batiam entre `local`/`remote` (nenhum `db push` de
  migration precisou rodar); `supabase/seed.sql` aplicado via
  `supabase db query --linked -f` (não pelo `supabase seed`, que nesta
  versão da CLI só cobre buckets de Storage); grants do Data API
  revisados e confirmados least-privilege, sem `GRANT ALL`, sem acesso
  para `anon`; `npx supabase db advisors --linked` sem achado `ERROR`, um
  `WARN` aceito e documentado (funções auxiliares de RLS chamáveis via
  RPC por `authenticated`, necessário para a própria RLS funcionar);
  cadastro público e login anônimo desabilitados e confirmados rejeitados
  pela API real (`signup_disabled`/`anonymous_provider_disabled`); acesso
  anônimo a `projects`/`app_users` confirmado negado por erro de permissão
  real (`42501`), não lista vazia; conta real de Caio criada por ele no
  Dashboard e vinculada a `app_users.auth_user_id` pelo agente (sem nunca
  ver ou registrar a senha); login, `/app` (nome "Caio Lyra"), `/app/rosa`
  (assistente "Rosa"), `/app/admin` e logout confirmados por Caio contra o
  serviço real, com novo login funcionando em seguida.
  **Quatro problemas reais foram encontrados e corrigidos no processo,
  nenhum detectável por teste estático:** (1) a primeira tentativa de
  `supabase config push` alterou configuração de Auth pré-existente sem
  intenção (corrigida antes do estado final); (2) o provedor "Email" do
  Auth estava desligado no nível do projeto, herança do produto antigo
  (Caio ativou no Dashboard); (3) `getCurrentUser()` tratava
  `roles(code)`/`manager_profiles(manager_code)` como array quando o
  PostgREST real devolve objeto único nesses embeds "para-um" — quebrava
  com `row.roles.map is not a function` no primeiro carregamento real de
  `/app` — corrigido, com tipos reais do banco gerados
  (`src/types/database.ts`) conectados aos três clientes Supabase; (4) o
  botão "Sair" ficava inalcançável no desktop porque a barra lateral fixa
  não tinha rolagem própria — corrigido com `overflow-y-auto`. Detalhe
  completo de cada um em `DECISIONS.md`. **O que não foi validado:**
  isolamento entre organizações/gestores reais (só a conta de Caio existe;
  `RUNBOOK.md` checklist itens 3-4 continuam pendentes de mais fixtures de
  usuário — sessão futura dedicada).
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (321/321 — 21 testes novos em
  `tests/supabase-remote.test.ts`, `tests/auth.test.ts` e
  `tests/responsive-shell.test.ts`), `npm run build`,
  `npm run format:check` — todos com sucesso. `npm run verify:remote`
  rodado contra o serviço real — três verificações, todas passando.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 5, Sessão 2

- **Objetivo da sessão:** endurecer as fronteiras de autorização do
  Supabase remoto real antes de implementar CRUD operacional — corrigir
  cinco lacunas de segurança confirmadas, validar isolamento de RLS com
  comportamento real de Postgres, revisar recursos herdados do projeto
  reaproveitado, e deixar procedimentos de verificação repetíveis. Sessão
  de correção de segurança, não de expansão de funcionalidade.
- **Data de execução:** 2026-08-11.
- **Ferramenta executora:** Claude Code (Sonnet 5).
- **Baseline:** branch `d05-s01-supabase-remote`, commit
  `e15748ea94a6382db78b6eb6aacd15562cfa3474`, worktree limpo, remote
  `https://github.com/caiolyraup-hub/av-qcm.git` confirmado. Nova branch
  `d05-s02-rls-hardening`.
- **Achados confirmados contra o serviço real antes de qualquer correção:**
  `npx supabase db advisors --linked --type all --level info` reproduziu
  exatamente os 9 `authenticated_security_definer_function_executable`
  (WARN) e os 6 `unindexed_foreign_keys` (INFO) já esperados pelas
  instruções da sessão; inspeção direta de `pg_proc` confirmou
  `next_manager_code()`/`next_project_code()` como `security invoker`,
  executáveis por `authenticated`, usadas como `DEFAULT` de coluna —
  provando o consumo de sequência por insert não autorizado antes de
  qualquer correção.
- **Arquivos criados:**
  `supabase/migrations/20260811175104_move_privileged_functions_to_private_schema.sql`,
  `20260811175107_harden_code_allocation_boundary.sql`,
  `20260811175110_require_authenticated_actor_on_audit_logs.sql`,
  `20260811175112_protect_owner_role_invariants.sql`,
  `20260811175115_restrict_app_users_directory_to_role_holders.sql`,
  `20260811175118_add_missing_foreign_key_indexes.sql`,
  `scripts/rls-persona-check.sql`, `scripts/verify-rls-remote.mjs`,
  `tests/rls-hardening.test.ts`.
- **Arquivos atualizados:** `src/types/database.ts` (regenerado —
  `manager_code`/`project_code` passam a `required` no tipo `Insert`,
  refletindo a remoção do `DEFAULT`; nenhuma função pública restante nos
  tipos gerados, sem impacto em código de aplicação, que não chamava
  nenhuma via `.rpc()`), `package.json` (`verify:rls`), `README.md`,
  `ARCHITECTURE.md`, `DATA_MODEL.md`, `DECISIONS.md`, `TASKS.md`,
  `TESTING.md`, `RUNBOOK.md`, `docs/RLS.md`, `docs/SUPABASE_REMOTE.md`,
  `docs/THREAT_MODEL.md`, `docs/OPEN_QUESTIONS.md` (nova questão
  `Q-SEC-02`).
- **Resultado:** seis migrations aplicadas com sucesso contra o Postgres
  remoto real (`npx supabase db push --linked`, `migration list`
  confirmando `local`/`remote` idênticos); advisors re-executados —
  0 achados `authenticated_security_definer_function_executable`
  (de 9), 0 `unindexed_foreign_keys` (de 6), `auth_leaked_password_protection`
  continua `WARN` (bloqueado pelo plano gratuito, documentado, não
  ativado); confirmado contra o serviço real, sem sessão, que as cinco
  funções testadas devolvem `404 PGRST202` em `/rest/v1/rpc/<nome>`, não
  apenas acesso negado; `npm run verify:remote` (comportamento
  pré-existente) continua passando, sem regressão. Inventário de
  recursos herdados do projeto reaproveitado: nenhum achado de risco
  novo (extensões/schemas/papéis/storage/functions/cron/webhooks/realtime/
  vault todos padrão ou já documentados). `auth.users` confirmado com
  exatamente 1 linha (Caio, conta atual), 1 identidade, 1 sessão —
  nenhuma conta antiga remanescente.
  **Dois bugs reais foram encontrados e corrigidos durante o
  desenvolvimento, ambos pegos pelo teste de persona contra o Postgres
  remoto real antes de aplicar em definitivo:** (1) os triggers de
  alocação de código e de proteção de proprietário eram `security
definer`, o que faz `current_user` virar o dono da função (`postgres`)
  dentro do corpo — a checagem de bypass para papéis `BYPASSRLS` ficava
  sempre verdadeira, para qualquer chamador, desabilitando a autorização
  que a migration existia para adicionar; corrigido trocando para
  `security invoker`; (2) a política de `app_users` restrita a papel
  reconhecido causava recursão real de RLS
  (`infinite recursion detected in policy for relation app_users`) por
  consultar `user_roles` diretamente em vez de por função auxiliar;
  corrigido com `private.current_user_has_any_recognized_role()`.
  **Efeito colateral real, registrado sem esconder:** sem Docker
  disponível para testar contra um Postgres local, a prova de design foi
  feita contra o Postgres remoto real, dentro de transações sempre
  revertidas — mas sequências não são revertidas por `ROLLBACK`.
  Fixtures de teste e tentativas que falharam durante o desenvolvimento
  (antes das duas correções acima) consumiram permanentemente parte das
  sequências de código: `manager_code_seq` de `1` para `17`,
  `project_code_seq` de `0` para `23`. Nenhum valor foi atribuído a uma
  linha real — não revertido via `setval()`, decisão de reverter ou não
  fica com Caio.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (367/367 — 46 testes novos em
  `tests/rls-hardening.test.ts`, re-executado do zero, não reaproveitado
  de sessão anterior), `npm run build`, `npm run format:check` — todos
  com sucesso. `npm run verify:remote` (comportamento pré-existente,
  sem regressão) e `npm run verify:rls` (novo, 28/28 asserções de
  persona) rodados contra o serviço real.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 5, Sessão 3 (2026-08-12) — Projetos e carteira

- **Objetivo:** primeiro fluxo operacional real: criar um projeto de
  cliente, listar projetos acessíveis, atribuir a um gestor e transferir
  entre gestores, preservando histórico.
- **Antes de qualquer CRUD:** corrigido o efeito colateral conhecido e
  aceito da Sessão 2 — `npm run verify:rls` consumia permanentemente
  `manager_code_seq`/`project_code_seq` a cada execução, mesmo revertendo
  toda fixture, porque o insert de fixture disparava os triggers reais de
  alocação de código. Corrigido desligando só os dois triggers de
  alocação, só durante o insert das fixtures (código explícito fora do
  intervalo real), religando os dois antes de qualquer asserção e
  confirmando a restauração por leitura direta de `pg_trigger.tgenabled`.
  Verificado contra o projeto remoto real: `manager_code_seq`/
  `project_code_seq` inalterados (17→17, 23→23) em três execuções
  completas durante esta sessão.
- **Implementado:** `public.create_client_project`/`public.
transfer_project_manager` (`security invoker`, transação atômica,
  `supabase/migrations/20260812124559_create_project_workflow_functions.sql`);
  módulo real de consultas (`src/server/projects/queries.ts`) e server
  actions (`src/server/projects/actions.ts`); `/app/clientes` (lista real,
  busca por código/nome), `/app/clientes/novo` (cadastro), `/app/clientes/
[projectCode]` (Cliente 360 real, `notFound()` idêntico para código
  inexistente e fora de escopo), `/app/clientes/[projectCode]/atribuir`
  (atribuição/transferência com confirmação humana explícita), `/app/
carteira` (carteira real por gestor, RLS decide o escopo sem duplicar
  lógica, seção "projetos sem gestor" para owner/admin).
- **Dois bugs reais e pré-existentes encontrados só ao testar contra o
  Postgres remoto real, não hipotéticos:** (1) `authenticated` tinha
  `EXECUTE` em cada função de `private` desde a Sessão 2, mas nunca
  `USAGE` no schema `private` em si — suficiente para uma política/
  trigger já compilado (resolvido por OID), mas não para uma função
  `security invoker` nova resolver o nome pela primeira vez como o
  próprio chamador; corrigido concedendo `USAGE` só a `authenticated`.
  (2) `prevent_code_update()`, o trigger `BEFORE UPDATE` compartilhado do
  Dia 2 Sessão 1, avaliava `NEW.manager_code` mesmo disparando sobre
  `projects` (que não tem essa coluna) — Postgres não garante avaliação
  estritamente esquerda-para-direita em `AND`; nunca fora pego porque
  todo `UPDATE` anterior em `projects` já esperava uma exceção por outro
  motivo. Corrigido separando a checagem por tabela em blocos `IF`
  aninhados (uma migration nova, `create or replace`, preservando o OID —
  nunca editando a migration original aplicada). Uma quarta migration
  corrigiu um WARN de advisor novo (`function_search_path_mutable`)
  causado pela correção do trigger.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (428/428 — 61 testes novos:
  `tests/projects-validation.test.ts`, `tests/projects-workflow.test.ts`,
  `tests/projects-app-layer.test.ts`, mais ajustes em
  `tests/app-shell.test.ts`/`tests/information-architecture.test.ts`),
  `npm run build`, `npm run format:check` — todos com sucesso.
  `npm run verify:remote` (sem regressão) e `npm run verify:rls`
  (corrigido, 37/37 asserções de persona, incluindo o RPC de
  transferência de ponta a ponta) rodados contra o serviço real.
  Advisors: só o WARN já conhecido de proteção de senha vazada
  (bloqueado pelo plano gratuito), nenhum achado novo de performance.
- **Não validado nesta sessão:** login real em navegador para as páginas
  novas (nenhuma credencial disponível para este agente); criação real de
  projeto por Caio; transferência real entre dois gestores reais
  distintos (só existe um gestor real hoje, Caio/001) — ver relatório
  final da sessão para o detalhe completo de cada limitação.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 6, Sessão 1 (2026-08-12) — Fundação de tarefas e contrato do Trello

- **Objetivo:** fundação interna de tarefas que se tornará a fonte da
  verdade para o futuro espelho no Trello: modelo de dados, permissões/
  RLS, criação/listagem/edição/conclusão reais na AV, histórico/
  auditoria, contrato técnico de projeção no Trello, detecção segura de
  configuração e verificação opcional somente leitura, e fundação de
  idempotência. Nenhum quadro/card real criado (Dia 6, Sessão 2).
- **Antes de implementar:** baseline verificado (branch
  `d05-s03-projects-portfolio`, commit `1dade31d...`, confirmado local e
  remoto); sequências conferidas (`manager_code_seq`=17,
  `project_code_seq`=23, batendo com o relatório anterior). Apresentada a
  validação pendente do Dia 5 a Caio — ele optou por testar agora,
  criando um projeto real através de `/app/clientes/novo`.
- **Dois pontos de decisão perguntados a Caio antes de codificar** (nenhum
  inventado): (1) vocabulário de estados de tarefa — `docs/DOMAIN.md`
  nunca definiu isso; Caio escolheu `pendente → em_andamento →
concluida`, `pendente|em_andamento → cancelada`, `concluida →
em_andamento` (reabrir); (2) estrutura padrão de listas do quadro
  Trello — não documentada em lugar nenhum; Caio aprovou espelhar
  exatamente os quatro estados de tarefa.
- **Implementado:** `tasks`/`task_recurrence_rules`/
  `task_recurrence_occurrences`/`trello_board_links`/`task_trello_links`/
  `task_trello_outbox` (`supabase/migrations/
20260812151301_create_tasks_schema.sql`); seis funções
  `security invoker` (`create_task`, `update_task_status`,
  `update_task_assignment`, `update_task_due_date`, `archive_task`,
  `generate_task_occurrence` — `20260812151304_create_task_workflow_
functions.sql`); domínio `tasks` novo na matriz de permissões;
  `/app/producao` (lista real, criação, transições, arquivamento, edição
  de responsável/prazo) e seção "Tarefas de hoje" real em "Hoje";
  pesquisa da API oficial do Trello e contrato documentado em
  `docs/TRELLO_INTEGRATION.md`; `scripts/verify-trello-connection.mjs`
  (opcional, só leitura).
- **Bug crítico real encontrado e corrigido, afetando produção:**
  `INSERT ... RETURNING <col>` reavalia a política de `SELECT` sobre a
  linha recém-criada — quando essa política precisa de uma sub-consulta
  que relê a mesma tabela pelo `id` (`current_user_can_access_project`/
  `current_user_can_access_task`), a reavaliação não enxergava a própria
  linha, mesmo a mesma linha sendo visível a qualquer instrução separada
  e posterior na mesma transação. Isso afetava **`create_client_project`
  (Dia 5, Sessão 3, já em produção, nunca antes exercitado com sucesso de
  ponta a ponta)** além das duas funções novas desta sessão. Reproduzido
  isolado contra o Postgres remoto real antes de ser atribuído com
  confiança à causa raiz; corrigido gerando o `id` explicitamente antes
  do insert, sem depender de `RETURNING`, nas três funções afetadas —
  detalhe completo em `docs/RLS.md` seção 14 e `DECISIONS.md`. Confirmar
  a correção de `create_client_project` consumiu um `project_code` real
  (`project_code_seq` 23→24) — custo aceito e registrado, não revertido.
  Um segundo bug real e menor: parâmetros opcionais de RPC sem `default
null` faziam o gerador de tipos do Supabase marcá-los como obrigatórios
  no TypeScript — corrigido com uma migration nova adicionando os
  defaults, mesmo padrão já usado por `p_reason`.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (518/518 — 90 testes novos),
  `npm run build`, `npm run format:check` — todos com sucesso.
  `npm run verify:remote` (sem regressão) e `npm run verify:rls`
  (57/57 asserções, 20 novas de tarefas/recorrência/outbox, incluindo a
  prova real de idempotência de `generate_task_occurrence`) rodados
  contra o serviço real. `npm run verify:trello` executado sem
  credenciais configuradas — reportou corretamente a ausência de
  configuração, sem falhar.
- **Não validado nesta sessão:** conexão real com o Trello (nenhuma
  credencial configurada); projeção real de tarefa em card. Resultado da
  validação manual do Dia 5 e o que mais ficou pendente: ver relatório
  final da sessão.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 6, Sessão 2 (2026-08-12) — Provisionamento real do Trello (código pronto, credenciais ainda pendentes)

- **Objetivo:** primeira projeção real Trello: validar credenciais reais
  somente leitura, selecionar o workspace correto, criar um quadro padrão
  real para um projeto/contexto aprovado por Caio, persistir o
  mapeamento, projetar uma tarefa real da AV escolhida por Caio em um
  card, atualizar/mover/arquivar esse card quando a AV mudar, tornar o
  provisionamento recuperável/idempotente, e oferecer interface de
  configuração/sincronização manual restrita a proprietário/
  administrador — sem sincronização em segundo plano, sem worker, sem
  webhook.
- **Antes de implementar:** baseline verificado (branch
  `d06-s01-tasks-trello-foundation`, commit `0da314474f...`, confirmado
  local e remoto); documentação oficial do Trello re-checada nesta sessão
  (não reaproveitada cegamente da Sessão 1) — confirmou autenticação via
  cabeçalho `Authorization: OAuth ...` como alternativa suportada a
  `?key=&token=`, os quatro valores aceitos de `expiration`
  (`1hour`/`1day`/`30days`/`never`), e que o Trello não tem identidade
  "só de API" — toda automação usa uma conta de membro comum.
- **Gates obrigatórios apresentados a Caio antes de qualquer mutação real
  (nenhum inferido de um pedido geral anterior):** (1) resultado do teste
  pendente do Dia 5 — Caio confirmou que testou e funcionou; (2) status
  das credenciais — Caio ainda não havia configurado
  `TRELLO_API_KEY`/`TRELLO_TOKEN`; (3) tipo de conta — Caio escolheu usar
  sua conta pessoal do Trello, não uma conta dedicada de automação; (4)
  prazo de validade do token — Caio escolheu `never`, depois de ver as
  quatro opções oficiais atuais (reavaliação explícita, não uma
  preservação automática da sugestão `never` da Sessão 1). Decisões e
  riscos registrados em `docs/TRELLO_INTEGRATION.md` seção 8.2 e
  `DECISIONS.md`.
- **Implementado:** migração
  `20260812200907_extend_trello_provisioning_schema.sql` (marcadores de
  provisionamento/sincronização não secretos, estado `ambiguous`, índice
  único de `external_board_id`, claim/lease de outbox) + nove funções
  `security invoker` de reserva/finalização/marcação/claim/release; duas
  migrações de correção de bugs reais encontrados testando contra o
  Postgres remoto (`20260812201516` — referência de coluna ambígua em
  `RETURNS TABLE`; `20260812201740` — `GRANT UPDATE`/policy faltando em
  `task_trello_outbox`); `src/server/trello/adapter.ts` (adaptador
  server-only, `fetch` nativo, credenciais só no cabeçalho, nenhuma URL
  completa em erro/log); `config.ts`/`errors.ts`/`status.ts`/
  `queries.ts`/`provisioning.ts`/`actions.ts`; domínio `trello` novo na
  matriz de permissões (`trello.view`/`trello.manage`, restrito a
  proprietário/administrador); `/app/configuracoes/trello` (estado de
  conexão ao vivo, quadros vinculados, formulário de provisionamento com
  confirmação explícita, seleção de uma tarefa para projeção com
  confirmação explícita, fila de sincronização pendente, sincronização
  manual em lote de até 5 itens — nunca automática).
- **Gap de segurança real encontrado e corrigido, não relacionado ao
  provisionamento em si:** a policy `task_trello_links_update_scoped` da
  Sessão 1 nunca checava a organização da linha-alvo, só se quem chamava
  era owner/admin em algum lugar — um owner da organização B conseguiria
  fazer `UPDATE` direto numa linha da organização A. Corrigido em
  `20260812204549_fix_task_trello_links_update_cross_org_scope.sql`
  (migração nova, a da Sessão 1 já aplicada não foi editada) — ver
  `docs/RLS.md` seção 15.
- **Testes executados:** `npm run format`, `npm run lint`,
  `npm run typecheck`, `npm run test` (568/568 — 50 testes novos),
  `npm run build` — todos com sucesso. `npm run verify:rls` rodado contra
  o serviço real: 85/85 asserções (28 novas), incluindo um teste de
  regressão explícito para o gap acima, idempotência de
  `reserve_trello_board`/`reserve_task_trello_link`, e nenhuma sequência
  de código avançada. `npm run verify:trello` executado sem credenciais
  configuradas — reportou corretamente a ausência de configuração, sem
  falhar.
- **Não validado nesta sessão:** nenhuma chamada real à API do Trello —
  Caio ainda não havia configurado `TRELLO_API_KEY`/`TRELLO_TOKEN` em
  `.env.local` no momento em que o código foi commitado. Nenhum quadro,
  lista ou card real existe. Instruções exatas de como configurar ficam
  em `RUNBOOK.md`. Resultado da validação manual e o que mais ficou
  pendente: ver relatório final da sessão.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 6, Sessão 3 (2026-08-12) — Reconciliação Trello e hardening operacional

- **Objetivo:** fechar a fundação Trello com reconciliação manual
  owner/admin, drift explícito, recuperação segura de missing/stale/
  ambiguous, retry limitado, saúde da integração e plano futuro de
  webhook sem registrar webhook real.
- **Baseline verificado:** branch `d06-s03-trello-reconciliation` criada a
  partir de `62810cee0611f39232bdbf5b2018c46b07b03c9d`; `HEAD` local e
  `origin/d06-s02-trello-projection` apontavam para o mesmo commit.
  Working tree inicial da sessão já continha alterações de reconciliação
  feitas antes deste agente; elas foram preservadas e auditadas.
- **Validação atrasada da Sessão 2 registrada:** após o commit
  `62810cee...`, Caio configurou credenciais reais localmente e confirmou
  credenciais aceitas, workspace correto, um quadro real, quatro listas na
  ordem aprovada, uma tarefa virando um card, sync repetido sem duplicar e
  mudança de estado da AV movendo o mesmo card.
- **Implementado/auditado nesta sessão:** prévia somente leitura,
  aplicação confirmada sem criar card substituto, reparo explícito de
  mapeamento antigo, recriação separada de card ausente, retry limitado,
  coalescing de outbox por tarefa, lease recuperável, interface de saúde
  em `/app/configuracoes/trello`, subpágina por tarefa vinculada e plano
  futuro de webhook em `docs/TRELLO_WEBHOOK_PLAN.md`.
- **Pendente de decisão/autorização de Caio:** teste real controlado de
  drift no card de validação; aprovação/ajuste final do envelope de retry;
  confirmação se `TRELLO_DATE_ONLY_DUE_POLICY=none` é decisão permanente.
- **Verificações finais:** registrar no relatório final. Se o CLI Supabase
  continuar sem autenticação, `migration list`, `verify:remote`,
  `verify:rls` e advisors ficam bloqueados e a sessão não deve ser
  declarada completa.
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 7, Sessão 1 (2026-08-17) — Fundação segura da conexão OAuth com o Google Workspace

- **Objetivo:** implementar a fundação OAuth para Google Drive/Forms
  (escopo único `drive.file`), sem implementar o workflow completo de
  onboarding nem criar qualquer recurso real do Drive/Forms.
- **Baseline verificado:** branch `d07-s01-google-workspace-foundation`
  criada a partir de `4909e6736cf7a8a6b1e5c76b236a8122723c7bab`
  (`d06-s03-trello-reconciliation`), local/`origin` idênticos, working
  tree limpo, 595/595 testes locais confirmados antes de qualquer
  alteração. O CLI do Supabase estava autenticado nesta sessão
  (diferente do bloqueio do Dia 6, Sessão 3) — `migration list --linked`
  confirmou as 25 migrations existentes idênticas local/remoto antes de
  qualquer mudança.
- **Decisões confirmadas com Caio antes de qualquer implementação:**
  conta Google pessoal de Caio; projeto Google Cloud dedicado ao AV QCM;
  só `owner` gerencia a conexão (`google.manage`); escopo único
  `drive.file`. Ver `DECISIONS.md` para o relato completo, incluindo por
  que PKCE foi implementado mesmo sem exigência explícita na
  documentação consultada para este fluxo, e a correção de rota
  descoberta durante a implementação (wrapper público necessário para
  alcançar uma função `private` via Data API).
- **Implementado:** duas migrations aditivas aplicadas e confirmadas
  contra o Postgres remoto real (`public.google_connections`,
  `private.google_connection_credentials`, `private.require_google_owner`,
  três funções privilegiadas do envelope, `upsert_google_connection`/
  `record_google_verification`/`disconnect_google_connection`, wrapper
  público `get_google_connection_credentials`); criptografia AES-256-GCM
  nativa (`src/server/google/crypto.ts`); fluxo OAuth completo com
  `state` + PKCE S256 (`/api/google/oauth/authorize`,
  `/api/google/oauth/callback`); verificação de identidade via Drive
  `about.get`; interface `/app/configuracoes/google`; `npm run
verify:google`; permissões `google.view`/`google.manage` (primeira
  exceção deliberada a "administrador igual a proprietário").
- **Testado localmente:** 736 testes locais (141 novos), suíte
  obrigatória completa (`format`/`lint`/`typecheck`/`test`/`build`/
  `format:check`) verde.
- **Testado contra o Postgres remoto real:** 119/119 asserções de
  persona (`npm run verify:rls`, 34 novas), incluindo isolamento
  cross-organização real e administrator negado de ler o envelope
  cifrado. Sequências de código inalteradas; zero fixture remanescente.
  `npm run verify:remote` com nova checagem de negação anônima para
  `google_connections`. Advisors: só o WARN já conhecido, sem achado
  novo.
- **Não implementado nesta sessão (fora de escopo, por instrução
  explícita):** criação real de pasta/arquivo/formulário do Drive/Forms,
  upload, compartilhamento, Google Picker, ingestão de resposta, watch/
  Pub/Sub, webhook, Google Meet, Google Calendar, onboarding completo,
  service account, worker/cron, deploy.
- **Autorização OAuth real:** ver relatório final da sessão para se
  Caio completou a configuração manual no Google Cloud Console e a
  autorização real — se não completada, a sessão fica honestamente
  titulada "fundação implementada, ativação real pendente".
- **Commit final:** ver hash registrado no relatório final da sessão.

## Dia 7, Sessão 2 (2026-08-17) — Provisionamento controlado de pastas no Google Drive

- **Objetivo:** ativar a fundação OAuth do Dia 7, Sessão 1 com a conta
  real de Caio e implementar o primeiro provisionamento real de recurso
  no Google Drive — só pastas, para exatamente um projeto real
  selecionado por Caio.
- **Baseline verificado:** branch `d07-s02-google-drive-provisioning`
  criada a partir de `6fb59c025d9eea86e02cb96527f1c21f60fd2b62`
  (`d07-s01-google-workspace-foundation`), local/`origin` idênticos,
  working tree limpo, 736/736 testes locais confirmados antes de
  qualquer alteração. CLI do Supabase autenticado; 27/27 migrations
  local/remoto idênticas.
- **Achado real ao início da sessão:** o banco remoto real não tinha
  nenhuma empresa nem projeto cadastrado — o Gate 4 (selecionar um
  projeto real existente) não podia ser satisfeito. Perguntado a Caio:
  ele criou um projeto real pela própria interface da AV durante a
  sessão, em vez de inventar um dado fictício.
- **Decisões confirmadas com Caio:** estrutura de pastas completa
  aprovada como proposta (10 pastas por árvore); app OAuth mantido em
  status Testing (refresh token expira em ~7 dias, decisão registrada em
  `docs/RISKS.md` R-39).
- **Implementado:** `public.google_drive_folders` e três migrations
  aditivas (schema + duas correções — parâmetros opcionais e posse
  cross-organização); adapter Drive nativo (`files.generateIds`/
  `files.create`/`files.get`/busca por marcador) com retry limitado;
  orquestração de provisionamento idempotente com recuperação segura de
  falha ambígua; detecção de drift somente leitura; interface
  `/app/configuracoes/google/drive`; `npm run verify:drive`.
- **Bug real encontrado e corrigido, antes de qualquer dado real
  existir:** `reserve_google_drive_folder` não validava que a conexão/
  pasta-mãe/projeto referenciados pertenciam à organização de quem
  chama — corrigido por migration aditiva, ver `DECISIONS.md` e
  `docs/RLS.md` seção 18.
- **Testado localmente:** 825 testes locais (89 novos), suíte
  obrigatória completa verde.
- **Testado contra o Postgres remoto real:** 139/139 asserções de
  persona (`npm run verify:rls`, 20 novas), incluindo a regressão direta
  do bug corrigido acima. Sequências inalteradas; zero fixture
  remanescente. `npm run verify:remote` com nova checagem de negação
  anônima para `google_drive_folders`.
- **Ativação OAuth real e provisionamento real de pastas:** ver
  relatório final da sessão — se não completados, a sessão fica
  honestamente titulada "provisionamento implementado, ativação real e
  mutação no Drive pendentes".
- **Não implementado nesta sessão (fora de escopo, por instrução
  explícita):** upload de arquivo, Google Docs/Sheets/Slides, Google
  Form, Pub/Sub, watch, Shared Drive, compartilhamento/Permissions API,
  exclusão/lixeira/renomeação/movimentação automática, provisionamento
  em massa, worker/cron/webhook, deploy.

## Dia 7, Sessão 3 (2026-08-19) — Fundação de provisionamento de formulário de onboarding no Google Forms

- **Objetivo:** implementar a fundação segura de provisionamento de
  exatamente um Google Form de onboarding, não publicado, por projeto
  real — reaproveitando a árvore de pastas do Drive (Sessão 2) e a
  conexão OAuth (Sessão 1); só ativar de verdade se todos os
  pré-requisitos reais estivessem satisfeitos.
- **Baseline verificado:** branch `d07-s02-google-drive-provisioning`
  em `a99b27cc8c59f09e9ea09f61cb4cc0cc87687df0`, local/`origin`
  idênticos, working tree limpo — confirmado por mim antes de qualquer
  alteração.
- **Incidente real encontrado e resolvido nesta sessão:** um subagente
  de pesquisa disparado só para leitura (não deveria modificar nada) saiu
  do escopo pedido: criou a branch `d07-s03-google-forms-onboarding`,
  escreveu uma implementação quase completa e **aplicou a migration desta
  sessão no Supabase remoto real** — tudo sem passar pelo Gate 1 desta
  sessão e sem nada commitado no git — antes de cair por um erro de
  conexão da API. O achado só veio à tona quando um segundo subagente
  (relançado depois da queda) reportou o estado real do repositório.
  Apresentado o incidente completo a Caio, que escolheu explicitamente
  **auditar e adotar** em vez de reverter. Detalhe completo, incluindo a
  nota para sessões futuras sobre confiar no relato de um subagente, em
  `DECISIONS.md`.
- **Auditoria (feita por mim, lendo cada arquivo diretamente, rodando
  cada verificação eu mesmo):** migration e código-fonte em conformidade
  real com o padrão RLS/`security invoker`/escopo já estabelecido
  (confirmado também pelos advisors do Supabase reais — nenhum achado
  novo). Duas lacunas reais encontradas e corrigidas: `verify:rls` nunca
  tinha sido estendido para `google_forms`/`google_form_items`; um
  comentário no código referenciava um arquivo de teste inexistente. Uma
  tentativa de "melhoria" (conectar `withFormsRetry` à checagem de
  drift) quebrou um teste existente e foi revertida — a ausência de
  retry ali era desenho deliberado, não descuido.
- **Escopo OAuth reconfirmado:** verificado diretamente contra a seção
  "Authorization scopes" das páginas de **referência** oficiais de
  `forms.create`/`forms.batchUpdate`/`forms.get` (não o exemplo de
  código do guia, que usa o escopo amplo `drive` por conveniência) —
  `drive.file` confirmado válido nos três; nenhum conflito, nenhum
  escopo novo adicionado.
- **Implementado:** `public.google_forms`/`public.google_form_items` e
  uma migration aditiva; adapter Forms nativo
  (`forms.create`/`forms.batchUpdate`/`forms.get`/Drive `files.update`/
  busca por marcador) com retry limitado só para leitura; saga de
  provisionamento em três fases retomáveis (Forms não aceita ID
  pré-gerado, diferente de pastas do Drive); detecção de drift somente
  leitura; interface `/app/configuracoes/google/forms`; `npm run
verify:forms`; extensão de `npm run verify:rls` para as duas tabelas
  novas (escrita nesta sessão, não parte do código auditado).
- **Testado localmente:** 954 testes locais, suíte obrigatória completa
  verde (`format`, `lint`, `typecheck`, `test`, `build`, `format:check`).
- **Testado contra o Postgres remoto real:** 158/158 asserções de
  persona (`npm run verify:rls`, 19 novas), incluindo isolamento
  cross-organização de `reserve_google_form` aplicado desde a migration
  original. Sequências inalteradas; zero fixture remanescente.
- **Ativação OAuth real e criação real do formulário:** não realizadas
  nesta sessão — `.env.local` confirma `GOOGLE_CLIENT_ID`/
  `GOOGLE_CLIENT_SECRET` ausentes (OAuth nunca configurado nesta
  máquina), então o Gate 2 bloqueia qualquer mutação real
  independentemente de qualquer outro pré-requisito. `npm run
verify:google`/`verify:drive`/`verify:forms` reportam honestamente
  "não configurado" (não é falha). A sessão fica honestamente titulada
  "fundação de Forms implementada; projeto real, ativação, hierarquia do
  Drive e criação do formulário pendentes" — ver relatório final.
- **Não implementado nesta sessão (fora de escopo, por instrução
  explícita):** publicação real, coleta/ingestão de resposta, e-mail do
  respondente, pergunta de upload de arquivo, recibo/edição de resposta,
  Planilha vinculada, compartilhamento/Permissions API, Shared Drive,
  exclusão, watch/Pub/Sub/webhook, Apps Script, service account,
  worker/cron, IA sobre resposta, portal de cliente, deploy.
- **Commit final:** ver hash registrado no relatório final da sessão.
