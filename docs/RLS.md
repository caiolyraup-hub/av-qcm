# RLS.md — Regras de acesso ao banco (isolamento e autorização)

> Criado no Dia 2, Sessão 3. Documento central de como o banco decide
> quem pode ver ou alterar cada linha. Implementado em
> `supabase/migrations/20260807000002_rls_isolation.sql`, sobre o schema
> da Sessão 1 (`20260807000001_core_schema.sql`) e as correções da
> Sessão 2. Não substitui `docs/THREAT_MODEL.md` (ameaças) nem
> `DATA_MODEL.md` (estrutura das tabelas) — este documento é o "quem
> pode o quê", os outros dois são "o que pode dar errado" e "como os
> dados são organizados".
>
> **RLS (Row Level Security)** é um recurso do Postgres/Supabase que
> filtra linhas de uma tabela automaticamente, no próprio banco, de
> acordo com quem está consultando — mesmo que a aplicação esqueça de
> filtrar, o banco não devolve (nem deixa alterar) uma linha que a
> política não permitir. Esta sessão habilita RLS nas tabelas centrais e
> escreve as primeiras políticas reais; **ainda não há autenticação real
> (Dia 3)**, então nada disso é exercitado ponta a ponta ainda — é a
> barreira que vai estar pronta quando o login existir.

## 1. Como a identidade é resolvida

Toda política depende de uma cadeia curta:

```
auth.uid() (Supabase Auth, Dia 3)
  → app_users.auth_user_id (coluna nova desta sessão, nullable até o Dia 3)
    → app_users.id / app_users.organization_id
      → user_roles → roles.code (owner, administrator, salesperson, manager, operational)
```

Nenhuma política confia em um valor que o cliente envie (ex.: um
`organization_id` no corpo da requisição) — toda política redescobre a
organização e os papéis do usuário a partir do banco, via as funções
auxiliares abaixo. Antes do Dia 3, `auth.uid()` não corresponde a
ninguém real, então `current_app_user_id()`/`current_organization_id()`
retornam `null` e toda política nega acesso por padrão — não há um modo
"aberto" acidental enquanto a autenticação não existe.

## 2. Funções auxiliares

Todas `security definer` (rodam com o privilégio de quem criou a
função, não de quem chama), com `search_path` fixo em vazio e nomes de
tabela sempre qualificados com `public.` — isso evita dois problemas
clássicos de RLS: **recursão** (uma política que, para decidir se libera
acesso a uma linha, precisaria já ter acesso à própria tabela protegida
por essa política) e **sequestro de `search_path`** (alguém criar uma
tabela/função com o mesmo nome em outro schema para enganar a função).

| Função                                | O que responde                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `current_app_user_id()`               | O `app_users.id` do usuário autenticado, ou `null`.                                                                                                                                                                                                                                             |
| `current_organization_id()`           | A organização do usuário autenticado, ou `null`.                                                                                                                                                                                                                                                |
| `current_user_has_role(role_key)`     | Se o usuário tem aquele papel (papéis são acumuláveis — pode ser `true` para vários `role_key` ao mesmo tempo).                                                                                                                                                                                 |
| `current_user_is_owner()`             | Atalho para `current_user_has_role('owner')`.                                                                                                                                                                                                                                                   |
| `current_user_is_admin()`             | Atalho para `current_user_has_role('administrator')`.                                                                                                                                                                                                                                           |
| `current_user_is_owner_or_admin()`    | O "Rosa/Proprietário e Administrador têm visão total", como papel explícito — nunca um e-mail ou UUID fixo no código (`docs/DOMAIN.md` 5.12).                                                                                                                                                   |
| `current_user_can_access_project(id)` | Se o usuário pode **ver** aquele projeto (leitura).                                                                                                                                                                                                                                             |
| `current_user_can_manage_project(id)` | Se o usuário pode **alterar** dados operacionais daquele projeto (escrita). Hoje usa a mesma regra de `can_access_project`; existe como função própria porque leitura e escrita são decisões conceitualmente diferentes e devem poder divergir sem reescrever todas as políticas que já a usam. |

`current_user_can_access_project` é a peça central: um projeto é visível
quando o usuário é proprietário/administrador da organização, **ou**
existe uma linha em `project_assignments` com `is_current = true`
ligando o `manager_profiles` do usuário àquele projeto, **ou** o usuário
tem o papel de vendedor e o projeto ainda está em `stage = 'draft'`
(fase de cadastro inicial, antes do repasse à operação). A organização é
sempre conferida primeiro — mesmo que as outras condições fossem
verdadeiras por engano, um projeto de outra organização nunca passa.

## 3. Regras por papel

### Proprietário / Rosa e Administrador

- Veem e administram todos os usuários, papéis, projetos, empresas,
  decisores, atribuições e onboarding/briefing da própria organização.
- Podem transferir projetos entre gestores (únicos papéis com
  permissão de escrita em `project_assignments`).
- **Não podem** apagar ou reescrever um evento de auditoria já gravado
  — essa trava é por trigger, não por política, e vale até para eles
  (ver seção 5).
- O acesso "de tudo" nunca é um bypass de RLS (`BYPASSRLS`) nem uma
  checagem de e-mail — é sempre `current_user_is_owner_or_admin()`,
  testável e revogável como qualquer papel.
- **O que ainda falta (Dia 3+):** a aplicação precisa **obrigar** que
  toda ação administrativa sensível grave um evento em `audit_logs`
  antes/junto do efeito — o banco permite o insert, mas não pode forçar
  que ele aconteça para uma ação arbitrária (`docs/THREAT_MODEL.md`
  T-04).

### Administrador

- Mesmas permissões que Proprietário/Rosa dentro da própria
  organização — a distinção entre os dois papéis é de responsabilidade
  de produto (quem é o dono de fato), não de escopo técnico de acesso
  nesta sessão.
- Nunca enxerga ou altera dado de outra organização — toda política
  usa `current_organization_id()`, nunca um papel "super admin" global.

### Gestor / Operacional

- Veem projetos onde têm uma atribuição atual (`project_assignments`
  com `is_current = true`) — e, junto com o projeto, a empresa, o
  decisor, o onboarding e o briefing de design ligados a ele.
- Podem atualizar onboarding/briefing dos seus próprios projetos
  (`current_user_can_manage_project`).
- **Não** veem projetos de outro gestor sem atribuição — essa é a regra
  que fecha o risco `docs/RISKS.md` R-01/`docs/THREAT_MODEL.md` T-02.
