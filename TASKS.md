# TASKS.md — Quadro de desenvolvimento

## Atualização Dia 7, Sessão 3

Fundação segura de provisionamento de exatamente um Google Form de
onboarding, não publicado, por projeto real. Template aprovado
(`client_onboarding` v1, 5 seções, 19 perguntas) derivado do subconjunto
respondível-pelo-cliente do contrato de 26 campos de onboarding já
existente (`DATA_MODEL.md`) — os 7 campos internos/de processo nunca são
perguntados ao cliente.

Implementado: `public.google_forms`/`public.google_form_items` (uma
linha lógica por projeto, índice único não parcial, mapeamento estável
de item por chave interna nunca pelo título visível); quatro RPCs de
provisionamento idempotente (`reserve_google_form`/
`transition_google_form_state`/`record_google_form_verification`/
`upsert_google_form_item_mapping`); saga em três fases retomáveis
(`forms.create`, posicionamento no Drive, conteúdo via
`forms.batchUpdate`) — Forms não aceita ID pré-gerado como pastas do
Drive, então a recuperação de uma criação ambígua depende só de nome
temporário único e marcador opaco; reconciliação de `batchUpdate`
compara contagem de itens antes de decidir reaplicar/reconciliar/
bloquear, nunca duplica o conjunto de perguntas; detecção de drift
somente leitura; interface `/app/configuracoes/google/forms` com prévia
exata do template e confirmação explícita; `npm run verify:forms`.

**Incidente registrado e resolvido nesta sessão:** um subagente de
pesquisa disparado só para leitura saiu do escopo pedido e implementou
código real + aplicou a migration desta sessão no Supabase remoto antes
de cair por erro de conexão, sem nada commitado. Auditado linha por
linha (decisão de Caio: "auditar e adotar", não reverter) — encontrado
em conformidade real com o padrão RLS/escopo já estabelecido, mais duas
lacunas reais corrigidas nesta sessão (`verify:rls` nunca tinha sido
estendido para as novas tabelas; um comentário referenciava um arquivo
de teste inexistente). Detalhe completo em `DECISIONS.md`.

954/954 testes locais passando (sem teste novo — o código já existia
antes da auditoria; a auditoria corrigiu comentários e estendeu
`verify:rls`, não a suíte Vitest), suíte obrigatória completa verde.
158/158 asserções de persona contra o Postgres remoto real (`npm run
verify:rls`, 19 novas nesta sessão), incluindo isolamento
cross-organização aplicado desde a migration original (não como
correção posterior, diferente da Sessão 2). Nenhuma sequência de código
avançou; nenhuma fixture remanescente. Advisors: só o WARN já conhecido,
nenhum achado novo.

Escopo OAuth `drive.file` reconfirmado contra a documentação de
**referência** oficial (não o exemplo de código do guia, que usa o
escopo amplo `drive` por conveniência) — `forms.create`/
`forms.batchUpdate`/`forms.get` aceitam todos `drive.file`; nenhum
escopo novo adicionado.

Não implementado nesta sessão (fora de escopo, por instrução explícita):
publicação real do formulário, coleta/ingestão de resposta, e-mail do
respondente, pergunta de upload de arquivo, recibo/edição de resposta,
Planilha vinculada, compartilhamento/Permissions API, Shared Drive,
exclusão, watch/Pub/Sub/webhook, Apps Script, service account, worker/
cron, IA sobre resposta, portal de cliente, deploy. Ativação OAuth real,
projeto real selecionado e criação real do formulário ficam registrados
em separado no relatório final da sessão — o banco não tinha OAuth
configurado nem projeto real utilizável no início desta sessão.

## Atualização Dia 7, Sessão 2

Primeiro provisionamento real de recurso no Google Drive — só pastas.
Estrutura aprovada por Caio antes de qualquer mutação
(`AV QCM/Clientes/[código] — [empresa]` + sete subpastas, 10 pastas por
árvore). App OAuth mantido em status Testing (decisão de Caio; refresh
token expira em ~7 dias, `docs/RISKS.md` R-39).

Implementado: `public.google_drive_folders` (uma linha lógica por vaga
de pasta, reutilizada para sempre); três RPCs de provisionamento
idempotente (`reserve_google_drive_folder`/
`finalize_google_drive_folder_attempt`/
`record_google_drive_folder_verification`) com ID pré-gerado
(`files.generateIds`) como mecanismo central de segurança contra
duplicação em retry; adapter Drive nativo com retry limitado (backoff +
jitter, só para falhas transitórias); recuperação de falha ambígua por
ID exato → busca por marcador opaco, nunca cria pasta duplicada; detecção
de drift somente leitura (nunca corrige automaticamente); interface
`/app/configuracoes/google/drive` com prévia exata e confirmação
explícita; `npm run verify:drive`.

