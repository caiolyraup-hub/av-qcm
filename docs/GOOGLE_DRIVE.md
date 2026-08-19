# GOOGLE_DRIVE.md — Provisionamento controlado de pastas no Google Drive

> Criado no Dia 7, Sessão 2. Esta sessão entrega o **primeiro provisionamento
> real de recurso no Google Drive** desde a fundação OAuth do Dia 7,
> Sessão 1 (`docs/GOOGLE_WORKSPACE.md`) — mas **só pastas**. Nenhum
> arquivo, formulário, compartilhamento, Shared Drive ou recurso além de
> pasta é criado, lido ou alterado por esta sessão.

## 1. Base oficial da API (documentação consultada em 2026-08-17)

- [Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2) —
  visão geral confirmando o fluxo de servidor web já usado desde a
  Sessão 1.
- [Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) —
  reconfirma `drive.file` como suficiente para criar/gerenciar pastas
  criadas pela própria AV.
- [Create and populate folders](https://developers.google.com/workspace/drive/api/guides/folder) —
  `files.create` com `mimeType: application/vnd.google-apps.folder`;
  `parents` aponta para o ID da pasta-mãe; **um arquivo/pasta só tem um
  pai** (múltiplos pais não são suportados); sem `parents`, o item vai
  para a raiz do "Meu Drive" do usuário.
- [Drive files.create](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/create) —
  parâmetros de query relevantes usados nesta sessão:
  `ignoreDefaultVisibility` (usado defensivamente, `true`, para que um
  padrão de visibilidade da organização nunca exponha uma pasta recém-
  criada sem intenção) e `fields` (sempre restrito aos campos mínimos —
  nunca `fields=*`).
- [Drive files.generateIds](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds) —
  gera IDs antes da criação (`space=drive`, `type=files`); os IDs
  devolvidos são feitos para serem usados num `files.create` (ou `copy`)
  posterior — usado aqui exatamente para tornar `files.create` seguro de
  repetir (o mesmo ID pré-gerado é reaproveitado numa nova tentativa após
  falha de rede, nunca um ID novo, o que evitaria duplicar a pasta).
- [Search for files and folders](https://developers.google.com/workspace/drive/api/guides/search-files) —
  sintaxe `appProperties has { key='...' and value='...' }`, combinável
  com `mimeType=... and trashed=false` — usada como caminho de
  recuperação quando uma resposta de criação se perde (seção 5).
- [Resolve Drive API errors](https://developers.google.com/workspace/drive/api/guides/handle-errors) —
  confirma que `429` e `5xx` devem ser repetidos com backoff exponencial;
  a documentação não descreve explicitamente idempotência de
  `files.create` via ID pré-gerado — essa combinação (`generateIds` +
  `files.create` com `id`) é o próprio desenho desta sessão para alcançar
  segurança de repetição, não uma garantia documentada pelo Google em si.
- [Drive sharing and inherited permissions](https://developers.google.com/workspace/drive/api/guides/manage-sharing) —
  confirma que permissões de uma pasta **propagam para baixo**: toda
  pasta/arquivo filho herda as permissões do pai. Relevante para
  `docs/THREAT_MODEL.md` T-25 (exposição herdada) — a AV nunca chama a
  API de Permissions nesta sessão, então a exposição real depende
  inteiramente de quem/o que já tinha acesso à raiz "Meu Drive" da conta
  conectada.
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) /
  [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api) —
  confirmam o modelo já seguido desde o Dia 2: RLS como barreira real,
  `GRANT` explícito por tabela (Data API), nunca `GRANT ALL`.

## 2. O que esta sessão provisiona

Estrutura aprovada por Caio antes de qualquer mutação real:

```text
AV QCM
└── Clientes
    └── [código do projeto] — [nome da empresa]
        ├── 01 — Onboarding
        ├── 02 — Briefing
        ├── 03 — Criativos
        ├── 04 — Campanhas
        ├── 05 — Reuniões
        ├── 06 — Relatórios
        └── 07 — Documentos
```

10 pastas por árvore completa (raiz + coleção + pasta do projeto + 7
subpastas). Nomes definidos só em
`src/server/google/driveStructure.ts` — nenhum outro arquivo tem um nome
de pasta hardcoded.

- **Projeto real selecionado nesta sessão:** ver seção "Validação manual"
  do relatório final da sessão — depende de Caio ter criado um projeto
  real antes do provisionamento real acontecer (o banco não tinha nenhum
  projeto real no início desta sessão).
- **Pastas realmente criadas:** ver relatório final da sessão — se a
  ativação real (seção 4) não foi concluída, nenhuma.

## 3. Conta Google e status de publicação do app OAuth

Mesma conta e modelo decidido no Dia 7, Sessão 1
(`docs/GOOGLE_WORKSPACE.md` seção 1): conta pessoal de Caio, projeto
Google Cloud dedicado, gestão restrita a `owner`, escopo único
`drive.file`.

**Decisão desta sessão:** app OAuth permanece em status **Testing** no
Google Cloud Console (Caio escolheu não publicar ainda). Isso significa:

- o **refresh token expira em 7 dias** quando a autorização é obtida com
  o app em Testing (comportamento documentado oficialmente para esse
  status) — não é uma falha da AV, é uma característica do status
  Testing do próprio Google;
- Caio precisará reautorizar (`/app/configuracoes/google`, botão
  "Reautorizar") aproximadamente a cada 7 dias enquanto o app
  permanecer em Testing;
- **isso não deve ser tratado como configuração permanente de
  produção.** Publicar o app (uso pessoal/interno limitado) evitaria essa
  expiração de 7 dias, mas pode exibir um aviso de "app não verificado"
  do Google que precisa ser revisado contra a política atual do Google
  antes de aceitar — decisão que continua exclusivamente com Caio, não
  alterada automaticamente por nenhuma sessão.
- Risco de continuidade documentado em `docs/RISKS.md` R-37 (conta
  pessoal) — a expiração semanal do refresh token em Testing é um risco
  adicional, registrado em `docs/RISKS.md` R-39.

## 4. Modelo de dados — `public.google_drive_folders`

Ver `DATA_MODEL.md` para o detalhe de colunas. Resumo funcional:

- Uma **linha lógica por vaga de pasta**, reutilizada para sempre — o
  mesmo princípio já usado por `google_connections` no Dia 7, Sessão 1.
  Reprovisionar nunca cria uma segunda linha para a mesma vaga.
- **Máquina de estados** (`provisioning_state`): `reserved` →
  `provisioning` → `active`, com saídas para `error` (falha real),
  `ambiguous` (mais de uma pasta candidata encontrada — precisa de
  resolução manual), `missing` (existia e sumiu — apagada, lixeira ou
  acesso revogado) e `archived` (nunca usado nesta sessão — reservado
  para uma decisão futura de retenção).
- **Nome não é identidade.** Duas pastas nunca são consideradas "a
  mesma" por terem o mesmo nome — a identidade real é o ID do Drive
  (`external_folder_id`) mais o `application_marker` opaco gravado em
  `appProperties`. Uma pasta criada manualmente no Drive com o mesmo
  nome nunca é adotada silenciosamente.
- **`application_marker`**: valor aleatório opaco
  (`av-qcm-drive:<uuid>`), nunca contém nome de cliente ou dado sensível
  — só serve para reencontrar a pasta certa depois de uma resposta
  perdida (seção 5).

## 5. Idempotência e recuperação

Fluxo (`src/server/google/driveProvisioning.ts`):

1. Verifica se já existe uma linha `active` para a vaga — se sim, devolve
   direto, nenhuma chamada ao Drive.
2. `files.generateIds` obtém um ID novo.
3. `reserve_google_drive_folder` (RPC) grava a reserva no Supabase
   **antes** de chamar `files.create` — se o processo cair aqui, a
   reserva (com o ID já gerado) pode ser retomada depois, nunca perdida.
4. `files.create` usa esse ID exato.
5. A resposta é verificada (ID, `mimeType`, pai, marcador, `trashed`)
   antes de marcar como `active`.
6. Se a chamada de criação falhar de forma ambígua (timeout, erro de
   rede — pode ou não ter chegado ao Google):
   - primeiro tenta `files.get` pelo próprio ID pré-gerado (caminho mais
     direto e barato);
   - se isso não resolver, busca por `appProperties` marcador;
   - **nunca cria uma segunda pasta "para garantir"** — se nada for
     encontrado, a tentativa fica `error` (retomável depois); se mais de
     uma pasta candidata for encontrada, fica `ambiguous` (bloqueia
     automação, precisa de decisão humana).
7. Repetir o provisionamento é sempre seguro: cada vaga já `active` é
   devolvida como está.

## 6. Limites de retry

Só para falhas claramente transitórias (rede, timeout, `429`, `500`,
`502`, `503`, `504`) — `src/server/google/driveAdapter.ts`,
`withDriveRetry`: no máximo 3 tentativas, backoff exponencial com jitter,
nunca um loop infinito, nunca um `sleep` longo dentro de uma Server
Action. `400`/`401`/`403` permanente/erros de validação nunca são
repetidos automaticamente.

## 7. Detecção de drift (somente leitura)

`src/server/google/driveDrift.ts` — compara cada mapeamento com o Drive
real (`files.get`) e registra o que observou: `in_sync`,
`drift_detected` (nome mudou, marcador não confere, pai errado, tipo
errado), `missing` (não encontrada ou na lixeira) ou `error`. **Nunca
corrige automaticamente** — renomear, mover, restaurar da lixeira ou
recriar uma pasta ausente são sempre decisões humanas futuras, fora do
escopo desta sessão.

## 8. O que ainda não existe (compartilhamento, etc.)

- **Nenhum modelo de compartilhamento ainda.** A API de Permissions nunca
  é chamada. Uma pasta recém-criada herda a visibilidade padrão da conta
  conectada (mitigada defensivamente por `ignoreDefaultVisibility=true`,
  seção 1) — gestores e vendedores não recebem link de pasta nesta
  sessão, porque não existe modelo de ACL/compartilhamento decidido
  ainda.
- Nenhum arquivo é criado por esta sessão, nenhum upload, nenhum Google
  Docs/Sheets/Slides, nenhum Pub/Sub, nenhum watch, nenhum Shared Drive,
  nenhum provisionamento em massa para todos os projetos de uma vez.
- **Atualizado no Dia 7, Sessão 3:** a fundação de provisionamento de um
  Google Form de onboarding **dentro** da pasta `01 — Onboarding` já
  existe — ver [`docs/GOOGLE_FORMS.md`](./GOOGLE_FORMS.md). Continua sem
  nenhuma pergunta/resposta/ingestão pertencendo a este documento (Drive)
  — o conteúdo do Form é responsabilidade de `GOOGLE_FORMS.md`, este
  documento continua descrevendo só a árvore de pastas.

## 9. Retenção e arquivamento

O banco da AV continua a fonte da verdade; o Drive é armazenamento e
projeção. Arquivar um projeto na AV **nunca** move a pasta para a
lixeira automaticamente — isso exigiria uma decisão de produto/retenção
futura, explícita, ainda não tomada. Usuários comuns não podem apagar um
mapeamento (sem política de `DELETE`); uma indisponibilidade do Drive
nunca apaga ou invalida dados do projeto na AV.

## 10. Checklist de recuperação operacional

- **Pasta marcada `missing`**: confirmar manualmente no Drive (lixeira?
  apagada de verdade? conta certa?); decidir recriar (ação futura
  explícita, fora desta sessão) ou aceitar a ausência.
- **Pasta marcada `ambiguous`**: resolver manualmente no Drive (apagar/
  renomear um dos candidatos) antes de tentar provisionar de novo.
- **Refresh token expirado (Testing, 7 dias)**: `/app/configuracoes/google`
  → "Reautorizar".
- **`npm run verify:drive`**: diagnóstico read-only de linha de comando,
  independente do botão "Verificar árvore" da interface.

## 11. Interface administrativa

`/app/configuracoes/google/drive` — pré-visualização exata (conta,
projeto, nomes, contagem total) antes de qualquer mutação real; caixa de
confirmação obrigatória nomeando conta, projeto e pastas; só `owner`
(`google.manage`) vê o formulário de provisionar; `administrator`
(`google.view`) só vê o estado. Nenhum botão de apagar, mover, renomear,
compartilhar ou provisionar todos os projetos de uma vez.