- Gestor e Operacional usam a mesma política nesta sessão porque, no
  MVP, uma pessoa pode acumular os dois papéis (`docs/DOMAIN.md` 3.1);
  o que muda entre eles é a responsabilidade de produto sobre cada
  etapa do fluxo, não o escopo técnico de leitura.
- **O que falta:** quando existir uma tabela de tarefas própria (fora
  do escopo desta sessão), ela precisa da mesma lógica de escopo por
  atribuição — hoje o escopo é só por projeto.

### Vendedor

- Pode criar empresas, decisores e o cadastro inicial de projetos
  (`INSERT`) dentro da própria organização.
- Pode ver e atualizar esse cadastro enquanto o projeto segue em
  `stage = 'draft'` — a visão soma-se à de administradores/gestores, não
  a substitui.
- **Não pode** alterar `projects.stage`, `.health` ou
  `.current_manager_id`, mesmo em um projeto que consegue ver — essa
  restrição é reforçada por um trigger
  (`trg_projects_restrict_salesperson_fields`), porque RLS por si só
  filtra **linhas**, não **colunas** dentro de uma linha permitida.
- **Não** tem acesso irrestrito a todos os projetos da organização —
  perde a visão de um projeto assim que ele sai do estágio `draft`
  (passa a ser escopo do gestor designado).

### Usuário comum (qualquer papel)

- Não consegue apagar histórico de atribuição (`project_assignments`),
  eventos de auditoria (`audit_logs`), códigos (`manager_code`/
  `project_code`, imutáveis desde a Sessão 1) ou onboarding/briefing já
  registrados — nenhuma dessas tabelas tem política de `DELETE` comum, e
  as duas primeiras têm trigger que bloqueia `DELETE` mesmo que uma
  política permissiva fosse criada por engano no futuro.
- Conversas corporativas ainda não existem como tabela (chegam no Dia 9) — quando existirem, a regra já decidida é "arquivável, nunca
  apagável por um usuário comum" (`docs/DOMAIN.md` 5.12,
  `docs/RETENTION.md` seção 6).

### Cliente

- Não existe login de cliente no MVP (`PRODUCT.md`) e nenhuma política
  desta migration presume esse acesso — toda política é `to
authenticated`, nunca `to anon`, e não há conceito de "usuário
  externo" em nenhuma tabela.

## 4. Auditoria

- `audit_logs` permite `INSERT` para qualquer usuário autenticado da
  própria organização, mas só em nome de si mesmo ou como evento de
  sistema (`actor_user_id` igual ao autor ou `null`) — ninguém consegue
  gravar uma ação em nome de outra pessoa.
- `UPDATE` e `DELETE` **não têm política nenhuma** nesta migration —
  nem uma restritiva. Isso é intencional: mesmo que uma sessão futura
  crie uma política de `UPDATE`/`DELETE` por engano, os triggers
  `trg_audit_logs_no_update`/`trg_audit_logs_no_delete` (Sessão 1) já
  rejeitam a operação incondicionalmente, antes de a política ser
  sequer avaliada. É defesa em profundidade: duas camadas
  independentes protegendo o mesmo dado.
- **Como o app deve gravar auditoria quando a autenticação real
  chegar:** o caminho descrito acima (INSERT direto, escopado por RLS)
  é o padrão seguro disponível hoje, não o design final. O ideal
  (`docs/THREAT_MODEL.md` T-04) é que ações administrativas sensíveis
  passem por uma função/rota de backend dedicada que grave o evento e
  execute o efeito na mesma transação — garantindo que a auditoria
  nunca seja "esquecida" por um caminho de código que insere direto na
  tabela sem passar por ali. Essa função dedicada não existe ainda;
  fica para quando a camada de aplicação for escrita.

## 5. Histórico de atribuição (`project_assignments`)

- `INSERT`/`UPDATE`: só Proprietário/Rosa/Administrador.
- `DELETE`: nenhuma política — e mesmo que houvesse, o trigger
  `trg_project_assignments_no_delete` (Sessão 2) rejeita incondicional.
- O fechamento normal de uma atribuição (transferência) já era possível
  desde a Sessão 2 via `UPDATE` de `unassigned_at`/`is_current` — o
  trigger `trg_project_assignments_append_only` continua garantindo que
  nenhum outro campo da linha antiga mude nesse `UPDATE`.

## 6. Isolamento por organização

Toda tabela com `organization_id` próprio compara diretamente contra
`current_organization_id()`. Tabelas sem `organization_id` próprio
(`decision_makers`, `project_assignments`, `onboarding_records`,
`design_brief_versions`) isolam via `EXISTS` contra a tabela pai
(`companies`/`projects`), nunca confiando em uma coluna redundante que
poderia divergir (ver `docs/THREAT_MODEL.md` T-15 sobre esse risco
residual, que continua existindo mesmo com RLS: a política filtra
corretamente pelo `organization_id` **do próprio registro**, mas nada
garante hoje que esse valor bate com o da entidade que o registro
referencia — isso fica para validação na camada de aplicação).

## 7. Como o Supabase Auth alimenta estas políticas (Dia 3, Sessão 1)

- `app_users.auth_user_id uuid unique`, nullable, sem chave estrangeira
  para `auth.users` (esse schema só existe dentro de um projeto
  Supabase real; a migration precisa continuar rodando em qualquer
  Postgres para ser testável localmente) — coluna adicionada no Dia 2,
  Sessão 3.
- O Dia 3, Sessão 1 implementou o código de login (Supabase Auth SSR,
  `@supabase/ssr`) que preenche essa cadeia em tempo de execução:
  `auth.uid()` (JWT validado por `supabase.auth.getClaims()`) →
  `app_users.auth_user_id` → o restante da cadeia da seção 1. Nenhuma
  política desta migration precisou mudar — exatamente como previsto no
  Dia 2, Sessão 3.
- `src/server/auth/current-user.ts` (novo) é o único ponto da aplicação
  que resolve "quem é o usuário atual e quais papéis ele tem" — ele
  consulta as mesmas tabelas que as políticas abaixo usam
  (`app_users`/`user_roles`/`roles`/`manager_profiles`), nunca
  `user_metadata` do Supabase Auth, que o próprio usuário poderia
  editar.
