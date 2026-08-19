# GOOGLE_FORMS.md — Fundação segura de provisionamento de Google Forms

> Criado no Dia 7, Sessão 3. Esta sessão entrega a **fundação segura** de
> provisionamento de exatamente um Google Form de onboarding, não
> publicado, por projeto real — reaproveitando a árvore de pastas do
> Google Drive já provisionada na Sessão 2 (`docs/GOOGLE_DRIVE.md`) e a
> conexão OAuth já fundada na Sessão 1 (`docs/GOOGLE_WORKSPACE.md`).
> Nenhuma resposta é coletada, nenhum compartilhamento é configurado,
> nenhuma Planilha é vinculada. O estado real de ativação (projeto real,
> Google Cloud, conta autorizada, criação real do formulário) está
> documentado no relatório final da sessão — este arquivo descreve a
> fundação implementada, não presume que a ativação real aconteceu.

## 1. Base oficial da API (documentação consultada em 2026-08-19)

- [Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2) —
  mesmo fluxo de servidor web já usado desde a Sessão 1, nenhuma mudança.
- [Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) —
  reconfirma `drive.file` como escopo de arquivo restrito (a aplicação só
  acessa recursos que ela mesma criou ou que foram explicitamente
  disponibilizados a ela — nunca acesso geral ao Drive da conta).