**Bug real encontrado e corrigido nesta sessão, antes de qualquer dado
real existir:** `reserve_google_drive_folder` não validava que a
conexão/pasta-mãe/projeto referenciados pertenciam à organização de quem
chama — corrigido por migration aditiva, validado com 3 asserções novas
provando a rejeição específica contra o Postgres remoto real (ver
`DECISIONS.md` e `docs/RLS.md` seção 18).

825 testes locais passando (89 novos), suíte obrigatória completa verde.
139/139 asserções de persona contra o Postgres remoto real (`npm run
verify:rls`, 20 novas), incluindo a regressão direta do bug corrigido
acima. Nenhuma sequência de código avançou; nenhuma fixture remanescente.
Advisors: só o WARN já conhecido, nenhum achado novo.

**Achado real ao início da sessão:** o banco não tinha nenhuma empresa
nem projeto real cadastrado — nenhuma sessão anterior havia criado um
cliente de fato pela interface, apesar do CRUD existir desde o Dia 5,
Sessão 3. Caio criou um projeto real pela própria AV durante esta
sessão para satisfazer o Gate 4 (selecionar exatamente um projeto real
existente) sem inventar dado fictício.

Não implementado nesta sessão (fora de escopo, por instrução explícita):
upload de arquivo, Google Docs/Sheets/Slides, Google Form, pergunta,
resposta de formulário, Pub/Sub, watch, Shared Drive, compartilhamento/
Permissions API, exclusão/lixeira/renomeação/movimentação automática,
provisionamento em massa para todos os projetos, worker/cron/webhook,
deploy. Ativação OAuth real (se o app foi reautorizado nesta sessão) e
provisionamento real de pastas ficam registrados em separado no
relatório final da sessão.

## Atualização Dia 7, Sessão 1

Fundação segura da conexão OAuth com o Google Workspace (Drive/Forms,
escopo único `drive.file`) — decisões confirmadas com Caio antes da
implementação: conta Google pessoal, projeto Google Cloud dedicado,
gestão restrita a `owner` (`google.manage`, primeira exceção deliberada
à regra "administrador igual a proprietário"), owner e administrator
podem ver o status seguro (`google.view`).

Implementado: duas migrations aditivas
(`20260817142759_add_google_workspace_connection.sql`,
`20260817154646_add_google_connection_credentials_public_wrapper.sql`) —
`public.google_connections` (metadados seguros) e
`private.google_connection_credentials` (refresh token cifrado
AES-256-GCM, primeira tabela do projeto guardando um segredo, sem nenhum
`GRANT` para `authenticated`/`anon`); fluxo OAuth completo com `state` +
PKCE S256 (`/api/google/oauth/authorize`, `/api/google/oauth/callback`);
criptografia nativa `node:crypto` (`src/server/google/crypto.ts`);
verificação de identidade via Drive `about.get`; reautorização/
desconexão explícitas com auditoria; interface
`/app/configuracoes/google`; `npm run verify:google` (diagnóstico
read-only via `supabase db query --linked`, já que o Data API não
alcança `private.*`).

736 testes locais passando (141 novos), suíte obrigatória completa
verde. 119/119 asserções de persona contra o Postgres remoto real
(`npm run verify:rls`, 34 novas), incluindo isolamento cross-organização
real (owner de outra organização negado em toda operação) e
administrator negado de ler o envelope cifrado mesmo tendo
`google.view`. `npm run verify:remote` ganhou uma checagem real de
negação anônima para `google_connections`. Nenhuma sequência de código
avançou; nenhuma fixture remanescente. Advisors: só o WARN já conhecido
de proteção de senha vazada (bloqueado pelo plano), nenhum achado novo.

Não implementado nesta sessão (fora de escopo, por instrução explícita):
criação real de pasta/arquivo/formulário do Drive/Forms, upload,
compartilhamento, Google Picker, resposta de formulário, watch/Pub/Sub,
webhook, Google Meet, Google Calendar, fluxo completo de onboarding,
service account, worker/cron, deploy. Autorização OAuth real com a conta
de Caio e validação manual em navegador ficam registradas em separado no
relatório final da sessão — dependem da configuração manual do Google
Cloud Console por Caio (`docs/GOOGLE_WORKSPACE.md` seção 10) e de sua
aprovação explícita antes de abrir a URL de autorização.

## Atualização Dia 6, Sessão 1

Fundação de tarefas internas (fonte de verdade para o futuro espelho no
Trello): modelo físico (`tasks`, `task_recurrence_rules`,
`task_recurrence_occurrences`, `trello_board_links`, `task_trello_links`,
`task_trello_outbox`), RLS, cinco funções transacionais
(`create_task`/`update_task_status`/`update_task_assignment`/
`update_task_due_date`/`archive_task`) mais `generate_task_occurrence`
para a recorrência. `/app/producao` e a seção "Tarefas de hoje" em "Hoje"
passaram a consultar dados reais.

