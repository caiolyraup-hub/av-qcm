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