- [Google Forms API overview](https://developers.google.com/workspace/forms/api/guides) —
  visão geral confirmando `forms.create`, `forms.batchUpdate` e
  `forms.get` como os três métodos usados nesta sessão.
- [Create a form](https://developers.google.com/workspace/forms/api/guides/create-form-quiz) —
  confirma que o payload inicial de `forms.create` aceita só
  `info.title`/`info.documentTitle`; perguntas e configurações são
  adicionadas depois, só via `batchUpdate`. **Atenção:** o exemplo de
  código dessa página usa o escopo amplo `https://www.googleapis.com/auth/drive`
  por conveniência — não é o escopo mínimo real (ver seção 2).
- [forms.create reference](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/create),
  [forms.batchUpdate reference](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/batchUpdate),
  [forms.get reference](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/get) —
  **fonte real da decisão de escopo** (seção 2): a seção "Authorization
  scopes" de cada página de referência (não o exemplo da página de guia)
  lista os escopos aceitos.
- [Publish and manage responders](https://developers.google.com/workspace/forms/api/guides/publish-form) —
  confirma `publishSettings.isPublished` e `publishSettings.isAcceptingResponses`
  como os dois campos que controlam o estado de publicação; a partir de
  30/06/2026, formulários criados pela API já nascem não publicados por
  padrão — esta sessão passa `unpublished=true` explicitamente mesmo
  assim (defesa em profundidade, nunca depende só do comportamento
  padrão do Google). Detecção de drift usa `isPublished` (seção 8) — o
  sinal direto de "está acessível a um respondente"; `isAcceptingResponses`
  não é verificado separadamente nesta sessão (nenhuma resposta é
  coletada de qualquer forma, então a distinção não afeta o escopo desta
  fundação).
- [Drive files.update](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update) —
  `addParents`/`removeParents` para mover (um arquivo do Drive só tem um
  pai); usado aqui para mover o Form recém-criado para "01 — Onboarding"
  e, na mesma chamada, renomear e gravar `appProperties`.
- [Search Drive files](https://developers.google.com/workspace/drive/api/guides/search-files) —
  mesma sintaxe de busca por marcador já usada no Drive (Sessão 2),
  reaproveitada aqui como único caminho de recuperação de uma criação
  ambígua (seção 5) — Forms não tem o equivalente de `files.generateIds`.
- [Drive uploads and pre-generated ID limitations](https://developers.google.com/workspace/drive/api/guides/manage-uploads) —
  confirma que arquivos do Google Workspace (Docs, Sheets, **Forms**)
  não suportam a estratégia de ID pré-gerado usada para pastas — a
  diferença estrutural central desta sessão em relação à Sessão 2
  (seção 5).
- [Handle Drive API errors](https://developers.google.com/workspace/drive/api/guides/handle-errors) —
  mesma orientação de retry (429/5xx com backoff exponencial) já seguida
  desde a Sessão 2, aplicada só às chamadas de leitura desta sessão.
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) /
  [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api) —
  mesmo modelo seguido desde o Dia 2.

## 2. Por que `drive.file` continua suficiente (nenhum escopo novo)

A decisão de escopo desta sessão foi verificada contra as páginas de
**referência** de cada método (não contra o exemplo de código das
páginas de guia, que usa o escopo amplo `drive` por conveniência — ver
seção 1). A seção "Authorization scopes" de cada referência confirma:

| Método              | Escopos aceitos (oficial)                                                    |
| ------------------- | ---------------------------------------------------------------------------- |
| `forms.create`      | `drive`, `drive.file`, `forms.body`                                          |
| `forms.batchUpdate` | `drive`, `drive.file`, `forms.body`                                          |
| `forms.get`         | `drive`, `drive.file`, `drive.readonly`, `forms.body`, `forms.body.readonly` |

`drive.file` está listado como válido nos três. Portanto:

- o escopo concedido permanece exatamente
  `https://www.googleapis.com/auth/drive.file` — o mesmo já concedido
  desde o Dia 7, Sessão 1;
- esta sessão **não adiciona** `forms.body`, `forms.body.readonly`,
  `forms.responses.readonly`, nem o escopo amplo `drive`/`drive.readonly`;
- **não é implementada autorização incremental** (uma segunda chamada de
  `authorize` pedindo mais escopo além do já concedido);
- a validação de escopo concedido (`checkGrantedScopes`,
  `src/server/google/oauthClient.ts`, Sessão 1) nunca é enfraquecida ou
  contornada pelo código desta sessão — `tests/google-forms-oauth-scope.test.ts`
  prova isso por ausência real no código-fonte, não por asserção de
  formatação.

`drive.file` é um escopo **restrito por arquivo**: a aplicação só acessa
recursos que ela mesma criou (como o Form criado por `forms.create` nesta
sessão) ou que foram explicitamente disponibilizados a ela — nunca acesso
geral ao Drive da conta conectada. Nenhuma documentação oficial
inspecionada nesta sessão contradiz a decisão de escopo já tomada — se
isso mudar numa sessão futura, a mudança de escopo exige nova decisão
explícita com Caio, nunca uma alteração silenciosa.

## 3. O que esta sessão provisiona

Exatamente **um** recurso real por projeto: um Google Form de onboarding,
**não publicado**, movido para a pasta `01 — Onboarding` já provisionada
pela Sessão 2. Nenhuma segunda pasta, nenhum outro arquivo.

- **Template aprovado:** `client_onboarding`, versão 1 — 5 seções, 19
  perguntas, derivado do subconjunto respondível-pelo-cliente do
  contrato de 26 campos já aprovado em `DATA_MODEL.md` ("Onboarding
  completo"). Os 7 campos internos/de processo (código do projeto, prazo
  interno, responsável interno, reunião realizada, transcrição ingerida,
  decisões processadas, confirmação do gestor) **nunca** são perguntados
  ao cliente — continuam em `onboarding_records`, preenchidos pelo
  gestor dentro da AV. Conteúdo completo, único lugar de origem:
  `src/server/google/formsStructure.ts`.
- **Aviso de privacidade e minimização de dados** (obrigatório, mesmo
  texto usado na descrição real do Form e na prévia da AV):

  > "Este formulário reúne as informações operacionais necessárias para
  > o onboarding do seu projeto com a QCM Digital. As respostas são
  > usadas internamente pela nossa equipe para planejar e executar as
  > campanhas. Por segurança, não inclua senhas, tokens, dados bancários
  > ou outras credenciais neste formulário — se for necessário
  > compartilhar acessos, nossa equipe indicará o canal seguro
  > apropriado. Evite incluir informações sensíveis que não sejam
  > necessárias para a prestação do serviço. Este formulário está sendo
  > criado inicialmente em estado de validação, sem coleta de respostas
  > habilitada."

- **Nomenclatura aprovada** (`src/server/google/formsStructure.ts`):
  - Título visível do Form: `Onboarding QCM — [código do projeto] — [nome da empresa]`.
  - Nome final do arquivo no Drive: `[código do projeto] — [nome da empresa] — Onboarding`.
  - Nome temporário único usado em `forms.create` (antes da renomeação
    final): `AV QCM — provisório — [marcador opaco]`.
  - Normalização: remove caracteres de controle, colapsa espaços
    repetidos, nunca vazio, comprimento máximo de 200 caracteres, preserva
    acentos, nunca inclui UUID interno, credencial ou e-mail.
- **Projeto real selecionado nesta sessão / Form realmente criado:** ver
  relatório final da sessão — depende de OAuth configurado, conta
  autorizada e projeto real já existente, nenhum dos quais estava
  presente no início desta sessão (Sessão 2 confirmou: OAuth não
  configurado, nenhum projeto real, nenhuma conta autorizada).

## 4. Modelo de dados — `public.google_forms` e `public.google_form_items`

Ver `DATA_MODEL.md` para o detalhe completo de colunas. Resumo funcional:

- **`google_forms`**: uma **linha lógica por projeto** (vaga única de
  onboarding, `unique (project_id, form_kind)`, índice **não parcial** —
  diferente de `google_connections`, não existe aqui um estado
  equivalente a "disconnected" que libere a vaga para reuso).
  Reprovisionar nunca cria uma segunda linha.
- **Máquina de estados** (`provisioning_state`): `reserved` → `creating`
  → `created_unverified` → `configuring` → `moving` →
  `active_unpublished`, com saídas para `error`, `ambiguous` (criação ou
  conteúdo ambíguo — resolução manual), `drifted` (verificação encontrou
  diferença), `missing` (existia e sumiu) e `archived` (reservado para
  decisão futura de retenção, não usado nesta sessão).
- **`publish_state`**: sempre `unpublished` nesta sessão — nenhum código
  publica um Form; a coluna existe só para detectar drift caso um humano
  publique manualmente pelo Google Forms.
- **`google_form_items`**: mapeamento estável entre a **chave interna do
  template** (`item_key`, nunca o título visível da pergunta) e os IDs
  reais devolvidos pelo Google (`external_item_id`,
  `external_question_id`) em `forms.batchUpdate`. Único por
  `(google_form_mapping_id, item_key)` — repetir a persistência do mesmo
  item nunca duplica a linha (`upsert_google_form_item_mapping`,
  `on conflict`).
- **Nome não é identidade**, mesmo princípio do Drive: a identidade real
  é `external_form_id`/`external_drive_file_id` mais o
  `application_marker` opaco gravado em `appProperties`
  (`avQcmFormMarker`) — um Form criado manualmente com o mesmo nome
  nunca é adotado silenciosamente.
- **`application_marker`**: valor aleatório opaco (`av-qcm-forms:<uuid>`),
  nunca contém nome de cliente ou dado sensível.

## 5. Por que Forms não reaproveita a idempotência por ID pré-gerado do Drive

A Sessão 2 usa `files.generateIds` para obter um ID **antes** de
`files.create`, o que torna repetir `files.create` seguro (o mesmo ID é
reaproveitado numa nova tentativa, nunca gerando uma segunda pasta).
Arquivos do Google Workspace — Docs, Sheets e **Forms** — não suportam
essa estratégia
([Drive uploads and pre-generated ID limitations](https://developers.google.com/workspace/drive/api/guides/manage-uploads)):
`forms.create` sempre devolve um `formId` novo do lado do Google, sem
nenhum parâmetro que aceite um ID controlado pela aplicação.

Por isso, o desenho de recuperação para Forms depende inteiramente do
**nome temporário único do documento** (embutido no marcador opaco) e da
**busca por `appProperties`** — nunca de um ID já conhecido de antemão
(seção 6).

## 6. Idempotência e recuperação

Fluxo (`src/server/google/formsProvisioning.ts`, mais granular que a
saga de pastas — três chamadas reais distintas, cada uma retomável
separadamente):

1. `reserve_google_form` (RPC) localiza a linha lógica existente pelo
   projeto antes de decidir criar — se já `active_unpublished`, devolve
   direto, nenhuma chamada ao Google. Valida, na mesma checagem, que
   conexão/projeto/pasta de destino pertencem à organização de quem
   chama e que a pasta é `01 — Onboarding` já `active` (a correção de
   isolamento cross-organização encontrada na Sessão 2 já nasce aplicada
   aqui, não como correção posterior).
2. Se a reserva já tem `external_form_id` (retomada de uma tentativa
   anterior), `forms.create` **nunca** é chamado de novo.
3. Caso contrário, `forms.create` é chamado **exatamente uma vez** com
   `unpublished=true`, só título e nome temporário do documento — nenhuma
   pergunta, nenhuma configuração de resposta no payload inicial.
4. Se a chamada falhar de forma ambígua (timeout, erro de rede — pode ou
   não ter chegado ao Google): busca no Drive por `appProperties` com o
   marcador único desta reserva, restrito a `mimeType` de Form e
   `trashed=false`.
   - **Nenhum candidato encontrado:** operação permanece `ambiguous`,
     reconciliação manual/futura necessária — **nunca** cria um segundo
     Form "para garantir".
   - **Exatamente um candidato:** verificado via `forms.get`, o ID é
     anexado à reserva e o fluxo continua normalmente.
   - **Mais de um candidato (marcador duplicado):** operação fica
     `ambiguous` com categoria `duplicate_marker`; nenhum dos dois é
     apagado; decisão fica com Caio.
5. Drive `files.update` move (para `01 — Onboarding`, `addParents`/
   `removeParents` numa única chamada — um arquivo só tem um pai),
   renomeia para o nome final aprovado e grava `appProperties`
   (`avQcmFormMarker`, `avQcmFormKind`, `avQcmTemplateKey`,
   `avQcmTemplateVersion`) — sempre numa única chamada, nunca chamadas
   separadas de mover/renomear.
6. `forms.get` verifica o conteúdo atual antes de `batchUpdate`:
   - **0 itens:** `batchUpdate` aplica a descrição + todas as seções e
     perguntas aprovadas, numa única requisição ordenada
     (`requiredRevisionId` quando conhecido, para rejeitar uma escrita
     obsoleta em vez de reaplicar silenciosamente sobre um batch já
     aplicado).
   - **Contagem de itens igual ao template completo:** uma tentativa
     anterior de `batchUpdate` teve a resposta perdida, mas o conteúdo já
     foi aplicado — os mapeamentos são reconciliados a partir do que já
     existe, **nunca** reenviando o conjunto de perguntas de novo.
   - **Contagem parcial/conflitante:** fica bloqueado como `conflict`
     (mapeado para o estado `ambiguous`) — nunca sobrescrito
     automaticamente.
7. Finaliza como `active_unpublished`, grava auditoria (só na transição
   terminal, sem segredo em `new_value`).
8. Repetir o provisionamento é sempre seguro: um Form já
   `active_unpublished` é devolvido como está.

## 7. Limites de retry

Só para leitura (`forms.get`, Drive `files.get`) — `withFormsRetry`
(`src/server/google/formsAdapter.ts`): no máximo 3 tentativas, backoff
exponencial com jitter, nunca loop infinito. `forms.create`,
`forms.batchUpdate` e Drive `files.update` **nunca** são repetidos
automaticamente (seção 6) — uma mutação ambígua sempre passa por
reconciliação explícita, nunca por retry cego. A checagem de drift
(seção 8) chama `forms.get`/`files.get` uma única vez por verificação e
classifica a falha diretamente como `error` — uma falha transitória ali
é resolvida rodando `npm run verify:forms` de novo, não por retry interno
(mantém a checagem de drift simples e previsível,
`tests/google-forms-drift.test.ts`).

## 8. Detecção de drift (somente leitura)

`src/server/google/formsDrift.ts` — para cada mapeamento não arquivado,
compara com o Google real (`forms.get` + Drive `files.get`) e registra:
`in_sync`, `drift_detected` (com a lista exata de diferenças —
`wrong_mime_type`, `marker_mismatch`, `wrong_parent`,
`unexpected_drive_file_name`, `unexpected_title`,
`unexpectedly_published`), `missing` (Form ou arquivo do Drive não
encontrado, ou na lixeira) ou `error`. **Nunca corrige
automaticamente** — renomear, mover, republicar, despublicar, recriar ou
reescrever perguntas são sempre decisões humanas futuras.

## 9. `npm run verify:forms`

Somente leitura contra o Google real. Confirma identidade/escopo
(reaproveitando `verify:google`), carrega os Forms mapeados, busca só
metadados/conteúdo mapeado (nunca resposta), verifica ID, template,
digest, título, nome de documento, `mimeType`, pai, marcador, lixeira,
estado de publicação, estrutura de seções/perguntas e mapeamentos de
item/pergunta. Relata contagens seguras, detecta ambiguidade e drift.
Quando `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` não estão configurados,
reporta isso honestamente (não é falha) — mesmo comportamento de
`verify:google`/`verify:drive`.

## 10. O que ainda não existe (respostas, publicação, etc.)

- **Nenhuma coleta de resposta.** O Form é criado e permanece não
  publicado; nenhum código chama `setPublishSettings`,
  `forms.responses.list`, nem qualquer variação de ingestão de resposta.
- Nenhuma configuração de e-mail do respondente, recibo de resposta,
  edição de resposta pelo respondente, pergunta de upload de arquivo,
  restrição de responder, Planilha vinculada, quiz.
- Nenhum compartilhamento — a API de Permissions do Drive nunca é
  chamada; nenhum Shared Drive.
- Nenhum watch do Forms, Pub/Sub, webhook, Apps Script, service account,
  domain-wide delegation, worker, cron, processamento de IA sobre
  resposta.
- Nenhum Google Docs/Sheets/Slides, nenhum upload de arquivo/mídia para
  o Drive além do que o próprio `forms.create` gera.
- Nenhum portal de cliente — nenhuma rota pública/sem autenticação serve
  o formulário ou seus dados.

Publicação real e ingestão de resposta exigem uma decisão futura
explícita de produto e privacidade — nunca uma consequência automática
desta sessão (ver `docs/OPEN_QUESTIONS.md`).

## 11. Retenção e arquivamento

O banco da AV continua a fonte da verdade para template, versão, digest,
mapeamento de projeto/item/pergunta e histórico de auditoria — o Google
Forms é uma interface externa de coleta de dados e um recurso do Drive.
Arquivar um projeto na AV **nunca** apaga ou move o Form automaticamente.
Usuários comuns não podem apagar um mapeamento (sem política de
`DELETE`). Uma indisponibilidade do Drive/Forms nunca apaga ou invalida
dados do projeto na AV. Uma edição manual do Form pelo Google é sempre
detectada como drift, nunca silenciosamente aceita ou revertida.

## 12. Checklist de recuperação operacional

- **Form marcado `ambiguous`**: verificar manualmente no Drive/Forms
  (buscar pelo marcador em `appProperties`, se souber como); decidir
  qual recurso mantém e comunicar antes de tentar provisionar de novo.
- **Form marcado `drifted`**: revisar a lista de diferenças
  (`describeFormsDriftIssue`) e decidir a correção manualmente — nenhuma
  correção automática existe.
- **Form marcado `missing`**: confirmar se foi apagado, movido para a
  lixeira, ou se o acesso foi revogado; decidir recriar (ação futura
  explícita) ou aceitar a ausência.
- **Refresh token expirado (Testing, 7 dias)**: `/app/configuracoes/google`
  → "Reautorizar" (mesmo procedimento de `docs/GOOGLE_DRIVE.md`).
- **`npm run verify:forms`**: diagnóstico read-only de linha de comando,
  independente do botão "Verificar formulários no Google real" da
  interface.

## 13. Interface administrativa

`/app/configuracoes/google/forms` — pré-visualização exata do template
aprovado (seções, perguntas, contagens, aviso de privacidade), estado da
conexão e dos mapeamentos existentes; pré-visualização de um projeto real
específico (conta, projeto, título, nome de arquivo, pasta de destino,
contagem de recursos reais criados: sempre 1); caixa de confirmação
obrigatória nomeando conta, projeto real, template, contagem de
perguntas e o fato de que a ação muta a conta real do Google, cria
exatamente um Form não publicado, e não configura resposta/
compartilhamento/planilha. Só `owner` (`google.manage`) vê o formulário
de provisionar; `administrator` (`google.view`) só vê o estado seguro,
nunca o botão. Nenhum botão de publicar, apagar, mover, renomear,
compartilhar ou editar pergunta diretamente.