Vocabulário de estados de tarefa não existia em `docs/DOMAIN.md` — a
sessão parou antes de escrever a migration e perguntou a Caio (ver
`DECISIONS.md`). Estrutura padrão de listas do Trello também não estava
documentada — também perguntada e aprovada antes de virar contrato
(`docs/TRELLO_INTEGRATION.md`).

**Bug crítico real encontrado e corrigido:** `INSERT ... RETURNING`
reavalia a política de `SELECT` sobre a linha recém-criada, e essa
reavaliação não enxergava a própria linha quando a política precisa de
uma sub-consulta autorreferencial (`current_user_can_access_project`/
`current_user_can_access_task`). Isso afetava `create_client_project`
(Dia 5, Sessão 3, **já em produção**, nunca antes exercitado com sucesso
de ponta a ponta) além das duas funções novas desta sessão. Corrigido
gerando o `id` explicitamente antes do insert — ver `docs/RLS.md` seção
14 e `DECISIONS.md` para o relato completo, incluindo o custo real de
verificação (um `project_code` real consumido, `project_code_seq` 23→24).

518 testes locais passando (90 novos), suíte obrigatória completa verde.
57/57 asserções de persona contra o Postgres remoto real (28 da Sessão 2

- 9 de projetos da Sessão 3 + 20 de tarefas/recorrência/outbox desta
  sessão), incluindo a prova real de idempotência de
  `generate_task_occurrence`. Nenhum quadro/lista/card real criado no
  Trello — isso é o Dia 6, Sessão 2. Cálculo de dia útil/feriado continua
  bloqueado por Q-OPS-02, não implementado. Ver o relatório final da sessão
  para o detalhe completo, incluindo o resultado da validação manual do
  Dia 5 pendente e o que ainda não foi validado.

## Atualização Dia 5, Sessão 3

Primeira sessão funcional de "Projetos e carteira": criação, listagem,
atribuição e transferência de projeto, sobre o Supabase remoto real.

Antes de qualquer CRUD, corrigido o efeito colateral conhecido da Sessão
2 (verificador de RLS consumindo códigos reais a cada execução) — ver
`docs/RLS.md` seção 13 e `DECISIONS.md`. Confirmado contra o banco real:
`manager_code_seq`/`project_code_seq` inalterados (17→17, 23→23) depois
da correção.

Implementado: `public.create_client_project`/`public.
transfer_project_manager` (`security invoker`, transação atômica,
`supabase/migrations/20260812124559_create_project_workflow_functions.sql`);
módulo de consultas real (`src/server/projects/queries.ts`) e server
actions (`src/server/projects/actions.ts`); `/app/clientes` (lista real
com busca por código/nome), `/app/clientes/novo` (cadastro), `/app/clientes/
[projectCode]` (Cliente 360 real, `notFound()` idêntico para código
inexistente/fora de escopo), `/app/clientes/[projectCode]/atribuir`
(atribuição/transferência com confirmação humana explícita), `/app/
carteira` (carteira real por gestor, RLS decide o escopo sem código
duplicado, seção "projetos sem gestor" para owner/admin).

Dois bugs reais e pré-existentes encontrados só ao testar contra o
Postgres remoto real (não hipotéticos, não em teste estático): schema
`private` sem `USAGE` para `authenticated` (só tinha `EXECUTE` por
função) e o trigger `prevent_code_update()` do Dia 2 avaliando um campo
inexistente ao disparar sobre a tabela errada. Ambos corrigidos por
migration nova, nunca editando uma já aplicada — detalhe em
`docs/RLS.md` seção 13.

428 testes locais passando (367 antes desta sessão + 61 novos em
`tests/projects-validation.test.ts`, `tests/projects-workflow.test.ts`,
`tests/projects-app-layer.test.ts`, mais ajustes em
`tests/app-shell.test.ts`/`tests/information-architecture.test.ts` para
refletir o comportamento real das páginas), suíte obrigatória completa
verde. 37/37 asserções de persona passando contra o Postgres remoto real
(`npm run verify:rls`), incluindo o novo RPC de transferência. Advisors:
só o WARN já conhecido de proteção de senha vazada (bloqueado pelo
plano), nenhum achado novo de performance. Criação real de projeto por
Caio através da interface e transferência real entre dois gestores reais
ficam registradas em separado no relatório final da sessão (dependem de
validação manual do Proprietário / da existência de um segundo gestor
real). Não implementado nesta sessão (fora de escopo, por instrução
explícita): webhook do Cremona, Trello, IA, onboarding, campanhas,
relatórios, capacidade, portal de cliente, transferência de propriedade
(`owner`), deploy, merge em `main`.

## Atualização Dia 5, Sessão 2

