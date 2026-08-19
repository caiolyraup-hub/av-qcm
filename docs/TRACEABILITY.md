# TRACEABILITY.md — Rastreabilidade de requisitos

> Cobre requisitos que mudam comportamento, segurança, prazo, custo ou
> aprovação — não é uma transcrição frase-a-frase de `DOMAIN.md`. Cada
> requisito aponta para regra, fluxo, módulo, risco (quando houver) e
> situação atual.

---

### REQ-ADM-01 — Rosa com acesso administrativo auditado

- **Regra de negócio:** `DOMAIN.md` seção 5.10 (transversal) e seção 3
  (Proprietário).
- **Fluxo relacionado:** `FLOWS.md` fluxo 17 (transferência de projeto).
- **Módulo responsável:** `MODULES.md` módulo 3 (Administração da Rosa).
- **Risco relacionado:** `RISKS.md` R-02, R-03.
- **Dia previsto:** Dia 2 (fundamentos) e Dia 3 (acesso proprietário);
  validação final Dia 19.
- **Critério futuro de aceite:** toda visualização de conversa por Rosa
  gera evento de auditoria consultável.
- **Situação atual:** Fundamentos de banco prontos — `audit_logs`
  append-only desde o Dia 2 Sessão 1; RLS do Dia 2 Sessão 3 restringe
  quem pode gravar em nome de quem (`actor_user_id` não pode ser
  forjado) e quem pode ler (`docs/RLS.md` seção 4). O Dia 3, Sessão 1
  implementou o login e o helper `getCurrentUser()`; o Dia 3, Sessão 2
  formalizou a matriz de permissões e a experiência administrativa
  documentada (`docs/PERMISSIONS.md`, `docs/ADMIN_EXPERIENCE.md`),
  incluindo a exigência de que toda ação sensível de Rosa (transferir
  projeto, alterar papéis, acessar conversa de outro usuário, entre
  outras — seção 6) exija confirmação humana e gere auditoria quando a
  funcionalidade real existir. A obrigatoriedade de fato (a
  funcionalidade gravando o evento na mesma transação do efeito) ainda
  não está implementada — ver `docs/THREAT_MODEL.md` T-04. O Dia 3,
  Sessão 3 provou, com teste automatizado, que a proteção do papel
  `owner` e a exigência de confirmação para ações sensíveis se mantêm
  mesmo quando quem tenta a ação é o próprio Proprietário
  (`tests/access-scenarios.test.ts`). O Dia 5, Sessão 1 conectou um
  projeto Supabase real e vinculou a conta de Caio
  (`docs/SUPABASE_REMOTE.md`) — a obrigatoriedade de auditoria em ação
  sensível real (T-04) continua não implementada, porque nenhuma
  funcionalidade que executa uma ação sensível de verdade existe ainda.

### REQ-ADM-02 — Transferência de projeto restrita e auditada

- **Regra de negócio:** `DOMAIN.md` seção 5.1 (código de projeto
  imutável na transferência).
- **Fluxo relacionado:** `FLOWS.md` fluxo 17.
- **Módulo responsável:** `MODULES.md` módulo 5 (Carteira, atribuição e
  transferência) e módulo 3.
- **Risco relacionado:** `RISKS.md` R-01.
- **Dia previsto:** Dia 5.
- **Critério futuro de aceite:** apenas Proprietário/Rosa consegue
  transferir projeto; código do projeto permanece inalterado.
- **Situação atual:** Tabela de histórico apensável (`project_assignments`)
  criada no schema físico do Dia 2, Sessão 1; imutabilidade do
  `project_code` garantida por trigger. Na Sessão 2, o histórico ganhou
  reforço adicional: índice único parcial garante um único gestor atual
  por projeto, e triggers tornam a tabela append-only (só o fechamento
  de uma atribuição pode alterar uma linha; nada pode apagá-la). Na
  Sessão 3, RLS restringiu `INSERT`/`UPDATE` de `project_assignments` a
  Proprietário/Rosa/Administrador (`docs/RLS.md` seção 5); nenhuma
  política de `DELETE` existe. Lógica de transferência em si (a
  funcionalidade que orquestra as duas operações) ainda não
  implementada — fica para o Dia 5. **Dia 5, Sessão 3:** implementada.
  `public.transfer_project_manager` (`security invoker`,
  `supabase/migrations/20260812124559_create_project_workflow_functions.sql`)
  orquestra atribuição inicial e transferência numa única transação:
  bloqueia projeto e atribuição atual (`select ... for update`), fecha a
  atribuição anterior por `UPDATE` (nunca `DELETE`), insere a nova, atualiza
  `projects.current_manager_id` e grava `audit_logs` — tudo ou nada.
  Restrito a Proprietário/Administrador, validado contra o Postgres remoto
  real (37/37 asserções, `npm run verify:rls`) incluindo rejeição de
  gestor inativo, não-gestor, mesmo-gestor e transferência entre
  organizações. Confirmação humana explícita exigida na interface
  (`/app/clientes/[projectCode]/atribuir`) antes de qualquer chamada ao
  RPC. Validação por um segundo gestor real via navegador não foi
  possível nesta sessão (só existe um gestor real, Caio/001) — ver
  relatório final da sessão.

