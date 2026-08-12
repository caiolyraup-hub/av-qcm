# TRELLO_INTEGRATION.md — Contrato de integração com o Trello

> Criado no Dia 6, Sessão 1. Documenta a pesquisa feita na documentação
> oficial da Atlassian/Trello antes de qualquer código de adaptador, e o
> contrato de dados preparado nesta sessão
> (`supabase/migrations/20260812151301_create_tasks_schema.sql`). **Nenhum
> quadro, lista ou card real foi criado nesta sessão** — isso é Dia 6,
> Sessão 2. Ver `docs/TASKS_AND_RECURRENCES.md` para o modelo de tarefas em
> si; este documento cobre só a projeção externa.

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