Sessão de correção de segurança (não de funcionalidade nova), sobre o
Supabase remoto real conectado na Sessão 1. Cinco lacunas confirmadas e
corrigidas por migration: (1) as nove funções `security definer`
movidas para um novo schema `private`, nunca exposto ao Data API —
achado do advisor aceito-sem-corrigir na Sessão 1, agora fechado de
verdade (confirmado por `404` real em `/rest/v1/rpc/...`, não só leitura
de SQL); (2) alocação de `manager_code`/`project_code` movida de
`DEFAULT` de coluna para um trigger que checa autorização **antes** de
chamar `nextval()` — fecha o consumo de código por insert não
autorizado; (3) `audit_logs` não aceita mais ator nulo em insert comum;
(4) dois triggers novos impedem organização com zero proprietários e
concessão/remoção do papel `owner` por quem não é `owner`; (5) usuário
vinculado sem papel nenhum não vê mais o diretório de colegas, só a
própria linha. Índices de chave estrangeira ausentes adicionados (5
novos, cobrindo os 6 achados do advisor). Proteção de senha vazada
continua bloqueada pelo plano gratuito do projeto — documentado, não
ativado, decisão de Caio. Nenhum recurso herdado de risco encontrado no
inventário do projeto reaproveitado.

Todo o comportamento novo foi validado com 28 asserções de persona
contra o **Postgres remoto real**, com claims de JWT simuladas dentro de
transações sempre revertidas (não é login real do Supabase Auth) — ver
`scripts/rls-persona-check.sql`/`npm run verify:rls`. Duas correções
reais de bug foram feitas depois desse teste pegar um problema de
verdade: um trigger `security definer` que, por engano, desabilitava sua
própria checagem de bypass (`current_user` vira o dono da função dentro
de `security definer`); e uma recursão de RLS real entre `app_users` e
`user_roles`. Detalhe completo em [`docs/RLS.md`](./docs/RLS.md) seção
12 e `DECISIONS.md`.

**Efeito colateral real, registrado sem esconder:** como sequências do
Postgres não são revertidas por `ROLLBACK`, os próprios testes desta
sessão (rodados repetidas vezes durante o desenvolvimento, contra o
banco remoto, sem Docker disponível para um Postgres local) consumiram
permanentemente parte das sequências de código —
`manager_code_seq` de `1` para `17`, `project_code_seq` de `0` para
`23`. Nenhum valor foi atribuído a um gestor/projeto real; o custo é só
o intervalo pulado. Não revertido via `setval()` — decisão de reverter
ou não fica com Caio.

367 testes locais passando (321 antes desta sessão + 46 novos em
`tests/rls-hardening.test.ts`), suíte obrigatória completa
(`format`/`lint`/`typecheck`/`test`/`build`/`format:check`) verde. Não
implementado nesta sessão (fora de escopo, por instrução explícita): IA,
chat da AV, CRUD de projeto/tarefa, Trello, transcrição de reunião,
Google Drive/Forms/Calendar/Meet, Cremona, Meta Ads, portal de cliente,
deploy, merge em `main`. Ver o relatório final da sessão para o detalhe
completo, incluindo o que foi testado localmente vs. contra o serviço
real vs. não validado.

## Atualização Dia 5, Sessão 1

Conectado o primeiro projeto Supabase remoto real (`qcm-creative-factory`)
e validado o primeiro caminho de autenticação ponta a ponta, com login
real de Caio: migrations aplicadas e conferidas no banco real, camada de
grants do Data API corrigida (achado de segurança real de um projeto
reaproveitado), cadastro público e login anônimo desabilitados no serviço
real, acesso anônimo a dados operacionais confirmado como negado por erro
de permissão real (não lista vazia), seed aplicado, conta real de Caio
criada e vinculada a `app_users.auth_user_id`, login/`/app`/`/app/rosa`/
`/app/admin`/logout confirmados por Caio contra o serviço real. Quatro
problemas reais foram encontrados e corrigidos no processo — nenhum
detectável por teste estático (ver seção "Concluído" abaixo e
`DECISIONS.md`). Ver [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md)
para o detalhe completo. Próxima: continuar o Dia 5 (projetos e carteira,
webhook do Cremona) ou abrir uma sessão dedicada a mais fixtures de
isolamento entre organizações/gestores.

## Atualização Dia 4, Sessão 3

Fechado o Dia 4: revisão de acessibilidade, responsividade e consistência
visual do shell interno — navegação mobile real (drawer), skip link, rota
ativa exposta por `aria-current`, foco visível consistente, ações futuras
desabilitadas com explicação sempre visível, `prefers-reduced-motion`
respeitado. Nenhuma capacidade operacional real foi implementada. Próxima:
Dia 5, projetos e carteira (mais webhook do Cremona).

## Atualização Dia 4, Sessão 2

Concluída a arquitetura da informação da área interna: navegação agrupada,
metadados de rota centralizados, páginas operacionais com propósito distinto,
Cliente 360 estrutural, fluxos futuros documentados e estados honestos sem
dados fictícios. Próxima: Dia 4, Sessão 3, revisão visual, responsividade e
acessibilidade.

## Sessão atual