### REQ-USR-01 — Código de gestor único, imutável, 3 algarismos

- **Regra de negócio:** `DOMAIN.md` seção 5.1.
- **Fluxo relacionado:** não aplicável a um fluxo específico — regra de
  cadastro.
- **Módulo responsável:** `MODULES.md` módulo 1 (Identidade e acesso).
- **Risco relacionado:** nenhum risco dedicado; ver invariantes
  `DOMAIN.md` seção 8.
- **Dia previsto:** Dia 2.
- **Critério futuro de aceite:** tentativa de duplicar ou alterar código
  de gestor existente é rejeitada.
- **Situação atual:** Implementado no schema físico do Dia 2, Sessão 1
  (`manager_profiles.manager_code`, geração por sequence, `CHECK` de
  formato, `UNIQUE`, trigger de imutabilidade); coberto por
  `tests/schema.test.ts`. Falta RLS e a aplicação ainda não consome essa
  tabela.

### REQ-USR-02 — Assistente virtual nomeável por cada funcionário

- **Regra de negócio:** `DOMAIN.md` glossário ("Assistente virtual").
- **Fluxo relacionado:** não aplicável.
- **Módulo responsável:** `MODULES.md` módulo 2 (Usuários e assistentes
  virtuais).
- **Risco relacionado:** nenhum.
- **Dia previsto:** Dia 3.
- **Critério futuro de aceite:** funcionário consegue definir/alterar o
  nome de sua assistente.
- **Situação atual:** Armazenamento pronto desde o Dia 3, Sessão 1
  (`app_users.assistant_name`, exibido em `/app`); Caio já tem
  `assistant_name = 'Rosa'` via `supabase/seed.sql`. Falta a interface
  para um funcionário comum definir/alterar o próprio nome — isso
  continua não implementado.

### REQ-PRJ-01 — Código de projeto único, imutável, 5 algarismos

- **Regra de negócio:** `DOMAIN.md` seção 5.1.
- **Fluxo relacionado:** `FLOWS.md` fluxo 1 (contrato assinado até
  preparação do onboarding).
- **Módulo responsável:** `MODULES.md` módulo 4 (Clientes e projetos).
- **Risco relacionado:** invariantes `DOMAIN.md` seção 8.
- **Dia previsto:** Dia 2.
- **Critério futuro de aceite:** código permanece idêntico após qualquer
  transferência (REQ-ADM-02).
- **Situação atual:** Implementado no schema físico do Dia 2, Sessão 1
  (`projects.project_code`, geração por sequence, `CHECK` de formato,
  `UNIQUE`, trigger de imutabilidade); coberto por `tests/schema.test.ts`.
  Falta RLS e a aplicação ainda não consome essa tabela.

### REQ-PRJ-02 — Identificação visual padrão do projeto

- **Regra de negócio:** `DOMAIN.md` seção 5.1.
- **Fluxo relacionado:** não aplicável — regra de apresentação.
- **Módulo responsável:** `MODULES.md` módulo 4.
- **Risco relacionado:** nenhum.
- **Dia previsto:** Dia 5.
- **Critério futuro de aceite:** toda tela/relatório que exibe um projeto
  usa o padrão `Empresa — Decisor — Código`.
- **Situação atual:** Não implementado.

### REQ-UI-02 — Arquitetura da informação interna

- **Regra de negócio:** `PRODUCT.md` princípio 6 — AV como interface
  conversacional central.