- O preenchimento de `auth_user_id` continua manual (um `UPDATE` depois
  de criar o usuário no painel do Supabase — ver `RUNBOOK.md`); não há
  fluxo de auto-vínculo nem cadastro público nesta sessão.
- Até um projeto Supabase remoto existir de verdade, `auth.uid()` não
  corresponde a ninguém, então todas as funções auxiliares continuam
  retornando `null`/`false` e toda política nega acesso — não existe um
  "modo aberto" enquanto não há autenticação real conectada.

## 8. O que esta sessão não faz

- Não conecta um projeto Supabase remoto — tudo aqui é SQL local
  versionado, validado por leitura e por testes de string
  (`tests/rls.test.ts`), não por execução contra um Postgres real.
- Não implementa login, tela alguma ou fluxo de autenticação — isso é
  o Dia 3.
- Não resolve o risco de divergência de `organization_id` entre um
  registro e a entidade que ele referencia (`docs/THREAT_MODEL.md`
  T-15) — RLS filtra pelo valor que está gravado na linha, não valida
  se esse valor está "certo" em relação ao pai.
- Não implementa restrição de coluna via RLS nativa (Postgres RLS é
  por linha) — onde isso importava (vendedor não pode mudar
  `stage`/`health`/`current_manager_id`), a solução foi um trigger
  dedicado, documentado na seção 3.

## 9. Relação com a matriz de permissões da aplicação (Dia 3, Sessão 2)

O Dia 3, Sessão 2 criou uma matriz de permissões em código
(`src/lib/permissions/`, detalhada em
[`docs/PERMISSIONS.md`](./PERMISSIONS.md)) que decide o que a
**interface** oferece a cada papel — que botão mostrar, que rota
liberar, que ação pedir confirmação. Isso não muda nada do que está
descrito nas seções 1 a 8 acima: **RLS continua sendo a única barreira
que realmente impede um acesso indevido no banco**, mesmo que a
aplicação tenha um bug ou esqueça uma checagem. A relação entre as duas
camadas é sempre na mesma direção — a matriz de permissões pode ser
igual ou mais restritiva do que a RLS permite, nunca mais permissiva.
Nenhuma permissão de aplicação libera, na prática, algo que uma
política desta migration negaria; onde a matriz é deliberadamente mais
estrita que o mínimo tecnicamente permitido pela RLS (ex.:
`projects.archive`/`.reactivate` restritas a Proprietário/
Administrador na aplicação, embora a RLS hoje permita a um gestor
atribuído mudar `stage` para `archived`), isso é uma decisão de
produto documentada em `docs/PERMISSIONS.md`, não uma lacuna — a RLS
seguiria impedindo qualquer tentativa de contornar essa restrição pela
API diretamente, fora da interface.

## 10. Testes de isolamento

`tests/rls.test.ts` cobre, por leitura de string (sem banco real):
RLS habilitada em todas as tabelas centrais; toda tabela tem ao menos
uma política; nenhuma política usa `using (true)` fora de `roles`;
nenhuma política libera `anon`; toda política é `to authenticated`;
`audit_logs` e `project_assignments` não têm política comum de
`update`/`delete` (nas partes que se aplicam); a função de acesso a
projeto usa atribuição atual ou papel administrativo; existe
preparação para `auth.uid()`. Testes de comportamento real (um gestor
realmente não conseguir ler o projeto de outro, por exemplo) exigem um
Postgres de verdade rodando as políticas — ficam para quando houver um
Supabase local conectado.

**Dia 3, Sessão 3:** `tests/access-scenarios.test.ts` complementa isto
do lado da aplicação — prova, por persona fictícia, que a matriz de
permissões nunca oferece na interface algo que a RLS negaria (ex.: um
gestor nunca recebe `projects.view.all`, que dispensaria o isolamento
por atribuição que só a RLS aplica de fato). O plano completo, com cada
persona ligada ao teste que a verifica, vive em
[`docs/ACCESS_TEST_PLAN.md`](./ACCESS_TEST_PLAN.md).

## 11. Camada de grants do Data API (Dia 5, Sessão 1)

RLS decide **quais linhas** uma consulta permitida enxerga — mas desde a
mudança do Supabase de 30/05/2026, uma tabela nova em `public` também
precisa de um `GRANT` explícito de Postgres antes de ser alcançável pelo
Data API, independentemente do que a RLS permitiria. As duas camadas são
independentes e a falta de uma delas nunca é compensada pela outra:

- **Falta de `GRANT`:** a consulta falha com erro de permissão
  (`42501`) antes de RLS ser sequer avaliada.
- **RLS nega:** a consulta é aceita pelo grant, mas devolve zero linhas
  (ou rejeita o `INSERT`/`UPDATE`).

`supabase/migrations/20260809162334_data_api_grants.sql` concede a
`authenticated` exatamente as operações que as políticas das seções 1-9
já permitem — nunca mais (nenhum `GRANT ALL`). `anon` não recebe grant
algum em nenhuma tabela de aplicação. Duas migrations adicionais do Dia 5
corrigem um privilégio legado que o projeto Supabase (reaproveitado de um
produto antigo) já carregava antes desta sessão, e fecham a execução
direta das funções auxiliares desta seção por `anon` via RPC. Detalhe
completo, incluindo verificação real contra o serviço (não apenas leitura
de SQL), em [`docs/SUPABASE_REMOTE.md`](./SUPABASE_REMOTE.md).

## 12. Endurecimento de autorização (Dia 5, Sessão 2)

O Dia 5, Sessão 1 aceitou, sem corrigir, o achado do advisor de que as
funções auxiliares desta seção continuavam executáveis via RPC por
`authenticated` (`docs/SUPABASE_REMOTE.md` seção 5, `DECISIONS.md`). Esta
sessão reabriu essa decisão e corrigiu cinco lacunas reais confirmadas
contra o Postgres remoto real — nenhuma delas dependia de autenticação
real faltando, todas já eram exploráveis por qualquer usuário autenticado
válido antes desta sessão.

### 12.1 Funções auxiliares movidas para o schema `private`

