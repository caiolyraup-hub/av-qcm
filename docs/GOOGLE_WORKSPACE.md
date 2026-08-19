# GOOGLE_WORKSPACE.md — Conexão OAuth com o Google Workspace

> Criado no Dia 7, Sessão 1. Esta sessão entrega só a **fundação segura da
> conexão** — autorizar a AV a acessar o Google Drive/Forms da conta
> conectada, guardar a credencial cifrada, verificar a identidade
> autenticada e mostrar o status seguro em `/app/configuracoes/google`.
> **Nenhuma pasta, arquivo, formulário, resposta, watch ou recurso do
> Pub/Sub é criado, lido ou alterado por esta sessão** — isso é trabalho de
> sessões futuras do Dia 7 em diante (ver seção 11).

## 1. Modelo escolhido (decisões confirmadas com Caio)

| Decisão                 | Escolha                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conta Google            | Conta **pessoal** de Caio (não uma conta operacional dedicada). Risco de continuidade registrado em `docs/RISKS.md` R-38.                                                 |
| Projeto Google Cloud    | Projeto **dedicado** ao AV QCM, sem billing habilitado.                                                                                                                   |
| Quem gerencia a conexão | **Só `owner`** pode conectar, verificar, reautorizar ou desconectar. `owner` e `administrator` podem ver o status seguro (`google.view`); só `owner` tem `google.manage`. |
| Escopo OAuth            | Só `https://www.googleapis.com/auth/drive.file` — nenhum escopo mais amplo.                                                                                               |

O modelo owner-only para `google.manage` é a **primeira exceção deliberada**
à regra "administrador tem o mesmo conjunto de permissões que
proprietário" usada em todo o resto da matriz (`docs/PERMISSIONS.md`,
`src/lib/permissions/matrix.ts`). Isso é intencional, não uma lacuna:
Caio decidiu que a conexão com sua própria conta Google pessoal é sensível
o bastante para não delegar a um administrador. Espelhado no banco por
`private.require_google_owner()` (mais estrito que
`private.require_trello_owner_or_admin()` do Trello).

## 2. Base oficial da API (documentação consultada em 2026-08-17)