- **Fluxo relacionado:** `docs/USER_FLOWS.md` e `docs/FLOWS.md` seção 21.
- **Módulo responsável:** Dia 4 — Interface funcional.
- **Risco relacionado:** `RISKS.md` R-31 (clareza de escopo/ritmo) e R-03
  (clareza da visão proprietária da Rosa).
- **Dia previsto:** Dia 4, Sessão 2.
- **Critério de aceite:** rotas internas com propósito claro, navegação
  agrupada, AV central, Rosa restrita, Cliente 360 estrutural, estados honestos
  e nenhuma promessa falsa de IA, integração ou dado real.
- **Situação atual:** Implementado em `src/config/navigation.ts`,
  `src/config/information-architecture.ts`, `OperationalRoutePage`,
  `/app/clientes/[projectCode]` e páginas internas. Coberto por
  `tests/information-architecture.test.ts`, `tests/user-flows.test.ts` e
  `tests/app-shell.test.ts`.

### REQ-UI-01 — Shell interno e navegação operacional

- **Regra de negócio:** `PRODUCT.md` princípio 6 — AV como interface
  conversacional central.
- **Fluxo relacionado:** suporte transversal para todos os fluxos internos.
- **Módulo responsável:** `MODULES.md` módulo 2 (Usuários e assistentes
  virtuais), módulo 3 (Administração da Rosa) e módulos operacionais do Dia 4
  em diante.
- **Risco relacionado:** `RISKS.md` R-31 (ritmo/organização do MVP) e R-03
  (poder administrativo da Rosa sem clareza/auditoria).
- **Dia previsto:** Dia 4.
- **Critério de aceite:** usuário interno entende quem está logado, qual é sua
  AV, qual é seu papel, onde conversar com a AV e onde acessar Hoje, Clientes,
  Produção, Aprovações, Relatórios, Reuniões, Carteira, Configurações e Rosa.
- **Situação atual:** Implementado na Dia 4, Sessão 1. `src/app/app/layout.tsx`
  aplica `AppShell` em toda a área interna; `src/config/navigation.ts` define
  as áreas obrigatórias; `src/components/app/*` concentra os componentes
  reutilizáveis; `/app/av` posiciona a AV como comando central sem IA real; e
  `/app/rosa` mantém autorização por `canUseRosa()`. Coberto por
  `tests/app-shell.test.ts`. O Dia 4, Sessão 3 endureceu a navegação para uso
  por teclado e telas estreitas (menu mobile real, rota ativa exposta por
  `aria-current`, skip link) sem alterar a estrutura de rotas ou a
  autorização — ver `docs/ACCESSIBILITY.md` e
  `tests/accessibility.test.ts`/`tests/navigation-semantics.test.ts`.

### REQ-ONB-01 — Onboarding não conclui sem declaração de lançamento

- **Regra de negócio:** `DOMAIN.md` seção 5.2 e invariantes seção 8.
- **Fluxo relacionado:** `FLOWS.md` fluxos 5, 6 e 7.
- **Módulo responsável:** `MODULES.md` módulo 6 (Onboarding) e módulo 15
  (Campanhas e protocolo QCM).
- **Risco relacionado:** `RISKS.md` R-23.
- **Dia previsto:** Dia 13.
- **Critério futuro de aceite:** tentativa de concluir onboarding sem
  declaração é bloqueada (teste automatizado).
- **Situação atual:** Não implementado.

### REQ-ONB-02 — Gatilho de produção inicial por condição dupla

- **Regra de negócio:** `DOMAIN.md` seção 5.2.
- **Fluxo relacionado:** `FLOWS.md` fluxo 3.
- **Módulo responsável:** `MODULES.md` módulo 6 e módulo 14 (Conteúdo e
  criativos).
- **Risco relacionado:** `RISKS.md` R-22.
- **Dia previsto:** Dia 12.
- **Critério futuro de aceite:** geração só dispara com os dois
  requisitos satisfeitos, conforme `OPEN_QUESTIONS.md` Q-ONB-01/Q-ONB-02.
- **Situação atual:** Não implementado.

### REQ-OPS-01 — Mensagem diária: geração automática, envio manual

- **Regra de negócio:** `DOMAIN.md` seção 5.4.
- **Fluxo relacionado:** `FLOWS.md` fluxo 8.
- **Módulo responsável:** `MODULES.md` módulo 18 (Notificações).
- **Risco relacionado:** nenhum risco dedicado; ver `OPEN_QUESTIONS.md`
  Q-OPS-03 (registro do envio).
