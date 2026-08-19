# PERMISSIONS.md — Matriz de permissões da AV

> Criado no Dia 3, Sessão 2. Este documento é o "quem pode fazer o quê"
> em nível de aplicação — complementa, mas não substitui,
> [`docs/RLS.md`](./RLS.md) (quem pode ver/alterar qual linha do banco).
> A relação entre os dois é simples: **RLS é a barreira que realmente
> impede um acesso indevido, mesmo que a aplicação tenha um bug**; a
> matriz de permissões aqui documentada decide **o que a interface
> oferece** a cada papel (que botão mostrar, que rota liberar, que ação
> pedir confirmação) e pode ser igual ou mais restritiva que a RLS, mas
> nunca mais permissiva — a aplicação nunca é a única barreira de
> segurança (ver `AGENTS.md` e `docs/THREAT_MODEL.md`).

## 1. Onde a matriz vive

Implementada em código, não em tabelas novas do banco — ver a decisão e
a justificativa completa em `DECISIONS.md` ("Matriz de permissões em
código, não em tabelas novas"). Arquivos:

| Arquivo                          | Papel                                                                                                                                                                                   |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/types/permissions.ts`       | Formatos (domínio, definição de permissão, ação sensível, sessão "ver como usuário").                                                                                                   |
| `src/lib/permissions/catalog.ts` | Catálogo de todas as permissões (`PERMISSIONS`) e das ações sensíveis (`SENSITIVE_ACTIONS`). `PermissionKey` é derivado deste catálogo — não há chave de permissão digitada duas vezes. |
| `src/lib/permissions/matrix.ts`  | `ROLE_PERMISSIONS`: qual papel tem qual permissão; `permissionsForRoles()` calcula a união para usuários com múltiplos papéis.                                                          |
| `src/server/auth/permissions.ts` | `hasPermission`, `hasAnyPermission`, `hasAllPermissions` — checagens puras, negam por padrão.                                                                                           |
| `src/server/auth/authorize.ts`   | Regras compostas: proteção do proprietário, acesso administrativo/Rosa, conversas corporativas, modo "ver como usuário", ações sensíveis.                                               |

Os papéis que um usuário tem continuam vindo do banco
(`user_roles`/`roles`, RLS desde o Dia 2 Sessão 3) — a matriz de
permissões só decide o que cada combinação de papéis autoriza na
aplicação. Nenhuma função deste módulo recebe ou decide com base em
`organization_id` — isolar por organização (ex.: "administrador não
pode agir fora da própria organização") é inteiramente responsabilidade
da RLS (`docs/RLS.md` seção 6), nunca desta camada; ver
`docs/ACCESS_TEST_PLAN.md` seção 3.2.

## 2. Papéis do sistema

Proprietário (`owner`), Administrador (`administrator`), Vendedor
(`salesperson`), Gestor (`manager`) e Operacional (`operational`) —
os mesmos cinco de `docs/RLS.md`. **Não existe papel de cliente**:
clientes da QCM nunca são usuários do sistema (`PRODUCT.md`).

Papéis são acumuláveis (`docs/DOMAIN.md` seção 3.1): a permissão
efetiva de um usuário é a **união** das permissões de todos os seus
papéis (`permissionsForRoles`). Isso nunca abre uma porta que nenhum
papel individual tem — acumular Vendedor + Gestor, por exemplo, não
concede `users.roles.manage` nem qualquer permissão de apagar
auditoria/histórico, porque nenhum dos dois papéis a concede
isoladamente.

## 3. Matriz por domínio

Legenda: ✓ concedida, — não concedida. Proprietário e Administrador têm
exatamente as mesmas permissões nesta sessão (ver seção 5 sobre a única
exceção real entre os dois).

### Usuários

| Permissão                               | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| --------------------------------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `users.view` — visualizar usuários      |      ✓       |       ✓       |    —     |   —    |      —      |
| `users.create` — criar usuários         |      ✓       |       ✓       |    —     |   —    |      —      |
| `users.edit` — editar usuários          |      ✓       |       ✓       |    —     |   —    |      —      |
| `users.deactivate` — desativar usuários |      ✓       |       ✓       |    —     |   —    |      —      |
| `users.reactivate` — reativar usuários  |      ✓       |       ✓       |    —     |   —    |      —      |
| `users.roles.manage` — alterar papéis   |      ✓       |       ✓       |    —     |   —    |      —      |

`users.roles.manage` nunca permite remover o papel `owner` de quem o
tem — ver seção 5.

### Papéis e permissões

| Permissão                                       | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| ----------------------------------------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `roles.matrix.view` — ver a matriz              |      ✓       |       ✓       |    —     |   —    |      —      |
| `roles.permissions.manage` — alterar permissões |      ✓       |       ✓       |    —     |   —    |      —      |

`roles.permissions.manage` hoje não tem nenhuma interface real (a
matriz é código, não configuração em tela) — a permissão existe para
quando essa tela vier a existir, sem precisar de uma migration de
catálogo.

### Projetos/clientes

| Permissão                  | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| -------------------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `projects.create`          |      ✓       |       ✓       |    ✓     |   —    |      —      |
| `projects.view.all`        |      ✓       |       ✓       |    —     |   —    |      —      |
| `projects.view.assigned`   |      ✓       |       ✓       |    —     |   ✓    |      ✓      |
| `projects.view.draft`      |      ✓       |       ✓       |    ✓     |   —    |      —      |
| `projects.edit.commercial` |      ✓       |       ✓       |    ✓     |   ✓    |      —      |
| `projects.edit.stage`      |      ✓       |       ✓       |    —     |   ✓    |      —      |
| `projects.edit.health`     |      ✓       |       ✓       |    —     |   ✓    |      —      |
| `projects.archive`         |      ✓       |       ✓       |    —     |   —    |      —      |
| `projects.reactivate`      |      ✓       |       ✓       |    —     |   —    |      —      |
| `projects.transfer`        |      ✓       |       ✓       |    —     |   —    |      —      |

`projects.edit.commercial` para o gestor reflete o que a RLS já libera
hoje (`companies_update_scoped`/`decision_makers_update_scoped`
aceitam `current_user_can_manage_project`, não só vendedor/admin — ver
`supabase/migrations/20260807000002_rls_isolation.sql`). `projects.archive`/
`.reactivate` ficam restritas a Proprietário/Administrador nesta
sessão — mais estrito que o mínimo tecnicamente permitido pela RLS a
um gestor, por ser uma ação sensível (seção 6) que merece um degrau
a mais de responsabilidade, não porque a RLS exija.

### Onboarding e briefing

| Permissão                 | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| ------------------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `onboarding.create`       |      ✓       |       ✓       |    —     |   ✓    |      ✓      |
| `onboarding.edit`         |      ✓       |       ✓       |    —     |   ✓    |      ✓      |
| `onboarding.version`      |      ✓       |       ✓       |    —     |   ✓    |      ✓      |
| `design_brief.edit`       |      ✓       |       ✓       |    —     |   ✓    |      ✓      |
| `onboarding.history.view` |      ✓       |       ✓       |    —     |   ✓    |      ✓      |

A trava futura de 14 dias entre alterações (`docs/OPEN_QUESTIONS.md`
Q-MEM-01/Q-MEM-02, ainda sem decisão do Proprietário) não é uma
permissão — quando decidida, vira uma regra de negócio dentro de
`onboarding.edit`/`onboarding.version`, avaliada por projeto/versão,
não por papel.

### Conversas corporativas da AV

| Permissão                      | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| ------------------------------ | :----------: | :-----------: | :------: | :----: | :---------: |
| `conversations.use`            |      ✓       |       ✓       |    ✓     |   ✓    |      ✓      |
| `conversations.view.own`       |      ✓       |       ✓       |    ✓     |   ✓    |      ✓      |
| `conversations.archive.own`    |      ✓       |       ✓       |    ✓     |   ✓    |      ✓      |
| `conversations.view.corporate` |      ✓       |       ✓       |    —     |   —    |      —      |

Ler a própria conversa nunca exige auditoria; ler a de outra pessoa
sempre exige (`requiresAuditForConversationAccess` em
`src/server/auth/authorize.ts` — ver `docs/DOMAIN.md` seção 5.12).

### Auditoria

| Permissão      | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| -------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `audit.view`   |      ✓       |       ✓       |    —     |   ✓    |      —      |
| `audit.create` |      ✓       |       ✓       |    ✓     |   ✓    |      ✓      |

`audit.view` só libera a tela — o escopo exato de **quais linhas**
aparecem continua decidido pela RLS (`docs/RLS.md` seção 4: Rosa/
Proprietário/Administrador veem tudo da organização, um gestor comum
só vê eventos relacionados aos próprios projetos ou onde é o autor).
Não existe, em nenhum papel, uma permissão de `UPDATE`/`DELETE` de
auditoria — a imutabilidade é garantida por trigger desde o Dia 2,
Sessão 1 (`trg_audit_logs_no_update`/`trg_audit_logs_no_delete`), não
por uma permissão que precisaria ser lembrada de nunca conceder.

### Rosa e administração

| Permissão                           | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| ----------------------------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `rosa.overview.view`                |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.clients.view_all`             |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.managers.view_all`            |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.clients.transfer`             |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.roles.manage`                 |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.view_as.use`                  |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.exceptions.approve`           |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.model_limits.manage` (futuro) |      ✓       |       ✓       |    —     |   —    |      —      |
| `rosa.ai_costs.view` (futuro)       |      ✓       |       ✓       |    —     |   —    |      —      |

`rosa.model_limits.manage` e `rosa.ai_costs.view` estão no catálogo
como reserva — não há camada de IA (Dia 8+) nem rastreamento de custo
(Dia 19) implementados ainda.

### AV como ChatGPT interno (escopo de conversa por papel)

| Permissão                                                                     | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| ----------------------------------------------------------------------------- | :----------: | :-----------: | :------: | :----: | :---------: |
| `ai.chat.own_scope` — análises dentro do próprio escopo                       |      ✓       |       ✓       |    ✓     |   ✓    |      ✓      |
| `ai.chat.assigned_projects` — análise dos projetos atribuídos                 |      ✓       |       ✓       |    —     |   ✓    |      —      |
| `ai.chat.sales_support` — apoio comercial/onboarding inicial                  |      ✓       |       ✓       |    ✓     |   —    |      —      |
| `ai.chat.operational_tasks` — apoio nas tarefas atribuídas                    |      ✓       |       ✓       |    —     |   —    |      ✓      |
| `ai.chat.global_scope` — visão global, riscos, custos, conversas corporativas |      ✓       |       ✓       |    —     |   —    |      —      |

**Ver seção 7 — "A AV como interface conversacional central"** para o
que essas permissões significam na prática do produto.

### Google Workspace (Dia 7, Sessão 1)

| Permissão                                                    | Proprietário | Administrador | Vendedor | Gestor | Operacional |
| ------------------------------------------------------------ | :----------: | :-----------: | :------: | :----: | :---------: |
| `google.view` — ver status seguro da conexão                 |      ✓       |       ✓       |    —     |   —    |      —      |
| `google.manage` — conectar/verificar/reautorizar/desconectar |      ✓       |       —       |    —     |   —    |      —      |

`google.manage` é a **primeira exceção deliberada** à regra "Administrador
tem exatamente as mesmas permissões que Proprietário" (seção 5) — Caio
decidiu explicitamente que só o proprietário gerencia a conexão OAuth com
sua própria conta Google (Drive/Forms, escopo `drive.file`). Espelha
`private.require_google_owner()` no banco, mais estrito que
`private.require_trello_owner_or_admin()` — ver `docs/GOOGLE_WORKSPACE.md`
e `docs/RLS.md` seção 17.

**Dia 7, Sessão 2:** o provisionamento de pastas do Google Drive
(`/app/configuracoes/google/drive`) reutiliza exatamente as mesmas duas
permissões — nenhuma permissão nova foi criada. `google.view` mostra o
estado das pastas; `google.manage` é exigido para pré-visualizar com
mutação real, provisionar e verificar a árvore no Drive.

**Dia 7, Sessão 3:** o provisionamento do formulário de onboarding do
Google Forms (`/app/configuracoes/google/forms`) reutiliza exatamente as
mesmas duas permissões — nenhuma permissão nova foi criada. `google.view`
mostra o template aprovado, o estado dos mapeamentos existentes e a
prévia de um projeto real; `google.manage` é exigido para confirmar o
provisionamento real (caixa de confirmação obrigatória) e para verificar
os formulários contra o Google real. `formsActions.ts` chama
`requireGoogleOwner()` antes de qualquer efeito, mesmo padrão já usado
por `driveActions.ts`.

## 4. Helpers obrigatórios (testáveis sem Supabase)

`src/server/auth/permissions.ts`:

- `hasPermission(roles, permission)` — verifica uma permissão.
- `hasAnyPermission(roles, permissions[])` — qualquer uma das listadas.
- `hasAllPermissions(roles, permissions[])` — todas as listadas.

Todos negam por padrão: uma permissão que nenhum papel do usuário
concede resulta em `false`, nunca em exceção ou "acesso liberado por
engano".

`src/server/auth/authorize.ts`:

- `canAccessAdminArea(roles)` / `canUseRosa(roles)` — acesso a
  `/app/admin` e `/app/rosa`.
- `isProtectedOwnerRoleRemoval(request)` / `canChangeUserRoles(actorRoles, request)`
  — impedem que qualquer alteração de papel remova `owner` de quem o
  tem, mesmo vindo de outro proprietário/administrador.
- `canReadConversation(...)` / `requiresAuditForConversationAccess(...)`
  — acesso e obrigatoriedade de auditoria em conversas corporativas.
- `canEnterViewAsMode(roles)` / `startViewAsSession(roles, targetUserId)`
  — modo "ver como usuário", sempre `readOnly: true`.
- `isSensitiveAction(action)` — reconhece uma ação da lista da seção 6.

(`isOwner`/`isAdministrator`/`isOwnerOrAdministrator` já existiam desde
o Dia 3, Sessão 1 em `src/server/auth/roles.ts` — reutilizados, não
duplicados.)

## 5. A proteção do Proprietário

Administrador tem, nesta sessão, exatamente o mesmo conjunto de
permissões que Proprietário/Rosa — o mesmo padrão já usado pela RLS
(`current_user_is_owner_or_admin()`). A única regra que de fato separa
os dois é: **nenhuma alteração de papéis, por ninguém, pode remover o
papel `owner` de quem já o tem.** Isso é verificado por
`isProtectedOwnerRoleRemoval`/`canChangeUserRoles`, chamado antes de
qualquer escrita em papéis — não é uma segunda lista de "permissões
exclusivas do dono" que precisaria ser mantida em paralelo à matriz
principal.

## 6. Ações sensíveis (exigem confirmação humana + auditoria)

Lista mínima definida nesta sessão (`SENSITIVE_ACTIONS` em
`src/lib/permissions/catalog.ts`), verificável por `isSensitiveAction`:

1. Transferir projeto (`transfer_project`).
2. Alterar papéis de um usuário (`change_user_roles`).
3. Desativar usuário (`deactivate_user`).
4. Reativar usuário (`reactivate_user`).
5. Arquivar projeto (`archive_project`).
6. Reativar projeto (`reactivate_project`).
7. Mudar responsável principal (`change_primary_manager`).
8. Acessar conversa corporativa de outro usuário (`access_other_user_conversation`).
9. Alterar limites de gasto/modelos de IA (`change_spending_or_model_limits`, futuro).
10. Aprovar exceção (`approve_exception`).
11. Alterar políticas de segurança (`change_security_policies`).

Nenhuma ação desta lista existe como fluxo real ainda (não há UI —
Dia 4 em diante) — a lista existe agora para que, quando a interface
for construída, cada uma dessas ações **já nasça** exigindo
confirmação explícita e gerando um evento de auditoria antes/junto do
efeito (`docs/THREAT_MODEL.md` T-04, T-14), em vez de a exigência ser
adicionada depois, ação por ação.

## 7. A AV como interface conversacional central

Regra de produto obrigatória desta sessão: a AV da QCM é uma
**interface conversacional central**, semelhante a um ChatGPT interno
especializado na operação da QCM — não um CRM ou painel administrativo
tradicional. Painéis, cadastros e tabelas (como `/app/admin` e
`/app/rosa` desta sessão) são apoio; o produto final deve fazer o
gestor passar a maior parte do tempo **conversando** com a AV: escolher
um projeto, pedir análises, receber tarefas, revisar sugestões e
autorizar ações.

A matriz de permissões protege essa regra tecnicamente através do
domínio `ai.*` (seção 3): o escopo de conversa de cada papel não é "a
IA pode fazer qualquer coisa que o usuário peça", é "a IA só pode falar
sobre o que aquele papel já poderia ver/fazer pela matriz" —
`ai.chat.own_scope` para todos, `ai.chat.assigned_projects` para
gestor, `ai.chat.sales_support` para vendedor, `ai.chat.operational_tasks`
para operacional, `ai.chat.global_scope` só para Rosa/Proprietário e
Administrador. Nenhuma ação da lista de ações sensíveis (seção 6) pode
ser executada pela AV de forma autônoma sem confirmação humana — a
conversa **sugere e prepara** a ação, a pessoa **autoriza**.

Esta sessão não implementa o chat em si (Dia 8+ para a camada de IA);
ela prepara o contrato de permissão que o chat vai respeitar quando
existir, e a experiência administrativa mínima documentada em
`docs/ADMIN_EXPERIENCE.md`.

## 8. Testes

`tests/permissions.test.ts` e `tests/authorize.test.ts` cobrem, por
função pura (sem banco/rede): permissões globais do proprietário;
administrador com o mesmo conjunto de permissões do proprietário, mas
incapaz de remover o papel `owner`; vendedor podendo criar/editar dados
comerciais e não podendo transferir/alterar saúde-estágio; gestor
atuando em projetos atribuídos sem permissão global; operacional com
permissões estritamente mais limitadas que o gestor; união de
permissões para múltiplos papéis, sem abrir exceção para
alterar-proprietário/apagar-auditoria; negação por padrão de permissão
inexistente; acesso administrativo/Rosa restrito a proprietário e
administrador; modo "ver como usuário" sempre somente leitura; ausência
de permissão de apagar auditoria/histórico; ausência de papel de
cliente; ausência de `user_metadata`/`service_role` na camada de
permissões. `tests/admin-experience.test.ts` confirma que as rotas
`/app/admin`/`/app/rosa` chamam os helpers de autorização certos e que
esta documentação e `docs/ADMIN_EXPERIENCE.md` existem.