- [Google OAuth 2.0 for web server applications](https://developers.google.com/identity/protocols/oauth2/web-server) —
  fluxo de autorização, parâmetros da URL (`response_type`, `client_id`,
  `redirect_uri`, `scope`, `state`, `access_type=offline`), troca de código
  por token, formato da resposta, exigência de correspondência exata do
  `redirect_uri`. A documentação não descreve PKCE para este fluxo
  (confidential client) — este projeto adiciona PKCE (S256) mesmo assim,
  como defesa em profundidade sobre `state` e `client_secret`, já que o
  endpoint de token do Google aceita `code_verifier`/`code_challenge`
  independente do tipo de cliente.
- [Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) —
  confirma `drive.file` como escopo não-sensível, de acesso por arquivo
  (o app só alcança arquivos que ele mesmo cria ou que o usuário
  compartilha explicitamente com ele via Google Picker, quando esse fluxo
  existir em sessão futura), suficiente para todas as operações REST do
  Drive apesar do escopo restrito.
- [Google Forms API — forms.create](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/create) —
  confirma que `drive.file` já é um dos três escopos aceitos por
  `forms.create` (junto de `drive` completo ou `forms.body`) — ou seja, o
  escopo único desta sessão já cobre a criação de formulário quando essa
  sessão futura existir, sem precisar de um escopo adicional só para
  Forms.
- [Google Forms API — forms.get](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/get) —
  referência para a sessão futura de leitura de formulário.
- [Google Forms API — forms.responses.list](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms.responses/list) —
  referência para a sessão futura de ingestão de resposta.
- [Google Forms push notifications](https://developers.google.com/workspace/forms/api/guides/push-notifications) —
  confirma que notificações push exigem um tópico Cloud Pub/Sub dedicado,
  concessão de publish para a service account
  `forms-notifications@system.gserviceaccount.com`, e que cada watch dura
  **uma semana** (renovável via `watches.renew()`, no máximo 20 watches por
  formulário/tipo de evento por projeto). **Não implementado nesta
  sessão** — infraestrutura de Pub/Sub e watches ficam para uma sessão
  dedicada, listada na seção 11.

## 3. Escopo OAuth exato

Só `https://www.googleapis.com/auth/drive.file` é solicitado
(`GOOGLE_REQUIRED_SCOPES` em `src/server/google/config.ts`). Depois de
cada troca de código e de cada verificação, o escopo **realmente
concedido** pelo Google é conferido (`src/server/google/scopes.ts`,
`checkGrantedScopes`):

- se `drive.file` estiver ausente → conexão rejeitada
  (`insufficient_scope`);
- se qualquer escopo além de `drive.file` for concedido (ex.: `drive`
  completo, `openid`, `userinfo.email`) → conexão rejeitada
  (`unexpected_scope`), nunca aceita silenciosamente.

Nunca se assume que o escopo solicitado é o escopo concedido.

## 4. Fluxo OAuth e proteção CSRF/PKCE

```
[Owner autenticado clica "Conectar"]
        │
        ▼
GET /api/google/oauth/authorize (src/app/app/api/google/oauth/authorize/route.ts)
  - exige sessão + permissão google.manage
  - gera state aleatório (32 bytes) e PKCE code_verifier (32 bytes, S256)
  - grava { state, codeVerifier, userId, organizationId, returnPath,
    createdAt } num cookie HttpOnly/SameSite=Lax/Secure(fora de dev),
    TTL 600s (src/server/google/state.ts)
  - redireciona para accounts.google.com/o/oauth2/v2/auth com
    access_type=offline, prompt=consent, scope=drive.file, state,
    code_challenge=S256(code_verifier)
        │
        ▼
[Usuário autoriza ou nega no Google]
        │
        ▼
GET /api/google/oauth/callback (src/app/app/api/google/oauth/callback/route.ts)
  - lê e sempre apaga o cookie de state (mesmo em sucesso — evita reuso:
    sem cookie, uma segunda tentativa com o mesmo code/state falha como
    missing_state, não precisa de um "state já usado" separado)
  - error=... da query → access_denied, encerra sem tocar o banco
  - cookie ausente/corrompido → missing_state
  - state expirado (>600s) → state_expired
  - code ausente → missing_code
  - state da URL ≠ state do cookie → state_mismatch
  - sessão atual (usuário/organização) ≠ state do cookie → session_mismatch
  - só depois de TODAS as validações: finalizeGoogleConnection(code, codeVerifier)
        │
        ▼
src/server/google/connection.ts: finalizeGoogleConnection
  - troca code+code_verifier por tokens (POST oauth2.googleapis.com/token)
  - refresh_token ausente → missing_refresh_token (prompt=consent garante
    que o Google sempre emite um refresh_token numa autorização explícita)
  - escopo insuficiente/inesperado → insufficient_scope / unexpected_scope
  - GET drive/v3/about?fields=user(emailAddress,displayName,permissionId)
    confirma a identidade (único uso do access token; nunca persistido)
  - cifra o refresh token (AES-256-GCM) e chama o RPC upsert_google_connection
  - redireciona para /app/configuracoes/google?success=conectado
```

Uma falha em qualquer etapa do state/callback **nunca** cria ou atualiza
uma conexão — todas as validações são guard clauses antes da única
chamada a `finalizeGoogleConnection`.

## 5. Como o refresh token é protegido

- **Nunca em texto puro no banco.** `private.google_connection_credentials`
  guarda só `encrypted_refresh_token`/`iv`/`auth_tag`/`key_version`
  (base64, colunas separadas) — nunca um campo `refresh_token` puro.
- **AES-256-GCM**, `node:crypto` nativo (`src/server/google/crypto.ts`),
  IV de 96 bits gerado por chamada (nunca reaproveitado), auth tag
  verificada na decifragem.
- **Falha fechada.** Chave errada, ciphertext alterado ou auth tag
  inválida sempre lançam `GoogleDecryptionFailedError` — não existe
  caminho de fallback para texto puro.
- **`GOOGLE_TOKEN_ENCRYPTION_KEY`** é uma variável só de servidor (nunca
  `NEXT_PUBLIC_`), 32 bytes em base64, só em `.env.local`. Perder essa
  chave torna qualquer refresh token já armazenado permanentemente
  indecifrável — não há recuperação; a única saída é reautorizar.
- **Versão de chave** (`key_version`, hoje sempre `1`) preparada para
  rotação futura: uma sessão que precise trocar a chave real adicionaria
  suporte a múltiplas versões em `getEncryptionKey()`
  (`src/server/google/crypto.ts`) e uma rotina de re-cifragem em lote —
  não implementado nesta sessão, só o campo existe.
- **Acesso ao envelope cifrado** só por três funções `security definer`
  em `private` (`upsert_google_credential_envelope`/
  `get_google_credential_envelope`/`clear_google_credential_envelope`),
  cada uma revalidando owner + organização por conta própria. A tabela
  `private.google_connection_credentials` não tem nenhum `GRANT` para
  `authenticated`/`anon` — só as três funções alcançam a linha.
- **Access token nunca persistido.** Vive só em variável local durante a
  requisição (troca de código, verificação, revogação) e é descartado.

## 6. RLS e permissões

Ver `supabase/migrations/20260817142759_add_google_workspace_connection.sql`
e `supabase/migrations/20260817154646_add_google_connection_credentials_public_wrapper.sql`.

| Ação                                              | RLS/RPC exige                                                                         | Permissão de aplicação    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------- |
| Ver status seguro (`google_connections` SELECT)   | `private.current_user_is_owner_or_admin()` + `organization_id` da própria organização | `google.view`             |
| Conectar/reautorizar/desconectar/verificar (RPCs) | `private.require_google_owner()` (só `owner`)                                         | `google.manage`           |
| Ler o envelope cifrado                            | `private.get_google_credential_envelope` — só `owner` da própria organização          | (nenhuma tela expõe isso) |

Nenhuma política usa `using (true)`. `anon` nunca é liberado. Nenhum
`GRANT ALL`. `EXECUTE` de cada função nova é revogado de `public`/`anon` e
concedido só a `authenticated`. Uma única conexão ativa (`status <>
'disconnected'`) por organização, garantida por índice único parcial
(`uq_google_connections_active_per_org`) — reautorizar sempre atualiza a
mesma linha lógica, nunca cria uma segunda.

Validado contra o **Postgres remoto real** (`npm run verify:rls`, seção
"Google Workspace" de `scripts/rls-persona-check.sql`): owner/administrator
da própria organização, vendedor, gestor, operacional, usuário sem papel e
**owner de outra organização** (cross-organização) — 34 asserções novas,
incluindo que um administrador não consegue nem ler o envelope cifrado nem
chamar nenhum RPC de gestão, e que um owner de outra organização não
alcança a conexão de organização alheia em nenhuma das operações. Detalhe
completo em `docs/RLS.md` seção 17.

## 7. Reautorização e desconexão

- **Reautorizar** é o mesmo fluxo OAuth de "Conectar" (`/api/google/oauth/authorize`)
  — o RPC `upsert_google_connection` detecta se já existe uma linha para a
  organização e atualiza a mesma linha lógica (`reauthorized_by`/
  `reauthorized_at`), nunca cria uma segunda conexão ativa.
- **Desconectar** exige uma caixa de confirmação explícita na UI, chama
  `revokeGoogleToken` no Google (melhor esforço — uma falha de revogação
  nunca bloqueia a desconexão local), depois `disconnect_google_connection`:
  marca `status = 'disconnected'`, apaga o envelope cifrado
  (`private.clear_google_credential_envelope`), preserva a linha de
  metadados e o histórico de auditoria (nunca `DELETE`).
- **Recuperação quando o Google não devolve refresh token**
  (`missing_refresh_token`): acontece se o usuário já tinha consentido
  antes e o Google decide não reemitir um novo refresh token. Este
  projeto sempre usa `prompt=consent` na URL de autorização exatamente
  para evitar esse caso; se ainda assim ocorrer, a mensagem orienta
  revogar o acesso da AV em myaccount.google.com/permissions e tentar
  conectar de novo.
- **Recuperação de acesso revogado**: se o Google revogar o grant do lado
  dele (usuário revogou manualmente, ou a conta mudou de política), a
  próxima chamada de refresh (`verify:google` ou "Verificar conexão")
  recebe `invalid_grant` do Google, mapeado para o estado seguro
  `needs_reauth` — a UI mostra "Reautorização necessária" e o botão
  "Reautorizar" resolve, sem exigir uma desconexão manual antes.

## 8. Diferença entre metadados da AV e conteúdo do Google

`public.google_connections` guarda só metadados operacionais da AV sobre a
conexão (conta conectada, escopo, status, timestamps de verificação) — a
AV nunca espelha o conteúdo do Drive/Forms do usuário nesta sessão.
Quando sessões futuras (Dia 7 em diante) criarem pastas/arquivos/
formulários, o Drive continua sendo **armazenamento e projeção
operacional**, nunca a fonte da verdade — mesmo princípio já registrado em
`ARCHITECTURE.md` para o Trello ("qualquer dado espelhado de um sistema
externo é uma projeção, não a origem"). O banco da AV permanece a fonte
da verdade sobre o que existe e por quê; o Drive só guarda os arquivos
físicos que a AV decidiu criar.

## 9. Interface administrativa

`/app/app/configuracoes/google` (`src/app/app/configuracoes/google/page.tsx`):

- Server Component, `dynamic = "force-dynamic"` — nunca cacheado, sempre
  reavalia sessão/permissão/status.
- Exibe: estado da conexão, conta Google conectada, escopo concedido,
  data de conexão, última verificação bem-sucedida, se precisa de
  reautorização, categoria de erro segura.
- Botões (só para `google.manage`, ou seja, só `owner`): Conectar,
  Reautorizar, Verificar conexão, Desconectar (com caixa de confirmação
  obrigatória).
- `administrator` (com `google.view`) vê a tela, sem nenhum botão de
  gestão — a ausência de permissão é reforçada no servidor
  (`hasPermission`) e na RLS/RPC, nunca só escondendo o botão.
- Nunca renderiza token, código de autorização, envelope cifrado, IV, tag
  de autenticação, valor de variável de ambiente ou corpo bruto de
  resposta do Google.

## 10. Configuração manual no Google Cloud (checklist para Caio)

1. Acesse [console.cloud.google.com](https://console.cloud.google.com) e
   crie (ou selecione) o projeto **dedicado ao AV QCM**.
2. Vá em **APIs e serviços → Tela de consentimento OAuth**:
   - tipo de usuário `Externo` (a menos que a conta seja Google Workspace
     com suporte a `Interno` — confirme antes de escolher);
   - modo de teste, com o e-mail de Caio como usuário de teste aprovado.
3. **APIs e serviços → Biblioteca**: ative a **Google Drive API** e a
   **Google Forms API** (Forms só como preparação — nada é chamado nesta
   sessão).
4. **APIs e serviços → Credenciais → Criar credenciais → ID do cliente
   OAuth**, tipo **Aplicativo da Web**.
5. Em **URIs de redirecionamento autorizados**, adicione exatamente:
   `http://localhost:3000/api/google/oauth/callback`
   (nenhuma URI de produção — não há deploy nesta sessão).
6. Copie o **ID do cliente** e o **Segredo do cliente** direto para
   `.env.local` (nunca neste chat, nunca em nenhum arquivo versionado):
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/google/oauth/callback
   ```
7. Gere uma chave de 32 bytes para cifrar a credencial e cole em
   `.env.local`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
   ```
   GOOGLE_TOKEN_ENCRYPTION_KEY=...
   ```
8. Nunca compartilhe nenhum desses valores em chat, print, log ou
   documentação — apenas em `.env.local`, que nunca é versionado.

## 11. O que fica para sessões futuras (Drive/Forms)

> **Atualizado no Dia 7, Sessão 2:** criação real de **pasta** no Drive
> já existe — ver [`docs/GOOGLE_DRIVE.md`](./GOOGLE_DRIVE.md).
>
> **Atualizado no Dia 7, Sessão 3:** a fundação de provisionamento de
> **um formulário de onboarding não publicado** por projeto já existe —
> ver [`docs/GOOGLE_FORMS.md`](./GOOGLE_FORMS.md). Continua exatamente
> um recurso (o Form em si); nenhuma resposta, publicação,
> compartilhamento ou Planilha vinculada. O restante desta lista
> continua fora de escopo.

Fora de escopo até aqui, listado explicitamente para não ser confundido
com trabalho concluído:

- upload de arquivo/mídia no Drive além do que o próprio `forms.create`
  gera para o Form;
- compartilhamento/gestão de permissão de arquivo, Google Picker;
- publicação real do formulário, coleta/ingestão de resposta, e-mail do
  respondente, pergunta de upload de arquivo, Planilha vinculada;
- watches do Forms e infraestrutura Pub/Sub (seção 2 acima já documenta os
  limites oficiais para quando essa sessão existir);
- Google Meet, Google Calendar, transcrição de reunião;
- o fluxo completo de onboarding (Dia 11+);
- service account, domain-wide delegation;
- worker/cron de sincronização em segundo plano;
- deploy/produção.

Regressão coberta em `tests/google-scope-boundary.test.ts` — prova, por
ausência real no código-fonte, que nenhum desses itens existe ainda.