- **Dia previsto:** Dia 14.
- **Critério futuro de aceite:** nenhuma mensagem é enviada
  automaticamente ao cliente sem ação manual do gestor.
- **Situação atual:** Não implementado.

### REQ-OPS-02 — Cálculo determinístico de métricas, IA apenas interpreta

- **Regra de negócio:** `DOMAIN.md` seção 5.5.
- **Fluxo relacionado:** `FLOWS.md` fluxo 11.
- **Módulo responsável:** `MODULES.md` módulo 16 (Importação de métricas)
  e módulo 17 (Relatórios e estratégia).
- **Risco relacionado:** `RISKS.md` R-08, R-09, R-10.
- **Dia previsto:** Dia 16.
- **Critério futuro de aceite:** todo número em relatório é rastreável
  até a métrica normalizada de origem (sem recomputação pela IA).
- **Situação atual:** Não implementado.

### REQ-MTG-01 — Contato semanal oficial exige Google Meet

- **Regra de negócio:** `DOMAIN.md` seção 5.6.
- **Fluxo relacionado:** `FLOWS.md` fluxo 12.
- **Módulo responsável:** `MODULES.md` módulo 11 (Reuniões e
  transcrições).
- **Risco relacionado:** nenhum risco dedicado; ver `OPEN_QUESTIONS.md`
  Q-MTG-01.
- **Dia previsto:** Dia 10, validado plenamente no Dia 14.
- **Critério futuro de aceite:** mensagens/áudios/reuniões não realizadas
  nunca contam como contato oficial em nenhum relatório.
- **Situação atual:** Não implementado.

### REQ-MET-01 — Planilha semanal obrigatória com pendência automática

- **Regra de negócio:** `DOMAIN.md` seção 5.5.
- **Fluxo relacionado:** `FLOWS.md` fluxo 10.
- **Módulo responsável:** `MODULES.md` módulo 16.
- **Risco relacionado:** `RISKS.md` R-15, R-16.
- **Dia previsto:** Dia 15.
- **Critério futuro de aceite:** ausência da planilha até o horário
  limite (`OPEN_QUESTIONS.md` Q-OPS-01) gera pendência automaticamente.
- **Situação atual:** Não implementado.

### REQ-RPT-01 — Relatório mensal até o dia 7, sempre revisado

- **Regra de negócio:** `DOMAIN.md` seção 5.7.
- **Fluxo relacionado:** `FLOWS.md` fluxo 15.
- **Módulo responsável:** `MODULES.md` módulo 17.
- **Risco relacionado:** `RISKS.md` R-08, R-10.
- **Dia previsto:** Dia 16.
- **Critério futuro de aceite:** nenhum relatório mensal é enviado sem
  evento de aprovação do gestor.
- **Situação atual:** Não implementado.

### REQ-RPT-02 — Avaliação parcial obrigatória nos primeiros 90 dias

- **Regra de negócio:** `DOMAIN.md` seção 5.7.
- **Fluxo relacionado:** `FLOWS.md` fluxo 13.
- **Módulo responsável:** `MODULES.md` módulo 17.
- **Risco relacionado:** nenhum risco dedicado.
- **Dia previsto:** Dia 16 (regra implementada); validação real da
  obrigatoriedade nos primeiros 90 dias só é observável em operação —
  Dia 21 (piloto) em diante.
- **Critério futuro de aceite:** ciclo de produção do mês seguinte é
  bloqueado sem avaliação parcial revisada, apenas nos primeiros 90 dias
  do projeto.
- **Situação atual:** Não implementado.

### REQ-AI-01 — Nenhuma ação sensível sem aprovação humana

- **Regra de negócio:** `DOMAIN.md` seção 5.10 (transversal).
- **Fluxo relacionado:** `FLOWS.md` fluxos 4, 5, 6, 14, 16.
- **Módulo responsável:** `MODULES.md` módulo 13 (Orquestração de IA).
- **Risco relacionado:** `RISKS.md` R-07, R-30.
- **Dia previsto:** Dia 8, contínuo a partir daí.
- **Critério futuro de aceite:** nenhuma publicação/envio/exclusão
  ocorre sem evento de aprovação humana prévio (teste por módulo).
- **Situação atual:** Não implementado.

### REQ-AI-02 — Rastreamento de custo de IA com alertas por limiar

