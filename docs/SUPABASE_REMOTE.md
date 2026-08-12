# SUPABASE_REMOTE.md — Ambiente Supabase remoto (Dia 5, Sessão 1)

> Este documento cobre o que passou a existir de verdade nesta sessão: um
> projeto Supabase real, vinculado, com as migrations aplicadas e o
> primeiro caminho de autenticação validado ponta a ponta. Não repete o
> desenho de RLS (`docs/RLS.md`) nem a matriz de permissões
> (`docs/PERMISSIONS.md`) — aponta para eles quando relevante.

## 1. Projeto vinculado

- **Nome:** `qcm-creative-factory`.
- **Ref:** `khtulmecbcjtrawntaqg` (não é segredo — identifica o projeto,
  não dá acesso a ele).
- **Região:** `sa-east-1`.
- **Origem:** projeto pré-existente na conta de Caio, reaproveitado de um
  produto antigo e desativado. Confirmado explicitamente por Caio nesta
  sessão como o projeto correto para a AV QCM (havia um segundo projeto,
  vazio e não vinculado, na mesma conta — não utilizado). Antes de usá-lo,
  o schema `public` remoto foi inspecionado via `supabase db query
--linked` e confirmado limpo: apenas as 12 tabelas da AV, nenhuma tabela
  do produto antigo, nenhum usuário em `auth.users`.
- **Vínculo local:** `supabase link` já havia sido executado (arquivo
  `supabase/.temp/project-ref`, não versionado). `npx supabase status`/
  `npx supabase migration list` confirmam o vínculo a qualquer momento.

## 2. Variáveis de ambiente necessárias

Em `.env.local` (nunca versionado — `.gitignore` já ignora `.env*` exceto
`.env.example`):