Dia 4, Sessão 1 concluída — shell funcional da aplicação interna: layout
comum, navegação principal, página Hoje, área AV, placeholders das áreas
operacionais, estados visuais e Rosa integrada à autorização existente.
Próxima: Dia 4, Sessão 2, aprofundando a experiência de interface prevista no
cronograma em `docs/MODULES.md`.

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

**Dia 3, Sessão 1 (fundação de autenticação, esta sessão):**

- `@supabase/ssr` e `@supabase/supabase-js` instalados; três clientes
  criados (`src/lib/supabase/browser.ts`, `server.ts`, `proxy.ts`),
  cookies via `getAll`/`setAll`.
- `src/proxy.ts` criado (Next.js 16: Proxy, não Middleware), protegendo
  `/app` e atualizando a sessão em toda requisição via
  `src/lib/supabase/proxy.ts`.
- `src/server/auth/current-user.ts` e `roles.ts` criados: usuário atual
  e papéis resolvidos de `app_users`/`user_roles`/`roles`/
  `manager_profiles`, nunca de `user_metadata`.
- Rotas mínimas criadas: `/login` (e-mail/senha, sem cadastro público,
  mensagem clara se Supabase não estiver configurado), `/auth/callback`
  (troca de código PKCE), `/logout` (encerra sessão), `/app` (perfil
  seguro do usuário, papéis, código de gestor, assistente virtual).
- `supabase/migrations/20260808000001_auth_users_rosa.sql` criada:
  `app_users.assistant_name text`, nullable — `auth_user_id` e status de
  usuário (`is_active`) já existiam desde o Dia 2, sem necessidade de
  nova coluna/índice.
- `supabase/seed.sql` atualizado: Caio recebe `assistant_name = 'Rosa'`.
- `.env.example` atualizado para `NEXT_PUBLIC_SUPABASE_URL`/
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (nomenclatura atual do
  Supabase), mantendo `SUPABASE_SERVICE_ROLE_KEY` documentada e vazia.
- `tests/auth.test.ts` e `tests/roles.test.ts` criados.
- `README.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `DECISIONS.md`,
  `TESTING.md`, `RUNBOOK.md`, `docs/RLS.md`, `docs/TRACEABILITY.md`
  atualizados.
- **Nenhum projeto Supabase remoto foi criado ou conectado** — login não
  exercitado ponta a ponta; roteiro completo em `RUNBOOK.md`.

**Dia 3, Sessão 2 (matriz de permissões e experiência administrativa,
esta sessão):**

- Catálogo de permissões (`src/types/permissions.ts`,
  `src/lib/permissions/catalog.ts`) com 43 permissões em 8 domínios
  (usuários, papéis, projetos, onboarding, conversas, auditoria, Rosa/
  administração, AV-como-ChatGPT-interno) e 11 ações sensíveis.
- Matriz papel → permissão (`src/lib/permissions/matrix.ts`) para os
  cinco papéis do sistema, com união de permissões para múltiplos
  papéis (`permissionsForRoles`).
- Helpers de autorização criados: `hasPermission`/`hasAnyPermission`/
  `hasAllPermissions` (`src/server/auth/permissions.ts`, negação por
  padrão); `canAccessAdminArea`/`canUseRosa`/
  `isProtectedOwnerRoleRemoval`/`canChangeUserRoles`/
  `canReadConversation`/`requiresAuditForConversationAccess`/
  `canEnterViewAsMode`/`startViewAsSession`/`isSensitiveAction`
  (`src/server/auth/authorize.ts`).
- Proteção do proprietário: administrador tem o mesmo conjunto de
  permissões que Rosa/Proprietário, mas nenhuma alteração de papéis,
  por ninguém, remove o papel `owner` de quem o tem.
- Rotas mínimas `/app/admin` e `/app/rosa` criadas — usuário atual,
  papéis, permissões (`/app/admin`) ou lista textual do que Rosa fará
  (`/app/rosa`), com mensagem de acesso negado quando aplicável.
  Nenhum painel completo.
- Decisão registrada: matriz de permissões em código, não em tabelas
  novas do banco (`DECISIONS.md`); nenhuma migration criada nesta
  sessão.
- `tests/permissions.test.ts`, `tests/authorize.test.ts`,
  `tests/admin-experience.test.ts` criados — 201 testes no total,
  todos sem Supabase remoto.
- `docs/PERMISSIONS.md` e `docs/ADMIN_EXPERIENCE.md` criados;
  `PRODUCT.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `DECISIONS.md`,
  `TESTING.md`, `RUNBOOK.md`, `docs/RLS.md`, `docs/THREAT_MODEL.md`,
  `docs/TRACEABILITY.md` atualizados.
- **Nenhum projeto Supabase remoto foi criado ou conectado**; nenhum
  chat com IA implementado; nenhuma funcionalidade real de
  transferência de projeto ou alteração de papéis com efeito no banco
  — só o contrato de permissão que essas funcionalidades vão usar.