- **Regra de negócio:** `DOMAIN.md` glossário ("Custo de IA").
- **Fluxo relacionado:** não aplicável a um fluxo operacional específico.
- **Módulo responsável:** `MODULES.md` módulo 19 (Capacidade e custos).
- **Risco relacionado:** `RISKS.md` R-25.
- **Dia previsto:** Dia 19.
- **Critério futuro de aceite:** alerta disparado nos limiares de 50/80/
  100% de um teto configurável, conforme `OPEN_QUESTIONS.md` Q-AI-02/
  Q-AI-03.
- **Situação atual:** Não implementado.

### REQ-CNT-01 — Aprovação dupla de conteúdo (interna e externa)

- **Regra de negócio:** `DOMAIN.md` seção 5.10.
- **Fluxo relacionado:** `FLOWS.md` fluxo 4.
- **Módulo responsável:** `MODULES.md` módulo 14 (Conteúdo e criativos).
- **Risco relacionado:** `RISKS.md` R-30.
- **Dia previsto:** Dia 18.
- **Critério futuro de aceite:** conteúdo só avança para uso em campanha
  após aprovação interna (gestor) e externa (cliente/decisor), conforme
  `OPEN_QUESTIONS.md` Q-CNT-01.
- **Situação atual:** Não implementado.

### REQ-MEM-01 — Nenhuma exclusão material de memória sem aprovação

- **Regra de negócio:** `DOMAIN.md` seção 5.9.
- **Fluxo relacionado:** `FLOWS.md` fluxos 18 e 19.
- **Módulo responsável:** `MODULES.md` módulo 12 (Memória e conhecimento
  do projeto).
- **Risco relacionado:** `RISKS.md` R-26.
- **Dia previsto:** Dia 19.
- **Critério futuro de aceite:** exclusão bloqueada sem evento de
  aprovação administrativa (`OPEN_QUESTIONS.md` Q-MEM-03).
- **Situação atual:** Não implementado. Política de retenção que serve
  de base para esta regra documentada em `docs/RETENTION.md` (Dia 2,
  Sessão 2), incluindo o registro explícito de que a trava de 14 dias
  (Q-MEM-01/02) segue sem decisão do Proprietário.

### REQ-MEM-02 — Consolidações preservam dados críticos

- **Regra de negócio:** `DOMAIN.md` seção 5.9.
- **Fluxo relacionado:** `FLOWS.md` fluxos 18 e 19.
- **Módulo responsável:** `MODULES.md` módulo 12.
- **Risco relacionado:** `RISKS.md` R-27.
- **Dia previsto:** Dia 19.
- **Critério futuro de aceite:** métricas normalizadas, onboarding,
  decisões, aprovações e auditoria presentes após qualquer consolidação.
- **Situação atual:** Não implementado.

### REQ-SEC-01 — Isolamento de acesso por carteira de gestor

- **Regra de negócio:** `DOMAIN.md` invariantes, seção 8.
- **Fluxo relacionado:** não aplicável a um fluxo operacional específico
  — controle transversal.
- **Módulo responsável:** `MODULES.md` módulo 20 (Auditoria, segurança e
  privacidade).
- **Risco relacionado:** `RISKS.md` R-01.
- **Dia previsto:** Dia 2.
- **Critério futuro de aceite:** teste automatizado de acesso negado
  entre carteiras distintas (ver `RISKS.md` R-01).
- **Situação atual:** Implementado no nível de schema — RLS habilitada
  em todas as tabelas centrais desde o Dia 2, Sessão 3
  (`supabase/migrations/20260807000002_rls_isolation.sql`), com a
  função `current_user_can_access_project()` restringindo `projects` ao
  proprietário/administrador ou ao gestor com atribuição atual em
  `project_assignments`. Detalhado em `docs/RLS.md`. O código que
  alimenta `auth.uid()` (Supabase Auth SSR) existe desde o Dia 3,
  Sessão 1, mas ainda falta validar contra um Postgres/Supabase real
  (nenhum projeto remoto conectado ainda) e resolver a divergência
  residual de `organization_id` entre entidades relacionadas
  (`docs/THREAT_MODEL.md` T-15).

### REQ-SEC-02 — Evento de auditoria para toda ação sensível

- **Regra de negócio:** `DOMAIN.md` glossário ("Evento de auditoria").
- **Fluxo relacionado:** todos os fluxos que envolvem aprovação ou
  transição de estado crítica.