```
NEXT_PUBLIC_SUPABASE_URL=https://khtulmecbcjtrawntaqg.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

- A URL e a chave publicável não são segredo — a chave publicável é
  projetada para rodar no navegador (equivalente moderno da antiga "anon
  key"; nomenclatura confirmada na documentação atual do Supabase nesta
  sessão).
- `SUPABASE_SERVICE_ROLE_KEY` continua documentada, vazia, em
  `.env.example` — nenhum código desta aplicação a usa (`tests/auth.test.ts`
  já garante isso para `src/lib/supabase/*` e `src/app`/`src/components`).

## 3. O que nunca deve ser commitado

- `.env.local` (valores reais de URL/chave).
- A `service_role`/`secret` key do projeto, em qualquer arquivo, commit,
  log ou documentação.
- Senha, token de recuperação, link de convite ou o UUID de
  `auth.users.id` de qualquer usuário real (ver seção 6).
- Qualquer arquivo dentro de `supabase/.temp/` ou `supabase/.branches`
  (já ignorados por `supabase/.gitignore`).

## 4. Como as migrations foram aplicadas

Todas as seis migrations existentes estavam com `local` e `remote`
idênticos em `npx supabase migration list` já no início desta sessão —
ou seja, já haviam sido aplicadas contra este projeto em uma tentativa
anterior desta mesma sessão que não chegou a ser commitada. Esta sessão
não precisou rodar `db push` para nenhuma migration nova; apenas revisou
as seis (ver seção 5) e confirmou o estado remoto.

Para aplicar uma migration nova no futuro, contra este projeto:

```
npx supabase db push --linked
```

Sempre revise `npx supabase migration list` antes — se `remote` já tiver
uma entrada que `local` não tem (histórico divergente), **pare**: isso
significa que alguém aplicou algo diretamente no banco fora do fluxo de
migrations, e precisa ser investigado antes de qualquer push (nunca use
`db reset` nem `migration repair` sem entender exatamente a divergência
primeiro — `RUNBOOK.md` seção "Como retornar à baseline sem apagar
trabalho" aplica o mesmo princípio aqui).

### As três migrations de correção desta sessão

`20260809162334_data_api_grants.sql`, `20260809163203_fix_legacy_default_grants.sql`
e `20260809163716_fix_function_security_advisories.sql` corrigem uma
lacuna real: desde 30/05/2026 o Supabase não expõe mais tabelas novas do
schema `public` ao Data API automaticamente — é preciso `GRANT` explícito
por tabela, além do que RLS já permite. Este projeto também carregava uma
regra legada de `ALTER DEFAULT PRIVILEGES` (do produto antigo) que
concedia acesso amplo a `anon`/a um papel de login legado (`qcm_app`); as
três migrations, juntas: (1) concedem a `authenticated` exatamente as
operações que as políticas de RLS já permitem, nunca mais; (2) revogam
todo acesso legado de `anon`/`qcm_app` e corrigem o default privilege para
que uma tabela futura não reabra isso silenciosamente; (3) revogam a
execução direta das funções auxiliares de RLS por `anon` e fixam
`search_path` nas funções que ainda não tinham. Nenhuma concede
`GRANT ALL`; nenhuma libera algo para `anon`.

## 5. Estado confirmado no banco remoto

Verificado nesta sessão via `npx supabase db query --linked` (leitura,
sem alterar dado nenhum):

- `public` tem exatamente as 12 tabelas do schema da AV — nenhuma
  sobra do produto antigo.
- `auth.users` está vazio até o vínculo da conta real de Caio (seção 6).
- RLS habilitada nas 12 tabelas (herdado de
  `20260807000002_rls_isolation.sql`, nada mudou nesta sessão).
- `npx supabase db advisors --linked --type all --level info` não
  encontrou nenhum problema de nível `ERROR`. Achados restantes,
  registrados aqui em vez de "corrigidos silenciosamente":
  - **WARN (aceito, não é bug):** as funções auxiliares de RLS
    (`current_app_user_id` e as demais `current_*`,
    `prevent_salesperson_project_field_changes`) continuam executáveis via
    RPC por `authenticated` — isso é necessário (RLS as chama com o
    privilégio de quem faz a consulta) e cada uma só devolve um
    booleano/id derivado da própria identidade de quem chama, nunca dado
    de outra pessoa. Corrigir exigiria mover as funções para um schema não
    exposto ao Data API — mudança maior, não feita nesta sessão
    (`AGENTS.md` seção 6: não implementar além do escopo).
  - **INFO (não acionável agora):** índices "não usados" e algumas chaves
    estrangeiras sem índice de cobertura — esperado em um banco recém
    aplicado, sem tráfego real ainda. Reavaliar quando houver uso real.

### 5.1 Seed (`supabase/seed.sql`) precisou ser aplicado manualmente

As migrations aplicadas deixam o schema pronto, mas `app_users` (e o
resto do seed — organização, papéis, gestor `001`) estavam **vazios**
neste projeto: `supabase seed` (CLI) nesta versão só cobre buckets de
Storage (`supabase seed buckets`); o SQL de `supabase/seed.sql` só é
aplicado automaticamente por `supabase db reset`, que é destrutivo e
proibido contra este projeto real (`AGENTS.md`/instruções desta sessão).
A alternativa segura e suportada usada aqui:

```
npx supabase db query --linked -f supabase/seed.sql
```

`supabase/seed.sql` não é idempotente (`insert` simples com UUIDs fixos)
— rodar de novo contra um banco que já tem essas linhas falha por
violação de `unique`/chave primária. Isso é seguro porque as tabelas
estavam vazias; não rode este comando uma segunda vez sem antes conferir
que `app_users` ainda está vazio.

## 6. Vínculo da conta real de Caio (sem segredo em nenhum arquivo)

1. Caio criou o próprio usuário no Supabase Dashboard
   (Authentication → Users → Add user), com **Auto Confirm User**
   marcado (o projeto exige confirmação de e-mail —
   `auth.email.enable_confirmations = true`, preservado nesta sessão, ver
   seção 7). A senha foi definida por ele, diretamente no painel — nunca
   compartilhada, digitada ou registrada nesta sessão, neste
   repositório ou em qualquer arquivo.
2. O agente consultou `auth.users` filtrando por e-mail para obter o
   `id` (UUID) gerado — sem que Caio precisasse informá-lo.
3. Rodado uma única vez, contra o projeto remoto:
   ```sql
   update app_users
   set auth_user_id = '<uuid-do-usuario-criado>'
   where email = 'caiolyra.up@gmail.com';
   ```
   O UUID em si nunca foi escrito em nenhum arquivo deste repositório —
   apenas usado, uma vez, na sessão de terminal que executou o `UPDATE`
   contra o banco remoto.
4. Confirmado por consulta (sem segredo): `app_users.auth_user_id` não é
   mais nulo para o e-mail de Caio, `manager_profiles.manager_code = '001'`
   e os papéis `owner`/`administrator`/`manager` continuam associados a
   ele (já existiam desde o seed do Dia 2).

## 7. Configuração de Auth (internal-only)

Aplicada via `npx supabase config push` (sincroniza `supabase/config.toml`
com o projeto remoto):

- `enable_signup = false` (`[auth]` e `[auth.email]`) — sem cadastro
  público; único jeito de existir uma conta é a criação manual descrita
  na seção 6.
- `enable_anonymous_sign_ins = false` — já estava assim.
- `additional_redirect_urls` limitado a
  `http://localhost:3000/auth/callback` e
  `http://127.0.0.1:3000/auth/callback` — apenas a aplicação local desta
  sessão, nenhuma URL de produção (que não existe ainda).
- Nenhum provedor social (`auth.external.*`) foi habilitado.

**Toggle fora do `config.toml`, encontrado só no login real:** o provedor
"Email" (Authentication → Sign In / Providers → Email) estava desligado
no nível do projeto — herança do produto antigo que usava este Supabase
antes de ser reaproveitado. Isso não aparece em nenhum diff de
`config push` desta sessão (não é um campo do `config.toml` local
confirmado nesta sessão) e causava "E-mail ou senha inválidos" mesmo com
credenciais corretas. Caio precisou ativá-lo manualmente no Dashboard. Se
este projeto for recriado do zero no futuro, confira esse toggle
explicitamente antes de assumir que login por e-mail funciona.

**Correção registrada nesta sessão:** a primeira tentativa de
`config push` sincronizou o `config.toml` inteiro, não só as três linhas
acima — isso alterou, sem intenção, três configurações de Auth que já
existiam de propósito neste projeto antes desta sessão
(`auth.mfa.totp.enroll_enabled`/`.verify_enabled`, que eram `true`, e
`auth.email.enable_confirmations`/`.max_frequency`/`.otp_length`) e tentou
habilitar Storage Vector Buckets (recurso pago, indisponível no plano
atual — a chamada falhou com HTTP 402). As três configurações de Auth
foram restauradas ao valor original no mesmo `config.toml` antes de um
segundo `config push`, que terminou com todos os serviços
(`api`/`db`/`auth`/`storage`) `up_to_date`. Ver `DECISIONS.md` para o
registro completo — a lição prática: nunca rodar `config push` sem
primeiro conferir, linha a linha, o diff que o próprio comando imprime.

**O que foi verificado no Dashboard real vs. programaticamente:**

- Verificado **programaticamente** (via `config push` e pelas chamadas
  reais à API de Auth descritas na seção 8): `enable_signup`,
  `enable_anonymous_sign_ins`, `additional_redirect_urls`.
- **Não verificado visualmente no Dashboard** nesta sessão — o agente não
  tem acesso de navegador à conta autenticada de Caio. Se Caio quiser
  confirmar visualmente: Authentication → Sign In / Providers → Email
  (toggle "Allow new users to sign up" deve estar desligado) e
  Authentication → Settings (o provedor "Anonymous" deve estar
  desligado).

## 8. Verificação real executada nesta sessão

### Sem autenticação (contra o serviço real, não teste estático)

| Verificação                                                | Resultado real                                                                                                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cliente só com a chave publicável lê `public.projects`     | **Negado** — HTTP 401, `code: 42501` ("permission denied for table projects"), não uma lista vazia. Prova que a camada de grants bloqueia antes de RLS ser sequer consultada. |
| Cadastro público (`POST /auth/v1/signup` com e-mail/senha) | **Rejeitado** — HTTP 422, `signup_disabled`.                                                                                                                                  |
| Login anônimo (`POST /auth/v1/signup` sem corpo)           | **Rejeitado** — HTTP 422, `anonymous_provider_disabled`.                                                                                                                      |
| `auth.users` após as duas tentativas acima                 | **0 linhas** — nenhuma delas criou usuário nenhum.                                                                                                                            |

Reproduzível a qualquer momento com `npm run verify:remote` (script em
`scripts/verify-remote-supabase.mjs`, não faz parte da suíte
`npm run test` de propósito — nunca deve fazer o teste local depender de
rede).

`/app` sem sessão real (`src/proxy.ts`) continua coberto por teste
estático (`tests/auth.test.ts`) desde o Dia 3 — o comportamento real do
proxy contra uma requisição HTTP de verdade depende de rodar
`npm run dev`/`npm run build && npm run start`, registrado na seção 10
como limite desta sessão se não foi exercitado em navegador.

### Com autenticação real de Caio

Ver `RUNBOOK.md`, seção "Checklist manual para validar login real no
Supabase" para o roteiro completo e o resultado item a item. Resumo:
login, `/app` (nome "Caio Lyra"), `/app/rosa` (assistente "Rosa"),
`/app/admin`, logout e novo login em seguida — todos confirmados
funcionando por Caio, contra o serviço real. Isolamento entre
organizações/gestores (itens 3-4 do checklist) não foi validado nesta
sessão — só a conta de Caio existe (ver seção 10).

## 12. Endurecimento de autorização (Dia 5, Sessão 2)

Detalhe completo do que mudou em [`docs/RLS.md`](./RLS.md) seção 12 — esta
seção registra só o estado do ambiente remoto antes/depois.

### 12.1 Advisors — antes e depois

`npx supabase db advisors --linked --type all --level info`, antes desta
sessão (herdado da seção 5):

- 9 × `authenticated_security_definer_function_executable` (WARN) —
  aceito, não corrigido.
- `auth_leaked_password_protection` (WARN).
- 6 × `unindexed_foreign_keys` (INFO):
  `audit_logs.related_user_id`, `onboarding_records.confirmed_by`,
  `project_assignments.assigned_by`, `projects.company_id`,
  `projects (decision_maker_id, company_id)`, `projects.decision_maker_id`.
- Vários `unused_index` (INFO) — sem tráfego real ainda.

Depois desta sessão, mesmo comando:

- 9 × `authenticated_security_definer_function_executable` — **corrigido**
  (funções movidas para `private`, fora do schema exposto ao Data API).
- `auth_leaked_password_protection` — **continua WARN**, ver seção 12.2.
- 6 × `unindexed_foreign_keys` — **corrigido** (5 índices novos, um
  composto cobrindo 2 dos 6 achados por prefixo à esquerda).
- `unused_index` — inalterado, mesma causa (tabelas ainda vazias); os 5
  índices novos também aparecem como "não usados" agora, esperado.

Nenhum achado `ERROR` antes nem depois.

### 12.2 Proteção de senha vazada — bloqueada por plano

`auth_leaked_password_protection` continua `WARN`. Confirmado via
documentação oficial nesta sessão: exclusivo do plano Pro ou superior do
Supabase — não incluído no plano gratuito. Este projeto está no plano
gratuito (evidência já registrada na seção 7: a tentativa de habilitar
Storage Vector Buckets falhou com HTTP 402 no Dia 5, Sessão 1). Não
habilitado — depende de decisão de Caio sobre mudança de plano/custo,
fora do escopo que este agente pode decidir sozinho.

### 12.3 Inventário de recursos herdados (sem achado de risco)

Inspecionado nesta sessão, tudo limpo — nenhum recurso obsoleto do
produto antigo encontrado além do já registrado na seção 5 (`qcm_app`):

- **Extensões:** `pg_stat_statements`, `pgcrypto`, `plpgsql`,
  `supabase_vault`, `uuid-ossp` — todas padrão de um projeto Supabase
  novo, nenhuma extra.
- **Schemas não-sistema:** `auth`, `extensions`, `graphql`,
  `graphql_public`, `public`, `realtime`, `storage`, `supabase_migrations`,
  `vault`, mais o novo `private` desta sessão — nenhum schema estranho.
- **Papéis customizados:** só `qcm_app` (já registrado no Dia 5, Sessão 1
  — sem privilégio algum desde a correção daquela sessão, não removido
  ainda; decisão de excluí-lo de vez continua com Caio).
- **Storage:** 0 buckets, 0 objetos.
- **Edge Functions:** nenhuma implantada.
- **Realtime:** 1 publicação (`supabase_realtime`, padrão), 0 tabelas
  associadas.
- **`pg_cron`:** extensão não instalada, nenhum job.
- **Webhooks de banco (`supabase_functions`):** nenhum.
- **Vault:** 0 segredos armazenados.
- **`auth.users`:** 1 linha (Caio, criada 2026-08-10). **`auth.identities`:**
  1 linha (provider `email`). **`auth.sessions`:** 1 linha ativa. Nenhuma
  conta antiga/duplicada — a senha comprometida mencionada nas instruções
  desta sessão não corresponde a nenhuma conta remanescente: a única
  conta existente é a atual de Caio, criada depois da recriação já
  registrada.

Nenhuma exclusão, rotação ou mudança de plano foi feita — só inventário.

## 11. Problemas reais encontrados só com o serviço real (não em teste estático)

Nenhum destes quatro problemas apareceu em `npm run test` (317 testes
estáticos, todos passando o tempo todo) — só surgiram ao testar contra o
Supabase real, o que é exatamente a diferença entre "testado localmente"
e "testado com serviço real":

1. **`supabase config push` alterou configuração de Auth sem intenção**
   (seção 7) — corrigido antes do estado final.
2. **Provedor de e-mail do Auth desligado no projeto** (herança do
   produto antigo) — causava "E-mail ou senha inválidos" mesmo com
   credenciais corretas; Caio ativou manualmente no Dashboard
   (Authentication → Sign In / Providers → Email). Nenhuma alavanca de
   `config.toml`/CLI foi confirmada para esse toggle específico nesta
   sessão.
3. **`row.roles.map is not a function`** em `src/server/auth/current-user.ts`
   — `roles(code)` e `manager_profiles(manager_code)` são embeds
   "para-um" do PostgREST (objeto único), o código assumia array nos
   dois. Corrigido, com tipos reais do banco gerados
   (`npx supabase gen types --linked typescript` → `src/types/database.ts`)
   e conectados aos três clientes Supabase para o `tsc` pegar esse tipo
   de erro daqui pra frente. Ver `DECISIONS.md`.
4. **Botão "Sair" inalcançável no desktop** — a barra lateral fixa
   (`Sidebar.tsx`) não tinha rolagem própria; com os grupos de navegação
   atuais, o botão podia ficar fora da área visível da janela. Corrigido
   com `overflow-y-auto`/`lg:h-screen`. Ver `DECISIONS.md`.

Os quatro têm teste de regressão novo (`tests/auth.test.ts`,
`tests/responsive-shell.test.ts`).

## 9. Como recuperar de um histórico de migration divergente

Se `npx supabase migration list` mostrar uma entrada em `remote` sem
correspondência em `local` (ou vice-versa), **não rode `db reset` nem
`migration repair` imediatamente**:

1. Rode `npx supabase db query --linked "select version, name from
supabase_migrations.schema_migrations order by version;"` para ver
   exatamente o que o banco acha que já rodou.
2. Compare manualmente contra os arquivos em `supabase/migrations/`.
3. Se a diferença for uma migration que rodou no banco mas nunca foi
   commitada (o cenário desta própria sessão, com as três migrations que
   já existiam sem commit) — commit o arquivo correspondente, não repare
   o histórico.
4. Se a diferença for algo aplicado fora do fluxo de migration (SQL
   rodado manualmente contra o banco) — documente o que é antes de decidir
   entre reproduzir como migration nova ou usar `migration repair` (que só
   corrige o registro de histórico, não reverte a mudança já aplicada).
5. Nunca use `db reset` contra este projeto — ele não é local, tem dado
   real (mesmo que hoje seja só o seed).

## 10. O que ainda depende de mais fixtures

- Isolamento entre organizações e entre gestores (T-01/T-02 em
  `docs/THREAT_MODEL.md`) continua não validado com múltiplos usuários
  reais — esta sessão validou apenas a conta única de Caio. O checklist de
  seis passos em `RUNBOOK.md` (item 3 em diante) exige um segundo/terceiro
  usuário de teste real, criado manualmente do mesmo jeito que o de Caio,
  em uma sessão futura dedicada a isso.
- Nenhuma conta de teste com papel `salesperson`/`operational` isolado foi
  criada — só a de Caio (`owner`/`administrator`/`manager`).

## 14. Dia 5, Sessão 3 — projetos e carteira

Quatro migrations novas aplicadas contra o projeto vinculado real via
`npx supabase db push --linked`, nesta ordem:

1. `20260812124559_create_project_workflow_functions.sql` —
   `public.create_client_project`/`public.transfer_project_manager`
   (`security invoker`, detalhe completo em `docs/RLS.md` seção 13).
2. `20260812125155_grant_private_schema_usage_to_authenticated.sql` —
   corrige um bug real (`permission denied for schema private`) pego ao
   testar a migration 1 contra o banco remoto real.
3. `20260812125330_fix_prevent_code_update_generic_trigger.sql` — corrige
   um bug real e pré-existente (`record "new" has no field
"manager_code"`) no trigger `prevent_code_update()` do Dia 2, Sessão 1,
   também só descoberto ao testar a migration 1 contra o banco remoto
   real.
4. `20260812130837_pin_search_path_prevent_code_update.sql` — corrige um
   WARN novo de advisor (`function_search_path_mutable`) causado pela
   correção 3.

`npx supabase migration list --linked` confirma as quatro no histórico
remoto, na mesma ordem local/remoto, sem divergência.

### 14.1 Sequências — nenhuma avançou nesta sessão

`manager_code_seq` e `project_code_seq` permanecem exatamente onde a
Sessão 2 as deixou: `17` e `23`. Conferido antes de qualquer migration
desta sessão, depois de cada migration, e depois de cada execução de
`npm run verify:rls` (agora corrigido — seção 13 de `docs/RLS.md`):
nenhuma leitura, em nenhum ponto desta sessão, mostrou um valor diferente
desses dois. Nenhum `setval()` foi executado.

### 14.2 Advisors depois desta sessão

`npx supabase db advisors --linked --type security`: um único achado,
`auth_leaked_password_protection` (WARN) — já documentado, indisponível
no plano gratuito atual, não é alvo desta sessão.
`npx supabase db advisors --linked --type performance`: nenhum achado.

### 14.3 O que não foi validado com login real

Toda a validação desta sessão contra o Postgres remoto real usou claims
de JWT simuladas dentro de transações revertidas
(`scripts/rls-persona-check.sql`), o mesmo método já em uso desde o Dia 5,
Sessão 2 — não é login real do Supabase Auth. As páginas novas
(`/app/clientes`, `/app/clientes/[projectCode]`,
`/app/clientes/[projectCode]/atribuir`, `/app/clientes/novo`,
`/app/carteira`) foram verificadas por `npm run typecheck`/`build` (a
consulta PostgREST compila e o tipo bate com `src/types/database.ts`
regenerado desta sessão) mas **não foram abertas num navegador
autenticado por este agente** — não há credencial real disponível para
isso. A validação funcional real fica com Caio (ver `RUNBOOK.md`/relatório
final da sessão).