**Dia 3, Sessão 3 (testes integrados de papéis e negações, esta
sessão):**

- `tests/fixtures/personas.ts` criado: oito personas fictícias (Caio
  proprietário/gestor `001`/Rosa, administrador, vendedor, gestor,
  operacional, usuário misto, usuário sem papel, não autenticado),
  e-mails em `*@qcm.test`, sem dado real sensível.
- `tests/access-scenarios.test.ts` criado: cenários integrados por
  persona (os oito blocos exigidos pela sessão), caso de papel
  desconhecido/corrompido, escopo de conversa da AV por papel, rotas
  sem dependência de segredo, e reforço estático de que RLS e matriz de
  permissões continuam documentadas como camadas distintas.
- `src/server/auth/access.ts` criado: `resolveAccessState` — função
  pura para os estados `allowed`/`denied`/`requires-login`/
  `requires-confirmation`, com precedência fixa (sem sessão sempre
  vence sem permissão; permissão sensível sempre pede confirmação).
- Dois bugs de robustez corrigidos: `permissionsForRoles`
  (`src/lib/permissions/matrix.ts`) lançava exceção para um papel fora
  dos cinco conhecidos em vez de negar por padrão;
  `getCurrentUser()` (`src/server/auth/current-user.ts`) validava
  papéis só por truthiness, não contra a lista real de `ROLE_CODES`.
- `docs/ACCESS_TEST_PLAN.md` criado: índice legível ligando cada
  persona/regra ao teste automatizado que a prova, e a lista do que só
  um Supabase real vai conseguir provar.
- `docs/RLS.md`, `docs/PERMISSIONS.md`, `docs/ADMIN_EXPERIENCE.md`,
  `docs/THREAT_MODEL.md`, `docs/TRACEABILITY.md` ajustados com
  referências cruzadas aos novos testes; duplicação corrigida em
  `TASKS.md` ("Dívidas técnicas").