- **Módulo responsável:** `MODULES.md` módulo 20.
- **Risco relacionado:** `RISKS.md` R-03, R-32.
- **Dia previsto:** Dia 2, expandindo nos dias seguintes conforme cada
  módulo é implementado; validação final Dia 20.
- **Critério futuro de aceite:** toda ação sensível listada em
  `DOMAIN.md` seção 5.10 gera evento de auditoria imutável.
- **Situação atual:** Tabela `audit_logs` criada no Dia 2, Sessão 1, com
  os onze campos exigidos por `DOMAIN.md` 5.12 e append-only por trigger
  (`UPDATE`/`DELETE` rejeitados incondicionalmente). Revisada na Sessão
  2 sem achado de falha; modelo de ameaças completo em
  `docs/THREAT_MODEL.md` (T-04 a T-06). Nenhum módulo da aplicação
  grava eventos ainda — isso é responsabilidade de cada módulo quando
  for implementado.

### REQ-CAP-01 — Cálculo de capacidade segura por gestor

- **Regra de negócio:** `DOMAIN.md` seção 4 (contexto do produto,
  capacidade operacional).
- **Fluxo relacionado:** não aplicável a um fluxo operacional específico.
- **Módulo responsável:** `MODULES.md` módulo 19.
- **Risco relacionado:** `RISKS.md` R-29.
- **Dia previsto:** Dia 19.
- **Critério futuro de aceite:** sinalização automática quando a
  carteira de um gestor ultrapassa o teto seguro (15–18 sem editor, 20–25
  com editor).
- **Situação atual:** Não implementado.

### REQ-SEC-03 — Matriz de permissões por papel, negação por padrão

- **Regra de negócio:** `DOMAIN.md` seção 3.1 (papéis acumuláveis) e
  seção 5.10 (nenhuma ação sensível sem aprovação humana).
- **Fluxo relacionado:** não aplicável a um fluxo específico — controle
  transversal de autorização de aplicação.
- **Módulo responsável:** `MODULES.md` módulo 3 (Administração da Rosa)
  e módulo 20 (Auditoria, segurança e privacidade).
- **Risco relacionado:** `docs/THREAT_MODEL.md` T-17 (nova).
- **Dia previsto:** Dia 3, Sessão 2.
- **Critério futuro de aceite:** toda tela/ação nova consulta
  `hasPermission`/`hasAnyPermission`/`hasAllPermissions` antes de se
  mostrar/executar; nenhuma permissão nova é concedida sem checar a
  política de RLS correspondente.
- **Situação atual:** Implementado — catálogo de 43 permissões em 8
  domínios e matriz por papel (`src/lib/permissions/`), com união de
  permissões para papéis acumulados, negação por padrão para qualquer
  permissão não concedida, e proteção dedicada contra remoção do papel
  `owner` (`isProtectedOwnerRoleRemoval`/`canChangeUserRoles`).
  Detalhado em `docs/PERMISSIONS.md`; 47 testes em
  `tests/permissions.test.ts`/`tests/authorize.test.ts` (Dia 3, Sessão
  2). O Dia 3, Sessão 3 acrescentou cenários integrados por persona
  (`tests/access-scenarios.test.ts`, ver `docs/ACCESS_TEST_PLAN.md`) e
  corrigiu dois bugs de robustez encontrados nesse processo (papel
  desconhecido causava exceção em vez de negação por padrão — ver
  `DECISIONS.md`). Ainda sem nenhuma funcionalidade real (transferência,
  alteração de papel) que consuma essa matriz em produção.

### REQ-INT-01 — Trello, Drive e Cremona como projeções, nunca fonte da verdade