Todas as nove funções `security definer` desta seção (as oito
`current_*` mais `prevent_salesperson_project_field_changes`) e as duas
funções de alocação de código (seção 12.2) foram movidas de `public`
para um novo schema `private`
(`supabase/migrations/20260811175104_move_privileged_functions_to_private_schema.sql`),
nunca listado em `[api].schemas` (`supabase/config.toml`). Isso fecha o
achado do advisor sem trocar `security definer` por `security invoker`
(que quebraria a leitura privilegiada de `app_users`/`user_roles` que
evita recursão de RLS) e sem revogar `EXECUTE` de `authenticated` (que
quebraria a própria RLS, que chama essas funções com o privilégio de
quem consulta). `alter function ... set schema` preserva o OID da
função — nenhuma política, trigger ou grant precisou ser recriado só por
causa da mudança de schema; apenas as referências internas
`public.<função>` de uma função para outra (ex.:
`current_user_is_owner()` chamando `current_user_has_role`) precisaram
ser reescritas para `private.<função>`, porque essas chamadas são texto
SQL resolvido a cada execução, não uma referência por OID como as
políticas. Verificado contra o serviço real, sem sessão: as cinco
funções testadas (`current_app_user_id`, `current_organization_id`,
`current_user_is_owner`, `next_manager_code`, `next_project_code`)
devolvem `404 PGRST202` em `/rest/v1/rpc/<nome>` — o PostgREST não as
encontra mais no cache de schema, não apenas "nega acesso".

### 12.2 Alocação de código de gestor/projeto fora do DEFAULT da coluna

`next_manager_code()`/`next_project_code()` eram `security invoker`,
executáveis por `authenticated`, usadas como `DEFAULT` de coluna. Um
`DEFAULT` é resolvido enquanto a linha é construída, **antes** da
política `with check` de RLS ser avaliada — um usuário sem permissão de
`INSERT` em `manager_profiles`/`projects` ainda assim disparava
`nextval()` ao tentar (e falhar) o insert, queimando permanentemente um
código do intervalo 001-999/00001-99999 (nunca reutilizável,
`docs/DOMAIN.md` 5.1). `supabase/migrations/20260811175107_harden_code_allocation_boundary.sql`
substitui o `DEFAULT` por um trigger `before insert` que primeiro checa
autorização (mesma regra das políticas de insert existentes) e só então
chama `nextval()` — uma tentativa não autorizada nunca alcança a
sequência. Um `manager_code`/`project_code` informado explicitamente no
insert também é rejeitado — códigos são sempre gerados pelo sistema
(Q-ID-01 em `docs/OPEN_QUESTIONS.md`), sem exceção nem para
Proprietário/Administrador.

**Correção real feita durante o desenvolvimento desta sessão:** a
primeira versão do trigger era `security definer`, para poder chamar as
funções (agora privadas) de alocação. Isso quebrou a checagem de bypass
para papéis com `BYPASSRLS` (`postgres`/`service_role`, necessária para
`seed.sql` continuar funcionando): dentro de uma função `security
definer`, `current_user` passa a ser o **dono** da função (`postgres`),
não quem chamou — a checagem `current_user`-baseada ficava sempre
verdadeira, para qualquer chamador, desabilitando a autorização que esta
migration existe para adicionar. O teste de persona (seção 12.6) pegou
isso de verdade contra o banco remoto antes de aplicar: um usuário
`operational` sem permissão conseguiu inserir em `manager_profiles`
mesmo assim. Corrigido trocando os triggers para `security invoker` (o
padrão) — `current_user` volta a refletir o chamador real, e tudo que o
corpo do trigger precisa chamar já é `security definer` por conta
própria ou não precisa de elevação nenhuma.

### 12.3 `audit_logs` não aceita mais ator nulo

A política de insert aceitava `actor_user_id is null or actor_user_id =
current_app_user_id()` — a alternativa nula era pensada para um futuro
caminho de sistema que nunca foi construído (seção 4), então, na
prática, qualquer usuário comum podia gravar um evento com ator nulo e
fazê-lo parecer originado pelo sistema/Rosa.
`supabase/migrations/20260811175110_require_authenticated_actor_on_audit_logs.sql`
remove a alternativa nula por completo — todo insert alcançável por essa
política agora exige `actor_user_id = current_app_user_id()`, sempre.

### 12.4 Invariantes de proprietário aplicadas no banco

`supabase/migrations/20260811175112_protect_owner_role_invariants.sql`
adiciona dois triggers, além da proteção já existente na aplicação
(`docs/PERMISSIONS.md` seção 5):

- `trg_user_roles_protect_owner`: só quem já é `owner` pode conceder ou
  remover o papel `owner` de outra pessoa; remover o último `owner`
  ativo de uma organização é rejeitado, não importa quem tente.
- `trg_app_users_protect_sole_owner`: desativar (`is_active = false`) ou
  desvincular/trocar `auth_user_id` do único `owner` ativo restante de
  uma organização é rejeitado.

Nenhum dos dois compara e-mail, UUID ou usa uma exceção hardcoded — o
papel `owner` é sempre resolvido a partir do catálogo `roles`/`user_roles`
real. Múltiplos proprietários já são representáveis pelo schema existente
(`user_roles` é N-para-N); esta sessão não inventa um fluxo de produto de
transferência de propriedade — só garante que a organização nunca fica
com zero proprietários. A pergunta de produto sobre como uma transferência
completa deveria funcionar fica registrada como `Q-SEC-02` em
`docs/OPEN_QUESTIONS.md`, não decidida aqui.

Um terceiro trigger, `trg_user_roles_log_owner_change` (`after
insert or delete`), grava um evento em `audit_logs` sempre que o papel
`owner` é concedido ou removido — a única exceção deliberada e estreita
à regra da seção 12.3 de nunca aceitar ator nulo: este caminho não passa
pela política de insert comum (roda como `security definer`,
contornando RLS deliberadamente), e o ator pode ser nulo quando a
mudança vem de uma migration/seed, não de uma sessão real.

### 12.5 Diretório de `app_users` restrito a quem tem papel

