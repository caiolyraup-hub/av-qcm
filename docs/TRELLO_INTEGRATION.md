# TRELLO_INTEGRATION.md — Contrato de integração com o Trello

> Criado no Dia 6, Sessão 1. Documenta a pesquisa feita na documentação
> oficial da Atlassian/Trello antes de qualquer código de adaptador, e o
> contrato de dados preparado nesta sessão
> (`supabase/migrations/20260812151301_create_tasks_schema.sql`). **Nenhum
> quadro, lista ou card real foi criado nesta sessão** — isso é Dia 6,
> Sessão 2. Ver `docs/TASKS_AND_RECURRENCES.md` para o modelo de tarefas em
> si; este documento cobre só a projeção externa.
>
> **Atualizado no Dia 6, Sessão 2 (2026-08-12)** — ver seção 8 para o que
> essa sessão implementou, verificou de novo na documentação oficial
> (re-checagem obrigatória antes de qualquer escrita real) e decidiu com
> Caio. As seções 1–7 abaixo são o registro original da Sessão 1 e não
> foram reescritas — onde uma decisão da Sessão 1 foi reavaliada, a seção 8
> diz isso explicitamente em vez de editar o texto original.

## 1. Princípio arquitetural

A AV é a fonte da verdade (`docs/DOMAIN.md`, `ARCHITECTURE.md`). O Trello é
sempre uma **projeção**: uma edição manual de card no Trello nunca
substitui silenciosamente o registro da AV — reconciliação (Dia 6, Sessão 3) sempre resolve a favor do banco da AV.

## 2. Pesquisa na documentação oficial

Consultado nesta sessão (2026-08-12), fontes oficiais Atlassian/Trello
apenas:

| Página                                                                                                            | O que foi extraído                                                                                  |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [Authorizing With Trello's REST API](https://developer.atlassian.com/cloud/trello/guides/rest-api/authorization/) | Fluxo de autorização, parâmetros, escopos, OAuth 1.0, recomendações de segurança de token           |
| [Rate Limits — Trello REST API](https://developer.atlassian.com/cloud/trello/guides/rest-api/rate-limits/)        | Limites exatos por chave/token, cabeçalhos de rate limit, ausência de orientação oficial de backoff |
| [The Trello REST API — visão geral](https://developer.atlassian.com/cloud/trello/rest/)                           | Estrutura geral da API                                                                              |
| [Trello REST API — grupo Members](https://developer.atlassian.com/cloud/trello/rest/api-group-members/)           | Endpoints de membro autenticado e quadros do membro                                                 |

### 2.1 Método de autenticação selecionado

A documentação oficial descreve dois caminhos:

1. **Fluxo interativo `/1/authorize`** (`response_type=token`, com
   `callback_method=fragment` ou `postMessage`) — pensado para um usuário
   autorizar um aplicativo terceiro pelo navegador.
2. **OAuth 1.0** (`OAuthGetRequestToken` → `OAuthAuthorizeToken` →
   `OAuthGetAccessToken`) — pensado para aplicações que precisam do fluxo
   de autorização completo, de novo por navegador.

**Decisão para este projeto:** nenhum dos dois se aplica bem — a AV não é
um aplicativo terceiro pedindo acesso a contas de terceiros; é uma
integração servidor-a-servidor com a **própria conta/workspace do Trello
da QCM**. O caminho correto, também documentado oficialmente, é gerar
manualmente um **par chave de API + token** (a chave via
`https://trello.com/apps/admin`, o token autorizando essa chave uma única
vez pelo próprio Caio, com `expiration=never` já que é uso interno de
longo prazo, não uma sessão de usuário). Nenhum código desta sessão
implementa o fluxo interativo `/1/authorize` nem OAuth 1.0 — isso seria
sobre-engenharia para um único workspace interno.

**Não verificado nesta sessão:** o processo exato de geração da chave/token
por Caio no painel do Trello não foi executado por este agente (nenhuma
credencial real foi criada) — apenas documentado a partir da fonte
oficial.

### 2.2 Escopos necessários

Documentados oficialmente: `read`, `write`, `account`. Para este MVP
(projetar tarefas como cards, nunca ler e-mail/perfil do membro):
`read,write` — nunca `account` (não precisamos de e-mail do membro nem de
marcar notificações). Não implementado nesta sessão; registrado para
quando o token for gerado.

### 2.3 Limites de taxa relevantes ao MVP

- 300 requisições / 10s por chave de API.
- 100 requisições / 10s por token.
- 100 requisições / 900s especificamente para `/1/members/`.
- Passar de 200 respostas `429` na mesma janela de 10s faz a chave inteira
  devolver `429` para o resto da janela.
- Cabeçalhos de resposta expõem o estado atual do limite
  (`x-rate-limit-api-token-remaining`, `x-rate-limit-api-key-remaining`,
  etc.) — a documentação oficial recomenda uso **proativo** desses
  cabeçalhos, não apenas reação a `429`, e recomenda usar os recursos
  aninhados da API (ex.: `/1/boards/{id}/cards`) em vez de N chamadas
  individuais, para reduzir o total de requisições.
- A documentação oficial **não** especifica um cabeçalho `Retry-After` nem
  uma estratégia de backoff — qualquer estratégia de espera exponencial
  usada no Dia 6, Sessão 2/3 será uma escolha de engenharia deste projeto,
  não uma exigência documentada pela Trello.

### 2.4 Classificação de erros e novas tentativas (para a Sessão 2/3 implementar)

Baseado nos cabeçalhos/limites documentados e no vocabulário já usado em
`docs/RISKS.md` R-14/R-13:

| Categoria                    | Sinal                               | Tratamento pretendido                                                                                                                                  |
| ---------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rate limit                   | HTTP 429                            | Adiar e tentar de novo mais tarde, respeitando os cabeçalhos de limite — nunca um loop sem limite (fora de escopo desta sessão implementar).           |
| Credencial inválida/revogada | HTTP 401                            | Marcar a integração como `error`, alertar, nunca tentar de novo automaticamente sem reconfiguração.                                                    |
| Quadro/lista ausente         | HTTP 404 num board/list id esperado | Marcar o mapeamento (`trello_board_links`) como `error`; card não é criado até o board ser reconfigurado.                                              |
| Erro transitório de rede/5xx | Falha de conexão, HTTP 5xx          | Candidato a nova tentativa limitada (retry com contagem, `task_trello_outbox.attempt_count`) — mecanismo de retry em si não implementado nesta sessão. |

`task_trello_outbox.last_error_category`/`task_trello_links.
last_error_category` (schema desta sessão) armazenam exatamente uma
dessas categorias — nunca a mensagem de erro bruta ou um payload sensível.

### 2.5 Premissas ainda não verificadas

- O comportamento exato de paginação em `/1/boards/{id}/cards` para
  quadros grandes não foi verificado (não relevante ainda — nenhum quadro
  real existe).
- O endpoint exato para "membro atualmente autenticado" não usa
  literalmente `/1/members/me` de forma explicitamente documentada na
  página consultada — o padrão observado é `/1/members/{id}` aceitando
  `"me"` como id; será confirmado empiricamente no Dia 6, Sessão 2 com uma
  chamada real.
- Webhooks do Trello (Dia 6, Sessão 3) não foram pesquisados nesta sessão
  — fora de escopo.

## 3. Contrato de dados preparado nesta sessão

Três tabelas novas (schema completo em
`supabase/migrations/20260812151301_create_tasks_schema.sql`), nenhuma
armazenando segredo:

### 3.1 `trello_board_links`

Mapeia um projeto (ou `project_id = null` para contexto de toda a
organização) a um quadro Trello. `status_list_map jsonb` guardará, quando
o quadro real existir, `{"pendente": "<id da lista>", "em_andamento":
"...", ...}` — o Dia 6, Sessão 2 decide o mecanismo exato de preenchimento.
Único por `(organization_id, project_id)` quando `project_id` não é nulo,
e único por `organization_id` quando é nulo (dois índices únicos parciais,
já que `NULL` nunca é igual a `NULL` para fins de unicidade simples).

### 3.2 `task_trello_links`

Mapeia uma tarefa da AV a um card do Trello. Único por `task_id` (no
máximo um mapeamento ativo por tarefa) e único por `(board_link_id,
external_card_id)` (nenhum card pode ser reclamado por duas tarefas no
mesmo quadro).

### 3.3 `task_trello_outbox`

Fila durável (outbox): um trigger (`trg_tasks_enqueue_trello_outbox`)
grava uma linha aqui sempre que uma tarefa é criada ou tem um campo
relevante alterado (status, responsável, título, prazo, arquivamento) — na
mesma transação da mutação da tarefa. Isso garante que uma tarefa
comitada na AV **nunca é perdida** só porque o Trello está indisponível no
momento: a linha de outbox existe independentemente de qualquer chamada de
rede ter acontecido. Nenhum processo consome esta fila nesta sessão — ela
só é populada, não drenada (Dia 6, Sessão 2/3 implementam o consumidor).

## 4. Estrutura padrão de quadro (aprovada por Caio nesta sessão)

As listas do quadro padrão espelham exatamente os quatro estados de tarefa
aprovados em `docs/TASKS_AND_RECURRENCES.md`, na mesma ordem:

1. **Pendente**
2. **Em andamento**
3. **Concluída**
4. **Cancelada**

Nenhuma lista adicional (backlog, aguardando cliente etc.) foi aprovada
nesta sessão — se uma sessão futura quiser propor uma estrutura mais rica,
isso exige nova aprovação explícita de Caio, não uma extensão silenciosa
desta lista. **Esta estrutura é documentada, não criada** — nenhuma
chamada à API do Trello foi feita para criar um quadro real.

## 5. Credenciais — regras que o Dia 6, Sessão 2 deve seguir

- `TRELLO_API_KEY`/`TRELLO_TOKEN` (nomes de variável reservados em
  `.env.example` nesta sessão, sem valor) vivem exclusivamente em
  `.env.local`, nunca em coluna de tabela, nunca em log, nunca commitados.
- Todo código que use essas variáveis fica em `src/server/` (ou
  equivalente server-only) — nunca importável por um Client Component.
- `trello_board_links`/`task_trello_links` armazenam apenas identificadores
  e URLs externas (metadado), nunca a chave/token.

## 6. Verificação de conexão somente leitura (opcional, esta sessão)

Se Caio configurar `TRELLO_API_KEY`/`TRELLO_TOKEN` localmente em
`.env.local`, `scripts/verify-trello-connection.mjs` (opcional, só roda se
as variáveis existirem) chama `GET /1/members/me` e `GET
/1/members/me/boards` — leitura pura, nunca cria, atualiza, arquiva ou
apaga quadro/lista/card. Ver `RUNBOOK.md` para como rodá-lo. Não faz parte
de `npm test` (não deve depender de rede/credencial).

## 7. Escopo explícito desta sessão vs. próximas

| Sessão                 | Responsabilidade                                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Dia 6, Sessão 1 (esta) | Modelo de tarefa, RLS, contrato de mapeamento/outbox, pesquisa de API, verificação opcional somente leitura.                      |
| Dia 6, Sessão 2        | Autenticação real validada, criação do quadro padrão real, projeção tarefa → card.                                                |
| Dia 6, Sessão 3        | Retries, reconciliação, estratégia de webhook/polling, prevenção de duplicidade em produção, validação operacional ponta a ponta. |

## 8. Dia 6, Sessão 2 — provisionamento real (código pronto, credenciais ainda não configuradas)

### 8.1 Re-checagem da documentação oficial (2026-08-12)

Antes de escrever `src/server/trello/adapter.ts`, esta sessão consultou de
novo a documentação oficial (mesma fonte da seção 2, acesso em
2026-08-12) para confirmar três pontos que a Sessão 1 não havia
verificado:

- **Autenticação via cabeçalho é oficialmente suportada** como alternativa
  aos parâmetros de query `?key=&token=`:
  `Authorization: OAuth oauth_consumer_key="{key}", oauth_token="{token}"`.
  **Decisão desta sessão:** usar sempre o cabeçalho, nunca a query string —
  assim nenhuma URL logada (erro, diagnóstico, cabeçalho de proxy) pode
  conter a credencial. `src/server/trello/adapter.ts` implementa só isso.
- **Valores aceitos para `expiration`:** `1hour`, `1day`, `30days`,
  `never` (confirmado na página de autorização). A Sessão 1 havia
  sugerido `never` sem checar as alternativas — ver seção 8.2 para a
  decisão final, tomada de novo com Caio nesta sessão, não herdada
  automaticamente.
- **Não existe identidade "só de API"/conta de serviço no Trello** —
  qualquer automação usa uma conta de membro comum (pessoal ou uma conta
  dedicada criada só para isso). Isso mudou a pergunta feita a Caio: não é
  "pessoal vs. automação técnica", é "sua conta pessoal vs. uma segunda
  conta Trello dedicada".
- Revogação: `https://trello.com/u/{username}/account` → **Applications**
  → **Revoke**, ou `DELETE /1/tokens/{token}`. Um token revogado devolve
  `401` (`"invalid token"`) — mesma categoria `unauthorized` que
  `src/server/trello/adapter.ts` já classifica.

### 8.2 Decisões de Caio (2026-08-12)

- **Validação do Dia 5:** Caio confirmou que testou o fluxo real de
  criação de projeto (login → `/app/clientes/novo` → cliente real →
  `/app/clientes` → Cliente 360 → `/app/carteira`) e que funcionou. Gate
  obrigatório desta sessão liberado — registrado aqui porque a Sessão 1
  havia fechado sem essa confirmação.
- **Tipo de conta:** Caio decidiu usar **sua conta pessoal** do Trello, não
  uma conta dedicada de automação. **Risco registrado:** o token terá o
  mesmo alcance da conta pessoal de Caio em qualquer workspace que ela
  acesse, não só o da QCM — se o token vazar, o procedimento de reação é
  revogá-lo imediatamente em
  `https://trello.com/u/{username}/account` → **Applications** → **Revoke**
  (ou `DELETE /1/tokens/{token}`), gerar um novo, e atualizar
  `TRELLO_TOKEN` em `.env.local` — a AV nunca reage sozinha a isso, é
  sempre uma ação manual de Caio.
- **Expiração do token:** Caio escolheu **`never`** (nunca expira), depois
  de ver as quatro opções oficiais atuais (`1hour`/`1day`/`30days`/`never`)
  — não foi uma preservação automática da sugestão da Sessão 1. **Risco
  registrado:** um token que nunca expira nunca força uma rotação — a
  única forma de invalidá-lo é a revogação manual acima. Nenhuma rotação
  automática está implementada ou planejada nesta sessão.
- **Credenciais em `.env.local`:** ainda **não configuradas** no momento em
  que esta sessão terminou o código — ver seção 8.6.

### 8.3 Contrato de campos do card (implementado, aguardando validação com dado real)

`src/server/trello/provisioning.ts` (`buildCardDescription`,
`syncTaskToCard`) envia, no máximo:

- Título da tarefa → nome do card.
- Estado atual da tarefa → lista de destino (mapeamento 1:1 com
  `status_list_map`, nunca uma lista fora das quatro aprovadas na seção 4).
- Código do projeto (`projects.project_code`), se a tarefa estiver
  vinculada a um projeto — nunca o nome da empresa nem dados do decisor.
- Prazo (`due`), conforme a política da seção 8.4.
- Marcador de sincronização não secreto (`task_trello_links.sync_marker`,
  ex. `av-task:<uuid>`) — embutido na descrição do card, único propósito é
  reencontrar o card depois de uma falha parcial.

**Não enviado por padrão:** descrição em texto livre da tarefa. Só é
incluída se `TRELLO_SYNC_TASK_DESCRIPTION=true` em `.env.local`
(`isCardDescriptionSyncApproved()`) — que continua `false` até Caio
aprovar explicitamente enviar texto livre para um serviço externo.

### 8.4 Prazo de tarefa sem horário definido

`TRELLO_DATE_ONLY_DUE_POLICY` (`.env.example`) controla o que acontece
quando uma tarefa tem `due_date` mas não `due_time`:

| Valor                     | Comportamento                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| _(vazio/outro)_ ou `none` | **Padrão.** Nenhum prazo é enviado ao Trello até a tarefa ter um horário.                  |
| `end_of_day`              | 23:59 em `America/Maceio`, convertido para UTC.                                            |
| `fixed_hour`              | Hora fixa configurável via `TRELLO_DATE_ONLY_FIXED_HOUR` (padrão 9h), em `America/Maceio`. |

**Ainda não decidido com Caio nesta sessão** (fica para quando a primeira
tarefa real for selecionada, seção 8.6) — o código nunca inventa um
horário: enquanto a variável não for definida, nenhuma tarefa só-com-data
recebe prazo no Trello. A hora sempre é calculada em `America/Maceio` via
`Intl.DateTimeFormat` (nunca fuso do servidor) — ver `computeCardDueIso`.

### 8.5 Convenção de nome de quadro (proposta, não aprovada)

Proposta apresentada na UI (`/app/configuracoes/trello`) como sugestão de
placeholder, não uma regra fixa no código:
`QCM — <Empresa> — <Código do projeto>`. Caio digita o nome final no
formulário de provisionamento; a única validação automática é: 3–100
caracteres, sem `@` nem sequência de 6+ dígitos (heurística conservadora
contra colar e-mail/telefone/documento sem querer).

### 8.6 Estado no fim da Sessão 2

- Migração `20260812200907_extend_trello_provisioning_schema.sql` +
  `20260812201516_...` (correção de coluna ambígua) +
  `20260812201740_...` (grant/policy de UPDATE faltando em
  `task_trello_outbox`) aplicadas e verificadas no projeto remoto real.
- **Gap de segurança real encontrado e corrigido nesta sessão** (não
  estava relacionado ao provisionamento em si, mas foi descoberto ao
  estender `task_trello_links`):
  `20260812204549_fix_task_trello_links_update_cross_org_scope.sql`. A
  policy `task_trello_links_update_scoped` da Sessão 1 checava só
  "o usuário é owner/admin em algum lugar", nunca se a linha pertencia à
  organização de quem chamava — um owner da organização B conseguiria
  fazer `UPDATE` direto numa linha `task_trello_links` da organização A
  (plantar um `external_card_id` falso, por exemplo), sem passar por
  nenhuma das RPCs. Corrigido para exigir também
  `tasks.organization_id = private.current_organization_id()`, mesmo
  padrão já usado em `task_trello_outbox_update_scoped`. Verificado por um
  teste de regressão explícito em `scripts/rls-persona-check.sql`
  ("owner de outra organização NÃO consegue fazer UPDATE direto em
  task_trello_links de outra org") — 85/85 asserções passando contra o
  banco remoto real, sequências de código inalteradas, zero fixture
  remanescente após o rollback.
- `src/server/trello/adapter.ts`, `config.ts`, `errors.ts`, `status.ts`,
  `queries.ts`, `provisioning.ts`, `actions.ts` implementados, com
  cobertura Vitest mockada (`tests/trello-adapter.test.ts`,
  `tests/trello-provisioning.test.ts`) — nenhuma chamada de rede real.
- `/app/configuracoes/trello` implementada: estado de conexão ao vivo,
  lista de quadros vinculados, formulário de provisionamento (com
  confirmação explícita), seleção de uma tarefa para projeção (com
  confirmação explícita), fila de sincronização pendente e botão de
  sincronização manual (lote de até 5 itens).
- **`TRELLO_API_KEY`/`TRELLO_TOKEN` ainda não configurados por Caio** — ver
  seção 8.2. Por causa disso, **nada desta lista foi exercitado contra o
  Trello real nesta sessão**: nenhum quadro, lista ou card real existe.
  `npm run verify:trello` e a tela `/app/configuracoes/trello` mostram
  honestamente "não configurado" enquanto isso for verdade — nenhum texto
  do produto afirma uma conexão que não existe.
- Próximo passo, assim que Caio configurar as duas variáveis em
  `.env.local`: rodar a verificação real de leitura, depois apresentar de
  novo a confirmação de mutação (workspace, quadro, listas) antes de
  qualquer escrita real — nenhuma etapa disso é automática.

## 9. Dia 6, Sessão 3 — reconciliação, drift e saúde

### 9.1 Validação manual atrasada da Sessão 2

Depois do commit `62810cee0611f39232bdbf5b2018c46b07b03c9d`, Caio
configurou localmente as credenciais reais do Trello e executou a
validação manual. Essa evidência aconteceu **após** o commit da Sessão 2;
portanto a Sessão 2 não deve ser reescrita como se já tivesse feito essa
validação real antes do commit.

Caio confirmou: credenciais aceitas; workspace pretendido selecionado; um
único board real provisionado; quatro listas criadas na ordem `Pendente`,
`Em andamento`, `Concluída`, `Cancelada`; uma tarefa real selecionada
virou exatamente um card; sincronização repetida não duplicou card; uma
mudança de estado na AV moveu o mesmo card. Nenhum segredo foi registrado.

### 9.2 Contrato de propriedade de campos

A AV controla: título do card derivado do título da tarefa; lista derivada
do estado da tarefa; prazo conforme `TRELLO_DATE_ONLY_DUE_POLICY`; estado
aberto/arquivado conforme `tasks.archived_at`; marcador AV não secreto;
código de projeto aprovado; descrição da tarefa somente quando
`TRELLO_SYNC_TASK_DESCRIPTION=true`.

O Trello preserva dados colaborativos que a AV não sincroniza: comentários,
anexos, checklists, labels, membros, votos e histórico de atividade. Esses
campos não geram drift e a reconciliação não os apaga.

Quando `TRELLO_SYNC_TASK_DESCRIPTION=false`, a AV não envia descrição
privada da tarefa. A descrição do card passa a ter uma seção AV delimitada;
texto manual acima do delimitador é preservado sempre que possível. A AV
restaura o marcador dentro da seção AV sem apagar notas arbitrárias do
Trello.

### 9.3 Taxonomia de reconciliação

Status usados pela prévia: `in_sync`, `pending_sync`, `drift_detected`,
`retryable_failure`, `auth_failure`, `card_missing`,
`card_stale_mapping`, `card_ambiguous`, `board_missing_or_closed`,
`list_missing_or_closed`, `credentials_not_configured` e
`invalid_response`.

Drift gerenciado: título divergente, lista divergente, prazo divergente,
card arquivado quando deveria estar aberto, card aberto quando deveria
estar arquivado e marcador AV ausente. Campos colaborativos Trello-only
não entram na comparação.

### 9.4 Comportamento de recuperação

A prévia é sempre o primeiro passo e não muta o Trello. Aplicar correção
exige confirmação explícita e atualiza apenas o card existente; não cria
substituto e não adota outro ID.

Se o `external_card_id` salvo não resolve, a AV busca o marcador no board,
incluindo cards arquivados. Se exatamente um card é encontrado, a UI
propõe reparar o mapeamento; a adoção do novo ID exige confirmação e gera
auditoria (`trello_card_mapping_repaired`). Se nenhum card é encontrado, a
AV marca missing e oferece ação separada de recriar card. Antes de criar,
a ação busca novamente pelo marcador. Se há múltiplos cards com o marcador,
a AV marca ambíguo e não move, arquiva, atualiza, cria nem apaga nada.

Board ausente/fechado ou lista obrigatória ausente/fechada bloqueia a
sincronização comum. A reconciliação não cria segundo board nem recria
listas automaticamente.

### 9.5 Retry e outbox

Política conservadora proposta nesta sessão: máximo de 3 tentativas para
falhas retryable (`network`, `timeout`, HTTP 429, HTTP 5xx), backoff
persistido em `task_trello_outbox.next_eligible_retry_at`, sem sleep longo
dentro de Server Action, sem worker e sem loop infinito. `Tentar agora`
continua ação manual owner/admin. Esta política só deve ser descrita como
decisão fechada depois da confirmação explícita de Caio.

Falhas não retryable não voltam ao loop: 400/validação, 401/403,
credenciais ausentes, board/list missing, marcador ambíguo, resposta
inválida, negação de RLS ou cross-org.

O claim manual agora coalesce eventos por tarefa: uma tarefa com lease
`processing` válido não é reivindicada por outro consumidor; leases
expirados podem ser reaproveitados; o processamento sempre relê a tarefa
atual da AV, nunca um payload antigo da outbox; só linhas reivindicadas
naquele lote são finalizadas.

### 9.6 Interface de saúde

`/app/configuracoes/trello` mostra conexão, identidade Trello autenticada
sem segredo, boards vinculados, contagem de cards vinculados, fila
pendente, itens aguardando retry, bloqueados/ambíguos, última
reconciliação e última sincronização bem-sucedida. A página declara que a
AV é fonte da verdade, que não há sincronização automática de fundo e que
webhooks Trello não estão ativos.

Cada card vinculado tem uma subpágina de reconciliação em
`/app/configuracoes/trello/tarefas/[taskId]`, com prévia somente leitura,
aplicação confirmada de drift, reparo confirmado de mapeamento stale e
recriação confirmada de card missing.

### 9.7 Documentação oficial consultada em 2026-08-12

Fontes oficiais Atlassian/Trello verificadas nesta sessão:

- Webhooks: `https://developer.atlassian.com/cloud/trello/guides/rest-api/webhooks/`.
  Registro exige callback público válido; Trello envia `HEAD` e espera
  HTTP 200; assinatura `X-Trello-Webhook` usa HMAC-SHA1 sobre corpo bruto
  - callback URL exata; `X-Trello-Client-Identifier` pode ser usado
    futuramente para prevenção de loop.
- Rate limits: `https://developer.atlassian.com/cloud/trello/guides/rest-api/rate-limits/`.
  Limites documentados: 300 requests/10s por API key, 100 requests/10s
  por token, limite especial para `/1/members`; Trello retorna 429 e
  headers de rate limit com intervalo, máximo e restante.
- Cards API: `https://developer.atlassian.com/cloud/trello/rest/api-group-cards/`.
  `POST /cards` cria card; `GET /cards/{id}` lê card; `PUT /cards/{id}`
  atualiza campos como `name`, `desc`, `closed`, `idList` e `due`.

Como não há deploy público nesta sessão, nenhum webhook foi registrado,
nenhum callback falso foi criado, nenhum tunnel foi aberto e nenhum
segredo de application/webhook foi adicionado. A estratégia MVP honesta é
pull manual por reconciliação.