- **Regra de negócio:** `ARCHITECTURE.md` ("AV como fonte central da
  verdade").
- **Fluxo relacionado:** não aplicável a um único fluxo — princípio
  arquitetural.
- **Módulo responsável:** `MODULES.md` módulos 8, 9 e 10.
- **Risco relacionado:** `RISKS.md` R-35.
- **Dia previsto:** Dia 6 (Trello), Dia 7 (Google), Dia 5 (Cremona —
  incluído no MVP na Sessão 3, ver `DECISIONS.md` e `docs/SCOPE.md`);
  validação final Dia 20.
- **Critério futuro de aceite:** qualquer conflito entre AV e sistema
  externo é resolvido a favor da AV, com teste de reconciliação.
- **Situação atual:** Não implementado. **Dia 6, Sessão 1:** contrato de
  dados preparado (`trello_board_links`/`task_trello_links`/
  `task_trello_outbox`), nenhum quadro/lista/card real criado — ver
  `docs/TRELLO_INTEGRATION.md`. **Dia 7, Sessão 1:** fundação segura da
  conexão OAuth com o Google (Drive/Forms) implementada e validada
  contra o Postgres remoto real — `public.google_connections`/
  `private.google_connection_credentials`, escopo único `drive.file`,
  nenhum recurso real do Drive/Forms criado ainda — ver
  `docs/GOOGLE_WORKSPACE.md`. **Dia 7, Sessão 2:** primeiro
  provisionamento real de recurso no Google Drive — só pastas, com
  mapeamento idempotente (`public.google_drive_folders`), estrutura
  aprovada por Caio, nenhum arquivo/formulário/compartilhamento ainda —
  ver `docs/GOOGLE_DRIVE.md`. **Dia 7, Sessão 3:** fundação segura de
  provisionamento de um Google Form de onboarding não publicado por
  projeto — mapeamento idempotente (`public.google_forms`/
  `public.google_form_items`), template aprovado (`client_onboarding`
  v1, 19 perguntas derivadas do subconjunto respondível-pelo-cliente do
  contrato de 26 campos), nenhuma resposta/publicação/compartilhamento —
  ver `docs/GOOGLE_FORMS.md`.

### REQ-OPS-04 — Modelo de tarefa da AV como fonte da verdade (Dia 6, Sessão 1)

- **Regra de negócio:** `docs/DOMAIN.md` seção 7.6 (ciclo de vida
  aprovado por Caio) e seção 5.9/13 (AV como fonte da verdade).
- **Fluxo relacionado:** não aplicável a um único fluxo — fundação
  transversal consumida por outros módulos (onboarding, operação
  semanal, ciclo mensal).
- **Módulo responsável:** `MODULES.md` módulo 7.
- **Risco relacionado:** `docs/RISKS.md` R-13 (reprocessamento/duplicidade).
- **Dia previsto:** Dia 6. **Validação final:** Dia 14.
- **Critério futuro de aceite:** criação/atribuição/prazo/conclusão/
  reabertura/cancelamento/arquivamento sempre atômicos e auditados; RLS
  nega por padrão organização/projeto/papel fora de escopo; nenhuma
  duplicata de ocorrência recorrente.
- **Situação atual:** Implementado e validado contra o Postgres remoto
  real (57 asserções, `npm run verify:rls`) e localmente (Vitest). Cálculo
  de dia útil/feriado continua bloqueado por Q-OPS-02.

### REQ-INT-02 — Idempotência de webhooks e integrações

- **Regra de negócio:** `TESTING.md` seção Idempotência.
- **Fluxo relacionado:** não aplicável a um único fluxo — princípio
  transversal de integração.
- **Módulo responsável:** `MODULES.md` módulos 8, 9, 10.
- **Risco relacionado:** `RISKS.md` R-11, R-13.
- **Dia previsto:** Dia 6.
- **Critério futuro de aceite:** reenvio do mesmo webhook não duplica
  efeito (teste automatizado, ver `TESTING.md`).
- **Situação atual:** Não implementado.

### REQ-INT-03 — Reconciliação Trello preservando a AV como fonte da verdade

- **Regra de negócio:** `ARCHITECTURE.md` ("AV como fonte central da
  verdade") e `docs/TRELLO_INTEGRATION.md` seção de ownership de campos.
- **Fluxo relacionado:** `FLOWS.md` fluxo 22.
- **Módulo responsável:** `MODULES.md` módulo 8.
- **Risco relacionado:** `RISKS.md` R-35 e R-36.
- **Dia previsto:** Dia 6, Sessão 3.
- **Critério de aceite:** prévia somente leitura detecta drift de título,
  lista, prazo, aberto/arquivado e mapeamento antigo; correção exige
  confirmação; missing/ambiguous falham sem mutação automática; retry é
  limitado; webhooks não são simulados sem deploy real.
- **Situação atual:** Implementado no código e coberto por testes locais;
  validação remota e teste real de drift dependem, respectivamente, de
  CLI Supabase autenticado e autorização explícita de Caio.