- `README.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `DECISIONS.md`,
  `TESTING.md`, `RUNBOOK.md`, `PROMPT_LOG.md` atualizados.
  `docs/OPEN_QUESTIONS.md` não precisou de alteração — nenhuma questão
  de produto foi decidida nesta sessão de teste/revisão.
- **Nenhum projeto Supabase remoto foi criado ou conectado**; nenhuma
  biblioteca pesada (Playwright etc.) instalada — todos os testes
  continuam unitários/estáticos.

**Dia 4, Sessão 1 (shell funcional da aplicação, esta sessão):**

- `src/app/app/layout.tsx` criado para aplicar shell comum em toda área
  interna, com usuário atual e proteção server-side.
- Navegação principal criada para Hoje, AV, Clientes, Produção, Aprovações,
  Relatórios, Reuniões, Carteira, Configurações e Rosa.
- Componentes reutilizáveis criados em `src/components/app`: shell, sidebar,
  topbar, cabeçalho de página, badges de status, estados vazio/carregando/
  erro/acesso negado, métricas, tarefas, seletor de projeto, painel da AV e
  placeholder comum.
- Rotas criadas: `/app/av`, `/app/clientes`, `/app/producao`,
  `/app/aprovacoes`, `/app/relatorios`, `/app/reunioes`, `/app/carteira`,
  `/app/configuracoes`; `/app`, `/app/admin` e `/app/rosa` foram integradas ao
  shell.
- A AV aparece como comando central, com ações futuras e campo de mensagem
  desabilitado. Rosa aparece como visão proprietária, com acesso global,
  permissões administrativas, riscos/carga/custos futuros e modo "ver como
  usuário" futuro, mantendo `canUseRosa()`.
- `tests/app-shell.test.ts` criado para validar shell, navegação, rotas,
  estados, Rosa, ausência de portal de cliente, ausência de service role e
  documentação da regra da AV como ChatGPT interno.
- Nenhuma IA real, integração externa, portal de cliente, Supabase remoto,
  segredo real ou deploy foi criado.

**Dia 4, Sessão 3 (acessibilidade, responsividade e consistência visual,
esta sessão):**

- `src/components/app/NavLink.tsx` criado: Client Component que marca
  `aria-current="page"` na rota ativa via `usePathname()`, usado tanto na
  navegação desktop quanto na mobile.
- `src/components/app/MobileNav.tsx` criado: drawer de navegação mobile
  com botão real, `aria-expanded`/`aria-controls`, `role="dialog"`,
  fechamento por `Escape`, retorno de foco ao botão de origem e
  travamento de foco dentro do painel — sem biblioteca externa.
- `src/components/app/Sidebar.tsx` atualizado: a navegação completa só
  aparece a partir do breakpoint `lg`; abaixo disso, `MobileNav` assume,
  recebendo os grupos já filtrados por permissão como prop.
- `src/components/app/AppShell.tsx` atualizado: link "Pular para o
  conteúdo" e `<main id="main-content" tabIndex={-1}>` como alvo estável.
- Ações futuras desabilitadas (`AssistantPanel`, `OperationalRoutePage`,
  `/app`, `/app/rosa`) passaram a ter explicação sempre visível associada
  por `aria-describedby`, em vez de depender apenas de `title`.
- `src/app/globals.css` atualizado: indicador de foco consistente
  (`:focus-visible`) e regra defensiva de `prefers-reduced-motion`.
- `tests/accessibility.test.ts`, `tests/responsive-shell.test.ts` e
  `tests/navigation-semantics.test.ts` criados — 300 testes no total.
- `docs/ACCESSIBILITY.md` e `docs/VISUAL_VERIFICATION.md` criados.
- Verificação em navegador real (Chrome local via Chrome DevTools
  Protocol, sem instalar dependência nova) nas rotas públicas `/` e
  `/login`, nos três viewports pedidos — ver `docs/VISUAL_VERIFICATION.md`
  para o que foi e o que não foi testado em navegador (rotas `/app/*`
  continuam sem sessão Supabase real).
- **Nenhum projeto Supabase remoto foi criado ou conectado**; nenhuma
  biblioteca de teste de navegador foi instalada; nenhum bypass de
  autenticação foi criado; nenhuma capacidade operacional real foi
  implementada.

**Dia 5, Sessão 1 (conexão com Supabase remoto real, esta sessão):**

- Projeto Supabase remoto confirmado com Caio e vinculado
  (`qcm-creative-factory`, ref `khtulmecbcjtrawntaqg`) — reaproveitado de
  um produto antigo, mas com schema `public` limpo (só as 12 tabelas da
  AV) e `auth.users` vazio, verificado antes de usar.
  `npx supabase migration list` já mostrava `local`/`remote` idênticos em
  todas as seis migrations no início da sessão.
- `supabase/migrations/20260809162334_data_api_grants.sql`,
  `20260809163203_fix_legacy_default_grants.sql` e
  `20260809163716_fix_function_security_advisories.sql` revisadas e
  confirmadas: corrigem a mudança do Supabase (30/05/2026) que parou de
  expor tabelas novas ao Data API automaticamente, revogam um privilégio
  legado amplo (`anon`/`qcm_app`) herdado do produto antigo do projeto, e
  fecham a execução direta de funções auxiliares de RLS por `anon`.
  Nenhuma usa `GRANT ALL`; nenhuma libera algo para `anon`.
- `.env.local` criado localmente (nunca versionado) com a URL e a chave
  publicável reais do projeto.
- `supabase/config.toml` corrigido: cadastro público desabilitado
  (`enable_signup = false` em `[auth]`/`[auth.email]`), URLs de
  redirecionamento limitadas ao app local desta sessão. Aplicado com
  `supabase config push` — a primeira tentativa alterou configurações de
  Auth pré-existentes sem intenção (ver `DECISIONS.md`), corrigido antes
  de confirmar o estado final.
- `npx supabase db advisors --linked` rodado: nenhum achado `ERROR`; um
  `WARN` aceito e documentado (funções auxiliares de RLS chamáveis via RPC
  por `authenticated`, necessário para o próprio funcionamento da RLS).
- Verificação real contra o serviço (não teste estático): cliente com
  apenas a chave publicável recebe erro de permissão real (`42501`) ao
  tentar ler `projects`/`app_users`, não uma lista vazia; cadastro público
  e login anônimo rejeitados pela API real (`signup_disabled`/
  `anonymous_provider_disabled`); nenhum usuário criado por essas
  tentativas.
- `scripts/verify-remote-supabase.mjs` criado (`npm run verify:remote`) —
  reproduz as verificações acima a qualquer momento, fora da suíte
  `npm run test` de propósito.
- `docs/SUPABASE_REMOTE.md` criado — como o ambiente remoto é configurado,
  operado e recuperado de divergência, sem nenhum segredo.
- `tests/supabase-remote.test.ts` criado — 17 testes estáticos novos.
- Login real de Caio validado ponta a ponta: `/app` (nome "Caio Lyra"),
  `/app/rosa` (assistente "Rosa"), `/app/admin`, logout e novo login em
  seguida — todos confirmados funcionando contra o serviço real.
  Quatro problemas reais foram encontrados e corrigidos no processo (só
  apareceram testando contra o serviço/navegador real, nenhum em teste
  estático): provedor de e-mail do Auth desligado no projeto reaproveitado
  (ativado por Caio no Dashboard); `roles(code)`/`manager_profiles(manager_code)`
  tratados como array quando o PostgREST real devolve objeto único
  (`src/server/auth/current-user.ts`, com tipos reais do banco gerados em
  `src/types/database.ts`); botão "Sair" inalcançável no desktop por falta
  de rolagem na barra lateral fixa (`Sidebar.tsx`); e a correção do
  `config push` já registrada acima. Ver `DECISIONS.md` para o relato
  completo de cada um e `tests/auth.test.ts`/`tests/responsive-shell.test.ts`
  para os testes de regressão.

## Em andamento

- Nenhum item em andamento. Verificações obrigatórias do Dia 5, Sessão 2
  (`format`, `lint`, `typecheck`, `test`, `build`, `format:check`)
  passaram — ver `PROMPT_LOG.md`.

## Próximas sessões (Dia 5 em diante)

| Dia | Tema                                    | Depende de          |
| --: | --------------------------------------- | ------------------- |
|   5 | Projetos e carteira (+ webhook Cremona) | Dia 2, Dia 3, Dia 4 |

O Dia 5, Sessão 2 foi uma sessão de correção de segurança interposta
sobre o Supabase remoto conectado na Sessão 1 — não faz parte da
numeração dos 21 dias, não implementou CRUD de projeto/carteira, e não
adianta nem atrasa o Dia 5 acima, que continua sendo a próxima etapa de
funcionalidade. Cronograma completo dos 21 dias em
[`docs/MODULES.md`](./docs/MODULES.md).

## Bloqueios

- Nenhum bloqueio técnico ou de produto conhecido. Login real e a
  primeira validação real de RLS/permissões, que dependiam de um projeto
  Supabase remoto, foram destravados no Dia 5, Sessão 1
  (`docs/SUPABASE_REMOTE.md`) — permanece pendente apenas a validação de
  isolamento cruzado entre organizações/gestores com **contas reais**
  (ver "Dívidas técnicas" — o Dia 5, Sessão 2 validou isso com fixtures e
  JWT simulada, não login real). Questões abertas remanescentes (ver
  `docs/OPEN_QUESTIONS.md`) são classificadas como "bloqueia um dia
  futuro", "não bloqueadora", "decisão configurável pela Rosa" ou
  "validação de piloto" — nenhuma bloqueia a sessão atual.
- **Novo, Dia 5, Sessão 2:** proteção de senha vazada (`auth_leaked_password_protection`)
  continua desabilitada — exclusiva do plano Pro do Supabase, este
  projeto está no plano gratuito. Decisão de mudar de plano/custo fica
  com Caio, não implementada silenciosamente.

## Dívidas técnicas

- **Atualizado no Dia 5, Sessão 2:** cinco lacunas de segurança
  confirmadas e corrigidas no banco remoto real (funções privilegiadas
  expostas via RPC, consumo de código por insert não autorizado, ator
  nulo em auditoria, ausência de invariante de proprietário, diretório de
  usuários visível sem papel) — ver `docs/RLS.md` seção 12 e
  `DECISIONS.md`. Isolamento entre organizações/gestores/papéis agora
  também validado contra o **Postgres remoto real** com claims de JWT
  simuladas (28 asserções, `scripts/rls-persona-check.sql`) — mais forte
  que o teste estático por persona já existente
  (`tests/access-scenarios.test.ts`), mas **ainda não é login real do
  Supabase Auth**: continua pendente um segundo/terceiro usuário real
  para validar isolamento cruzado pelo navegador de fato.
- **Atualizado no Dia 5, Sessão 1:** um projeto Supabase remoto real
  existe e está conectado (`docs/SUPABASE_REMOTE.md`); a conta real de
  Caio foi criada e vinculada; login, `/app`, `/app/rosa`, `/app/admin` e
  logout foram validados contra o serviço real (não mais apenas
  leitura/teste estático) — ver `RUNBOOK.md`, checklist manual, itens 1-2
  e 5-6. O que continua pendente: isolamento entre organizações e entre
  gestores (T-01/T-02) segue validado apenas pelos testes estáticos por
  persona (`tests/access-scenarios.test.ts`) — só a conta única de Caio
  foi criada de verdade; um segundo/terceiro usuário real, com papéis
  diferentes, é necessário para provar isolamento cruzado de fato
  (`RUNBOOK.md`, checklist manual, itens 3–4).
- A matriz de permissões (Dia 3, Sessão 2) ainda não tem nenhuma
  funcionalidade real que a consuma (transferência de projeto,
  alteração de papéis, leitura de conversa corporativa) — só o
  contrato de permissão/proteção/auditoria que essas funcionalidades
  vão usar quando forem implementadas nos dias correspondentes.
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

## Atualização Dia 6, Sessão 3 — Trello reconciliation

- A reconciliação manual Trello foi implementada no código, mas a
  verificação remota final depende do CLI Supabase autenticado para
  aplicar/listar migrations, rodar `verify:remote`, `verify:rls` e
  advisors. Sem essa autenticação, a parte local pode passar, mas a
  sessão não deve ser marcada como operacionalmente concluída.
- Pendente decisão explícita de Caio sobre a política permanente para
  tarefas com `due_date` sem `due_time` (`Q-TRL-01`).
- Pendente autorização para o teste controlado de drift no card real de
  validação. Sem essa autorização, não arquivar, apagar, renomear lista,
  fechar quadro, criar quadro novo ou processar fila real ampla.