`app_users_select_same_org` liberava qualquer usuário autenticado da
mesma organização para ler todas as linhas de `app_users` — inclusive um
usuário vinculado sem papel nenhum em `user_roles`. `docs/PERMISSIONS.md`
já documentava `users.view` como exclusivo de Proprietário/Administrador,
mas nada no banco impedia nem o piso mínimo ("tem algum papel
reconhecido"). `supabase/migrations/20260811175115_restrict_app_users_directory_to_role_holders.sql`
corrige isso: autoleitura continua sempre permitida (necessária para
`getCurrentUser()` resolver a própria sessão mesmo sem papel nenhum); ver
o resto do diretório exige que o usuário que consulta tenha pelo menos
um dos cinco papéis reconhecidos — um papel desconhecido/corrompido não
conta, mantendo o padrão de negação por padrão. Deliberadamente não
restringido além disso (a vendedor/gestor/operacional continuarem vendo
o diretório completo, mais amplo que `users.view` da aplicação) — essa
assimetria já é arquitetura aceita desta seção (RLS pode ser igual ou
mais permissiva que a matriz de permissões, nunca o contrário).

**Bug real pego durante o desenvolvimento:** a primeira versão desta
política fazia um `exists (select ... from user_roles join roles ...)`
direto, em vez de chamar uma função auxiliar — isso causou
`"infinite recursion detected in policy for relation app_users"` de
verdade contra o banco remoto: a política de `app_users` consultava
`user_roles`, cuja própria política de select consulta `app_users` de
volta, sem que nenhuma das duas passagens fosse feita com privilégio
elevado. Corrigido criando `private.current_user_has_any_recognized_role()`
(`security definer`, mesmo padrão das demais funções desta seção), que
evita reabrir RLS ao ler `user_roles`/`roles` internamente.

### 12.6 Como o comportamento real foi validado

Sem Docker disponível neste ambiente para um Postgres local, a prova de
design (`AGENTS.md`/instruções desta sessão exigem provar antes de
aplicar) foi feita contra o **Postgres remoto real do projeto vinculado**,
dentro de transações sempre revertidas: `begin;` → aplica as seis
migrations novas → cria organizações/usuários/papéis/projetos fixture
claramente namespaced (`f0000000-...`) → simula cada persona com `set
local role authenticated` + `set_config('request.jwt.claim.sub', ...)`
→ roda as asserções → `rollback;`. Isso é **Postgres remoto real testado
com claims de JWT simuladas — não é login real do Supabase Auth**
(nenhuma conta de Auth foi criada para este teste). O roteiro
reprodutível vive em `scripts/rls-persona-check.sql` (executado via
`npm run verify:rls` — `scripts/verify-rls-remote.mjs`).

28 asserções, cobrindo: isolamento gestor A × gestor B; vendedor vendo
só projetos em `draft` e sendo barrado de alterar `stage`; usuário sem
papel restrito à própria linha; administrador (não-owner) sendo barrado
de conceder/remover `owner` e de desativar o único `owner`; isolamento
entre organizações; `audit_logs` rejeitando ator nulo e ator forjado;
sessão sem `sub` válido não vendo nada; um usuário não autorizado não
avançando `manager_code_seq`/`project_code_seq`; código explícito
rejeitado; histórico append-only continuando protegido. Todas as 28
passaram na versão final; a primeira versão tinha 5 falhas reais (seções
12.2 e 12.5 acima), corrigidas antes de aplicar contra produção.

**Efeito colateral real e documentado, não escondido:** sequências do
Postgres não são revertidas por `ROLLBACK` mesmo quando a linha que as
usou é. Cada execução completa do teste de persona (fixtures de gestor A/
gestor B/projetos) consome alguns códigos reais permanentemente, mesmo
dentro de uma transação revertida — e as tentativas que falharam por
outro motivo antes de chegar ao `rollback;` durante o desenvolvimento
desta sessão (erros de permissão, recursão, o bug da seção 12.2) também
consumiram. `manager_code_seq` foi de `1` para `17`; `project_code_seq`
foi de `0` para `23`, só nesta sessão. Nenhum desses valores foi
atribuído a um gestor/projeto real (todas as linhas fixture foram
revertidas) — o custo é só o intervalo pulado, permanentemente, nunca
reutilizado. Não foi revertido via `setval()`: `AGENTS.md`/as instruções
desta sessão proíbem resetar uma sequência de produção, e a decisão de
aceitar esse custo ou revisá-lo fica com Caio. `npm run verify:rls`
sempre terá esse mesmo custo pequeno e conhecido a cada execução —
rode-o com moderação, não em loop.

## 13. Verificador de persona corrigido e fronteiras transacionais reais (Dia 5, Sessão 3)

A seção 12.6 acima descreveu um custo conhecido e aceito: cada execução
de `npm run verify:rls` consumia 2 códigos de gestor e 3 códigos de
projeto reais, mesmo revertendo toda fixture. Esta sessão corrigiu a
causa raiz, sem enfraquecer nenhuma política real:
`scripts/rls-persona-check.sql` agora desabilita só os dois triggers de
alocação de código (`trg_manager_profiles_assign_code`/
`trg_projects_assign_code`), só durante o insert das fixtures, com
`alter table ... disable/enable trigger <nome>` — nunca
`session_replication_role` (exigiria superuser e desabilitaria todo
trigger da sessão, não só os dois relevantes). Os triggers são
reabilitados antes de qualquer asserção de persona rodar, e a restauração
é confirmada lendo `pg_trigger.tgenabled` diretamente, não inferida do
comportamento dos testes. Resultado medido contra o projeto remoto real:
`manager_code_seq`/`project_code_seq` inalterados (17→17, 23→23) e zero
linha de fixture remanescente após o `rollback;`, em 37/37 asserções
passando — ver `docs/SUPABASE_REMOTE.md` seção 6 para o detalhe completo.

Duas novas funções `security invoker` em `public` (schema deliberado —
são a superfície real do Data API para este fluxo), criadas em
`supabase/migrations/20260812124559_create_project_workflow_functions.sql`:

- `create_client_project(p_company_name, p_company_segment,
p_decision_maker_name, p_decision_maker_contact) returns text` —
  empresa + decisor + projeto + evento de auditoria numa única transação;
  só aceita o fluxo "novo cliente" (Q-PRJ-01 em `docs/OPEN_QUESTIONS.md`
  registra a extensão não implementada). Restrito a
  owner/administrator/vendedor, mesma regra de
  `projects_insert_owner_admin_or_salesperson`.
- `transfer_project_manager(p_project_code, p_manager_code, p_reason)
returns void` — atribuição inicial e transferência (mesma operação,
  `project_assignments` é apensável e única desde o Dia 2 Sessão 1);
  bloqueia a linha do projeto e da atribuição atual (`select ... for
update`) para serializar transferências concorrentes; restrito a
  owner/administrator, mesma regra de
  `project_assignments_insert_owner_or_admin`/`_update_owner_or_admin`.

Ambas rodam como o chamador (`security invoker`, nunca `security
definer` — o mesmo raciocínio já registrado nas seções 12.2/12.4 sobre
por que `security definer` neutralizaria a própria checagem de
autorização) e continuam sob RLS normalmente; a checagem de papel dentro
de cada função é defesa em profundidade, nunca o único portão.

**Dois bugs reais encontrados testando contra o Postgres remoto real, não
hipotéticos:**

1. `authenticated` tinha `EXECUTE` em cada função de `private`
   individualmente (seção 12.1), mas nunca `USAGE` no schema `private`
   em si — suficiente para uma política/trigger já compilado chamar essas
   funções (resolvido por OID, não por nome), mas não para uma função
   `security invoker` nova resolver `private.current_app_user_id()` pela
   primeira vez como o próprio chamador. Corrigido por
   `supabase/migrations/20260812125155_grant_private_schema_usage_to_authenticated.sql`
   (`grant usage on schema private to authenticated` — não muda nada em
   `[api].schemas`, `private` continua inalcançável por RPC).
2. `prevent_code_update()` (Dia 2, Sessão 1), o trigger `BEFORE UPDATE`
   compartilhado por `manager_profiles`/`projects`, combinava a checagem
   de tabela e o acesso ao campo numa única expressão `AND` —
   `NEW.manager_code` era avaliado mesmo disparando sobre `projects`
   (que não tem essa coluna), porque Postgres não garante avaliação
   estritamente da esquerda para a direita em `AND`. Nunca havia sido
   pego porque todo `UPDATE` anterior em `projects` já esperava uma
   exceção por outro motivo. Corrigido em
   `supabase/migrations/20260812125330_fix_prevent_code_update_generic_trigger.sql`
   (`create or replace`, dois blocos `IF` aninhados em vez de uma
   condição combinada) e
   `20260812130837_pin_search_path_prevent_code_update.sql` (fixa
   `search_path`, achado novo do advisor causado pela primeira correção).

Nenhuma das duas correções altera uma política de RLS existente — ambas
fecham lacunas encontradas ao ligar, pela primeira vez, um caminho real
de aplicação (`create_client_project`/`transfer_project_manager`) às
camadas já existentes.

## 14. Tarefas: RLS, escopo e um bug crítico real corrigido (Dia 6, Sessão 1)

Duas novas funções auxiliares em `private`, mesmo padrão de
`current_user_can_access_project`/`current_user_can_manage_project`:
`current_user_can_access_task(id)`/`current_user_can_manage_task(id)`.
Owner/administrador veem/gerenciam qualquer tarefa da organização;
qualquer usuário vê/gerencia uma tarefa da qual é responsável ou criador
(independente de projeto); e vê/gerencia uma tarefa vinculada a um
projeto que já pode acessar/gerenciar (reaproveitando
`current_user_can_access_project`/`current_user_can_manage_project`, não
duplicando a lógica). `tasks_insert_scoped` exige `created_by =
current_app_user_id()` e, quando `project_id` não é nulo,
`current_user_can_manage_project(project_id)` — nunca aceita um projeto
fora do escopo do chamador. Nenhuma política de `DELETE` existe, e
`authenticated` nunca recebeu `GRANT DELETE` na tabela — apagar uma
tarefa falha na camada de permissão do Postgres, antes de RLS ser sequer
consultada.

### 14.1 Bug crítico real: `RETURNING` reavalia a política de `SELECT`, e essa reavaliação pode não ver a própria linha

Encontrado testando `create_task` contra o Postgres remoto real, ao
estender `scripts/rls-persona-check.sql` para tarefas — e reproduzido
depois, isolado, **também em `create_client_project` (Dia 5, Sessão 3, já
em produção)**. `INSERT ... RETURNING <col>` reavalia a política de
`SELECT` da tabela contra a linha recém-inserida (comportamento
documentado do Postgres). Onde essa política é uma comparação direta
contra colunas da própria linha (ex.: `organization_id = ...`), a
reavaliação funciona. Onde a política chama uma função que **relê a
mesma tabela pelo `id`** — exatamente o que
`current_user_can_access_project`/`current_user_can_access_task` fazem —
essa sub-consulta aninhada não enxergava a linha que o próprio `INSERT`
acabou de criar, mesmo a mesma linha sendo visível a qualquer instrução
separada e posterior na mesma transação. O erro genérico devolvido
(`new row violates row-level security policy`) não indica qual checagem
falhou, o que manteve o bug invisível até ser isolado com uma função
descartável fora de qualquer política real.

**Corrigido gerando o `id` explicitamente (`gen_random_uuid()`) antes do
`INSERT`, sem depender de `RETURNING`** em `create_client_project`,
`create_task` e `generate_task_occurrence` — ver
`supabase/migrations/20260812154843_fix_returning_rls_recheck_self_referential_policy.sql`
para as três funções corrigidas e o racional completo. Verificado por
reprodução isolada antes e depois da correção, dentro de transações
sempre revertidas, contra o projeto remoto real — não apenas assumido.
`companies`/`decision_makers` (também usadas por `create_client_project`)
não precisaram de correção: suas políticas de `SELECT` satisfazem o
chamador diretamente por papel (`current_user_is_owner_or_admin()`/
`current_user_has_role('salesperson')`), nunca por uma sub-consulta
autorreferencial.

**Custo real da verificação deste bug:** confirmar que
`create_client_project` funcionava de ponta a ponta depois da correção
exigiu uma chamada real (com o trigger de alocação de código ativo), que
consumiu um `project_code` real: `project_code_seq` avançou de `23` para
`24`. Não revertido via `setval()` — mesma regra de nunca resetar uma
sequência de produção. `manager_code_seq` não foi afetado.

### 14.2 Como foi validado

37 → 57 asserções em `npm run verify:rls` (as 28 originais da Sessão 2,
9 do fluxo de projetos da Sessão 3, 20 novas de tarefas/recorrência/
outbox desta sessão), todas passando, dentro de transações sempre
revertidas, com claims de JWT simuladas — não é login real. Confirmado:
nenhuma sequência avançou durante o próprio verificador, nenhuma fixture
de tarefa/regra/outbox permanece após o `rollback;`.

## 15. Provisionamento do Trello: modelo de autorização e um gap cross-organização corrigido (Dia 6, Sessão 2)

Toda RPC de provisionamento/sincronização do Trello
(`reserve_trello_board`, `finalize_trello_board_link`,
`mark_trello_board_link_status`, `reserve_task_trello_link`,
`finalize_task_trello_link`, `mark_task_trello_link_status`,
`claim_trello_outbox_batch`, `release_trello_outbox_claim`,
`finalize_trello_outbox_item`) chama
`private.require_trello_owner_or_admin()` logo no início — uma checagem
única e compartilhada, nunca duplicada inline, que restringe toda a
integração a proprietário/administrador. Isso é **mais restrito** que
`current_user_can_manage_project`/`current_user_can_manage_task`: um
gestor consegue gerenciar sua própria tarefa normalmente, mas não
consegue reservar, provisionar ou sincronizar nada relacionado ao Trello
para essa mesma tarefa — verificado explicitamente em
`scripts/rls-persona-check.sql` ("manager A NÃO consegue reservar quadro
do Trello mesmo para o próprio projeto" / "... card do Trello mesmo
podendo gerenciar a tarefa"). RLS continua sendo a barreira real e
independente por trás de cada RPC, não apenas a checagem em PL/pgSQL.

### 15.1 Gap real corrigido: `task_trello_links_update_scoped` nunca checava a organização da linha

A policy de `UPDATE` criada na Sessão 1
(`supabase/migrations/20260812151301_create_tasks_schema.sql`):

```sql
create policy task_trello_links_update_scoped
on task_trello_links
for update
to authenticated
using (private.current_user_is_owner_or_admin())
with check (private.current_user_is_owner_or_admin());
```

só checava se quem chamava era owner/admin **em algum lugar** — nunca se
a linha-alvo pertencia à organização de quem chamava.
`task_trello_links` não tem `organization_id` própria (só alcançável via
`task_id -> tasks.organization_id`), então essa policy sozinha permitiria
um owner/admin da organização B fazer `UPDATE` direto numa linha da
organização A (por exemplo, plantar um `external_card_id` falso),
contornando toda checagem feita dentro de `finalize_task_trello_link`/
`mark_task_trello_link_status` — RLS é a barreira independente,
exatamente por isso um buraco aqui importa mesmo com as RPCs corretas.

A política de `SELECT` da mesma tabela nunca teve esse problema —
`using (private.current_user_can_access_task(task_id))` já checa
`tasks.organization_id = private.current_organization_id()` internamente.

**Corrigido** em
`supabase/migrations/20260812204549_fix_task_trello_links_update_cross_org_scope.sql`
(a migração da Sessão 1 já aplicada não foi editada), recriando a policy
com o mesmo padrão já usado em `task_trello_outbox_update_scoped`:

```sql
using (
  private.current_user_is_owner_or_admin()
  and exists (
    select 1 from public.tasks
    where tasks.id = task_trello_links.task_id
      and tasks.organization_id = private.current_organization_id()
  )
)
```

### 15.2 Como foi validado

85 asserções em `npm run verify:rls` (as 57 anteriores + 28 novas desta
sessão), todas passando contra o projeto Supabase remoto real, dentro de
uma transação sempre revertida. Inclui um teste de regressão explícito
para o gap acima ("owner de outra organização NÃO consegue fazer UPDATE
direto em task_trello_links de outra org" — `GET DIAGNOSTICS ... =
ROW_COUNT`, 0 linhas afetadas) e cobertura para: idempotência de
`reserve_trello_board`/`reserve_task_trello_link`; rejeição do mesmo
`external_board_id` vinculado a dois contextos (índice único parcial);
`mark_*_status` rejeitando um estado fora de `error`/`ambiguous`; claim/
lease do outbox não sendo reivindicado duas vezes enquanto o lease não
expira; isolamento cross-organização de claim; `finalize_trello_outbox_item`
só aceitando o reivindicante atual; `release_trello_outbox_claim` idem.
Nenhuma sequência de código avançou durante o verificador; nenhuma
fixture de quadro/card/outbox permanece após o `rollback;`.

## 16. Reconciliação Trello, retry e reparo administrativo (Dia 6, Sessão 3)

A migração de reconciliação mantém o mesmo princípio da Sessão 2: todas
as RPCs novas são `security invoker`, têm `search_path` travado e chamam
`private.require_trello_owner_or_admin()` antes de escrever. Não há
`GRANT ALL`, nada é concedido a `anon`, e não foi introduzida service
role. `record_task_reconciliation_check`,
`repair_task_trello_link_mapping`, `force_claim_trello_outbox_item`,
`claim_trello_outbox_batch` e `finalize_trello_outbox_item` só podem
agir em linhas visíveis/pertencentes à organização do chamador.

O teste remoto de persona foi estendido para cobrir owner/admin
reconciliando/reparando, gestor/operacional/vendedor/roleless/anonymous
negados, isolamento cross-organização, metadata de retry não forjável
por `UPDATE` direto e auditoria append-only. A execução final contra o
Supabase real deve ser registrada na sessão; se o CLI não estiver
autenticado, isso fica como bloqueio e não pode ser reinterpretado como
passou.

## 17. Conexão OAuth com o Google Workspace (Dia 7, Sessão 1)

`supabase/migrations/20260817142759_add_google_workspace_connection.sql`
e `..._20260817154646_add_google_connection_credentials_public_wrapper.sql`
introduzem a primeira tabela do projeto que guarda um segredo
(`private.google_connection_credentials` — refresh token cifrado
AES-256-GCM, nunca texto puro) e o primeiro modelo de gestão **owner-only**
(diferente do padrão owner-ou-administrator usado pelo Trello e por todo
o resto do projeto):

- `public.google_connections` (metadados seguros): RLS habilitada,
  `SELECT` para `owner`/`administrator` da própria organização
  (`google_connections_select_owner_or_admin`), `INSERT`/`UPDATE` só para
  `owner` (`google_connections_insert_owner`/`google_connections_update_owner`)
  — nenhuma política de `DELETE`. Índice único parcial
  (`uq_google_connections_active_per_org`) garante uma única conexão
  ativa por organização diretamente no banco, não só por disciplina de
  aplicação.
- `private.google_connection_credentials` (envelope cifrado): RLS
  habilitada **sem nenhuma política**, e **nenhum `GRANT`** para
  `authenticated`/`anon` — nega tudo por padrão. O único acesso possível
  é através de três funções `security definer`
  (`upsert_google_credential_envelope`/`get_google_credential_envelope`/
  `clear_google_credential_envelope`), cada uma revalidando
  `private.current_user_is_owner()` e o `organization_id` da conexão por
  conta própria — nunca confiam que quem já chamou a função validou isso.
- `private.require_google_owner()` só aceita `owner`, nunca
  `administrator` — mais estrito que `private.require_trello_owner_or_admin()`.
  É o análogo de banco da primeira exceção deliberada na matriz de
  permissões da aplicação (`google.manage` só para `owner`,
  `docs/PERMISSIONS.md`).
- `public.get_google_connection_credentials` é um wrapper fino
  `security invoker`, necessário porque o Data API só alcança os schemas
  em `[api].schemas` (`public`/`graphql_public`) — o cliente Supabase JS
  do servidor nunca conseguiria chamar uma função de `private` diretamente
  (mesma regra já documentada na seção 12 para as demais funções
  privilegiadas). O wrapper não faz nenhuma checagem própria — só repassa
  para a função privilegiada real.

Validado contra o **Postgres remoto real** (`npm run verify:rls`, 34
asserções novas, total 119): owner e administrator da própria organização
veem os metadados; vendedor, gestor, operacional, usuário sem papel e
**owner de outra organização** não veem nada; administrator não consegue
fazer `UPDATE` direto nem ler o envelope cifrado, mesmo tendo
`google.view`; owner de outra organização não consegue inserir reivindicando
`organization_id` alheio, nem ler o envelope, nem chamar nenhum RPC de
gestão (`upsert_google_connection`/`disconnect_google_connection`/
`record_google_verification`) sobre a conexão de outra organização;
reautorizar atualiza a mesma linha lógica sem criar uma segunda conexão
ativa; desconectar apaga o envelope cifrado mas preserva a linha de
metadados e o histórico de auditoria; cada ação de gestão grava pelo
menos um evento em `audit_logs`. Nenhuma sequência de código (`manager_code_seq`/
`project_code_seq`) avançou; nenhuma fixture de conexão/credencial
permanece após o `rollback;` (`scripts/rls-persona-check-post.sql`).
`npm run verify:remote` também confirma que um cliente anônimo real
recebe erro de permissão (`42501`), não uma lista vazia, ao tentar ler
`public.google_connections`.

## 18. Mapeamento de pastas do Google Drive (Dia 7, Sessão 2)

`supabase/migrations/20260817175843_add_google_drive_folder_mapping.sql`
segue exatamente o mesmo modelo da seção 17: `public.google_drive_folders`
tem RLS habilitada, `SELECT` para `owner`/`administrator` da própria
organização, `INSERT`/`UPDATE` só para `owner`, nenhuma política de
`DELETE`. As três RPCs (`reserve_google_drive_folder`/
`finalize_google_drive_folder_attempt`/
`record_google_drive_folder_verification`) são `security invoker`,
`search_path` travado, e chamam `private.require_google_owner()` — a
mesma exceção owner-only já usada pela conexão.

**Bug real encontrado e corrigido durante a escrita dos testes de
persona desta sessão** (`DECISIONS.md`, antes de qualquer dado real
existir): a versão inicial de `reserve_google_drive_folder` gravava
`organization_id` sempre igual ao da organização de quem chama, mas
nunca validava que a conexão/pasta-mãe/projeto **referenciados**
pertenciam a essa mesma organização — um owner de outra organização
poderia gravar uma linha com `organization_id` correto (o dele) mas
apontando para recursos de uma organização alheia (mesma classe de risco
de `docs/THREAT_MODEL.md` T-15). Corrigido por migration aditiva
(`20260817182140_fix_drive_folder_reserve_connection_ownership.sql`) que
adiciona três checagens explícitas de posse antes de prosseguir — nunca
editando a migration original.

Validado contra o **Postgres remoto real** (`npm run verify:rls`, 20
asserções novas, total 139): owner e administrator da própria
organização veem os mapeamentos; vendedor, gestor, operacional, usuário
sem papel e owner de outra organização não veem nada; administrator não
consegue fazer `UPDATE` direto nem chamar nenhuma das três RPCs, mesmo
tendo `google.view`; owner de outra organização é rejeitado
especificamente ao tentar referenciar a **conexão**, a **pasta-mãe** ou
o **projeto** de `org1` via `reserve_google_drive_folder` (a regressão
direta do bug corrigido acima); repetir a reserva de uma pasta já
`active` devolve a mesma linha sem criar uma segunda raiz; `finalize`
rejeita um `operation_id` diferente do que reservou. Nenhuma sequência
de código avançou; nenhuma fixture de mapeamento de pasta permanece após
o `rollback;`. `npm run verify:remote` confirma que um cliente anônimo
real recebe erro de permissão (`42501`) ao tentar ler
`public.google_drive_folders`.

## 19. Mapeamento de formulários do Google Forms (Dia 7, Sessão 3)

`supabase/migrations/20260818182812_add_google_forms_onboarding.sql`
segue exatamente o mesmo modelo das seções 17-18:
`public.google_forms`/`public.google_form_items` têm RLS habilitada,
`SELECT` para `owner`/`administrator` da própria organização,
`INSERT`/`UPDATE` só para `owner`, nenhuma política de `DELETE`. As
quatro RPCs (`reserve_google_form`/`transition_google_form_state`/
`record_google_form_verification`/`upsert_google_form_item_mapping`) são
`security invoker`, `search_path` travado, e chamam
`private.require_google_owner()` — a mesma exceção owner-only já usada
pela conexão e pelas pastas. Diferente da seção 18, a correção de
isolamento cross-organização (validar que conexão/projeto/pasta de
destino referenciados pertencem à organização de quem chama) já nasce
aplicada em `reserve_google_form` desde a migration original desta
sessão, não como correção posterior.

Validado contra o **Postgres remoto real** (`npm run verify:rls`, 19
asserções novas, total 158): owner e administrator da própria
organização veem o mapeamento de formulário e seus itens; vendedor,
gestor, operacional, usuário sem papel e owner de outra organização não
veem nada; administrator não consegue fazer `UPDATE` direto nem chamar
nenhuma das quatro RPCs, mesmo tendo `google.view`; owner de outra
organização é rejeitado especificamente ao tentar referenciar a
**conexão** ou o **projeto** de `org1` via `reserve_google_form`; repetir
a reserva de um formulário já `active_unpublished` devolve a mesma linha
sem criar um segundo (nenhum segundo formulário de onboarding para o
mesmo projeto); repetir `upsert_google_form_item_mapping` com a mesma
`item_key` nunca duplica a linha do item (upsert real, não um segundo
`INSERT`). Nenhuma sequência de código avançou; nenhuma fixture de
formulário/item permanece após o `rollback;`.
