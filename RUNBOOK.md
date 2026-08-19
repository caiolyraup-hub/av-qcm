# RUNBOOK.md — Operação local

## Como instalar

Requer Node.js 20.9+ (recomendado: versão registrada em `.nvmrc`) e `npm`.

```bash
npm install
```

## Como executar

```bash
npm run dev
```

Abra `http://localhost:3000`.

## Como validar o projeto

Rode, em sequência, e confirme que todos passam:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

## Como validar o shell interno localmente

1. Rode `npm run dev`.
2. Acesse `http://localhost:3000/login` se o Supabase ainda não estiver
   configurado; isso deve mostrar a mensagem de configuração ausente, não uma
   quebra da aplicação.
3. Quando houver Supabase real e login válido, acesse `/app` e confira o shell:
   navegação, usuário logado, nome da AV, papel, central Hoje e painel da AV.
4. Confira as rotas internas: `/app/av`, `/app/clientes`, `/app/producao`,
   `/app/aprovacoes`, `/app/relatorios`, `/app/reunioes`, `/app/carteira`,
   `/app/configuracoes` e `/app/rosa`.
5. Em `/app/av`, o campo de mensagem deve estar desabilitado e marcado como
   futuro. Isso é esperado: não há IA real nesta sessão.
6. Em `/app/rosa`, o acesso continua condicionado à autorização server-side
   (`canUseRosa()`), herdando a matriz de permissões do Dia 3.

## Como validar a arquitetura da informação localmente

1. Rode `npm run dev`.
2. Acesse `/app` com um login real quando o Supabase existir; sem Supabase real,
   a rota interna continua protegida e o login completo não será exercitado.
3. Confira os grupos da navegação: Operação, Execução, Gestão e Administração.
4. Verifique que `/app/av` mostra a AV como comando central, mas com campo de
   mensagem desabilitado e aviso de IA real indisponível.
5. Abra `/app/clientes`, `/app/producao`, `/app/aprovacoes`, `/app/relatorios`,
   `/app/reunioes`, `/app/carteira` e `/app/configuracoes`; cada área deve
   explicar seu propósito e o que ainda não está conectado.
6. Abra `/app/clientes/00000`; a página deve mostrar o modelo Cliente 360 sem
   inventar cliente ou projeto.
7. Confirme que Rosa/Administração aparecem apenas para usuários com permissão e
   que `/app/rosa` continua usando `canUseRosa()`.

## Como validar acessibilidade e responsividade do shell localmente

1. Rode `npm run dev`.
2. Acesse `/` e `/login` (rotas públicas) e redimensione a janela para as
   três classes de viewport usadas na Sessão 3: desktop (~1440×900),
   tablet (~1024×768) e mobile (~390×844) — confirme que não há rolagem
   horizontal em nenhuma delas.
3. Abaixo do breakpoint `lg`, confirme que a navegação vira um botão
   "Menu" real (não uma lista sempre expandida): abra o painel, confirme
   que `Escape` fecha e devolve o foco ao botão "Menu", e que clicar em
   uma rota fecha o painel automaticamente.
4. Use `Tab` a partir do topo da página em `/app` (com sessão real, ver
   seção seguinte) — o primeiro elemento focável deve ser o link "Pular
   para o conteúdo"; ativá-lo deve mover o foco para o conteúdo principal.
5. Confirme visualmente que o item de navegação da rota atual tem destaque
   diferente dos demais (rota ativa).
6. Este roteiro depende de sessão real para `/app/*` (ver "Como validar o
   shell interno localmente" acima) — sem Supabase configurado, apenas `/`
   e `/login` podem ser exercitadas em navegador. Ver
   [`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md) para o
   registro exato do que foi e não foi verificado em navegador na Sessão 3
   e [`docs/ACCESSIBILITY.md`](./docs/ACCESSIBILITY.md) para o
   comportamento esperado completo.

## Como resolver falhas comuns de instalação

- **Erro de versão do Node**: confirme a versão ativa com `node -v` e
  compare com `.nvmrc`. Se usar `nvm`, rode `nvm use`.
- **Lockfile inconsistente**: apague `node_modules` e rode `npm install`
  novamente. Não misture `npm` com `pnpm`/`yarn` neste projeto.
- **Erro de permissão no Windows**: execute o terminal sem privilégios
  elevados desnecessários; problemas de permissão geralmente indicam
  antivírus bloqueando `node_modules`.

## Como verificar a rota de saúde

Com o servidor rodando (`npm run dev` ou `npm run build && npm run start`):

```bash
curl http://localhost:3000/api/health
```

Resposta esperada (exemplo):

```json
{
  "status": "ok",
  "service": "av-qcm",
  "environment": "development",
  "timestamp": "2026-08-05T12:00:00.000Z"
}
```

## Como lidar com variáveis de ambiente ausentes

Nenhuma variável de ambiente é obrigatória para compilar ou rodar o
projeto: sem `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
o build passa normalmente e `/login` mostra uma mensagem explicando que o
Supabase ainda não está configurado, em vez de quebrar. Para simular um
ambiente específico, copie `.env.example` para `.env.local` e ajuste os
valores. Nunca versione `.env.local`.

## Como diagnosticar falha na CI

A CI (`.github/workflows/ci.yml`) roda exatamente os mesmos comandos do
fluxo local, na mesma ordem:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

Se a CI falhar (quando o repositório tiver remote e a CI rodar de fato):

1. Reproduza localmente com `npm ci` (não `npm install`) para replicar
   exatamente o lockfile usado pela CI.
2. Rode os comandos acima em sequência, na ordem exata do workflow, e
   identifique o primeiro que falha.
3. Confira a versão do Node (`node -v`) contra a versão do workflow
   (Node.js 24) e contra `.nvmrc`.
4. Se passar localmente mas falhar na CI, verifique diferenças de
   ambiente (variáveis, cache de `npm` desatualizado no runner) antes de
   suspeitar de flakiness.

## Como retornar à baseline sem apagar trabalho

Se uma sessão precisar descartar alterações locais não commitadas para
retomar de um estado limpo, **nunca use comandos destrutivos
diretamente**. Em vez disso:

1. Rode `git status` para ver o que seria afetado.
2. Se houver algo que talvez valha preservar, salve primeiro:
   `git stash push -u -m "descrição"` (o `-u` inclui arquivos não
   rastreados).
3. Só então volte à branch/commit desejado (`git checkout <branch>` ou
   `git checkout <commit>`).
4. Para recuperar o que foi guardado depois: `git stash list` e
   `git stash pop`.

Nunca use `git reset --hard`, `git clean -f` ou `git checkout -- .`
sem antes confirmar que nada relevante será perdido (ver `AGENTS.md`
seção 9).

## Cuidados ao editar migrations e o seed

- `supabase/migrations/*.sql` e `supabase/seed.sql` nunca devem conter
  senha, token, chave de API ou dado pessoal real de cliente/decisor —
  mesmo em ambiente local. `tests/security-docs.test.ts` varre o seed em
  busca de padrões óbvios de segredo, mas essa varredura é uma rede de
  segurança, não uma revisão manual substituível.
- Nunca rode `supabase/seed.sql` contra um banco que não seja local/de
  desenvolvimento — ele recria a organização QCM e o gestor `001` com
  IDs fixos, o que é intencional apenas para reprodutibilidade local.
- Ao adicionar uma nova migration, prefira um arquivo aditivo (`CREATE
TABLE`/`ALTER TABLE`/`CREATE INDEX` novos) em vez de editar uma
  migration antiga já referenciada em outra sessão — a única exceção
  aceita até agora foi a própria revisão do Dia 2, Sessão 2, que corrigiu
  a migration do Dia 2, Sessão 1 porque nada havia sido aplicado em
  nenhum ambiente real ainda (ver `DECISIONS.md`).
- Antes de considerar uma alteração de schema pronta, confira
  `docs/THREAT_MODEL.md` e `docs/RETENTION.md` — se a tabela nova lida
  com dado de cliente, isolamento por organização ou histórico que não
  pode ser apagado, ela provavelmente precisa de uma entrada em um dos
  dois documentos.

## Cuidados com RLS e a service role (Dia 2, Sessão 3)

- Desde esta sessão, as tabelas centrais têm Row Level Security
  habilitada (`supabase/migrations/20260807000002_rls_isolation.sql`,
  detalhado em `docs/RLS.md`). Isso muda como qualquer script/consulta
  manual precisa rodar: uma conexão comum (papel `authenticated`, sem
  `auth.uid()` resolvido) não vai enxergar nem alterar praticamente
  nada, porque nenhuma autenticação real existe ainda (Dia 3).
- A **service role key** do Supabase (quando o projeto remoto existir)
  ignora RLS por completo — é o equivalente a acesso irrestrito ao
  banco. Nunca deve ser usada no navegador, em código que roda no
  cliente, ou fora de rotas de backend estritamente controladas. Nunca
  deve ser colocada em `.env.example` com valor real (ver `AGENTS.md`
  seção 2) nem versionada em lugar nenhum.
- Seeds e migrations aplicados via `supabase db reset`/CLI normalmente
  rodam como um papel com privilégio de superusuário/dono do schema,
  que já ignora RLS — por isso `supabase/seed.sql` funciona mesmo com
  RLS habilitada, sem precisar simular um usuário autenticado.
- Ao testar uma política manualmente contra um Postgres real (fora do
  escopo desta sessão, mas relevante para o Dia 3), use
  `set role authenticated; set request.jwt.claims = '...';` ou
  equivalente do Supabase — nunca teste política de RLS conectado como
  superusuário, porque RLS não se aplica a esse papel e o teste vai
  "passar" mesmo com uma política quebrada.
- Se uma consulta que deveria funcionar começar a devolver zero linhas
  depois desta sessão, o primeiro lugar a olhar é `docs/RLS.md` seção 2
  (como a identidade é resolvida) — antes do Dia 3, `auth.uid()` não
  corresponde a ninguém, então esse comportamento é esperado, não um
  bug.

## Funções privilegiadas vivem no schema `private` (Dia 5, Sessão 2)

- As nove funções auxiliares de RLS (`current_app_user_id` e as demais
  `current_*`, `prevent_salesperson_project_field_changes`) e as duas de
  alocação de código (`next_manager_code`/`next_project_code`) foram
  movidas de `public` para `private`
  (`supabase/migrations/20260811175104_move_privileged_functions_to_private_schema.sql`/
  `20260811175107_harden_code_allocation_boundary.sql`). Qualquer consulta
  manual (`npx supabase db query --linked`) que precise chamar uma delas
  diretamente por nome precisa do prefixo `private.` — `select
current_organization_id();` sem qualificar não resolve mais (o
  `search_path` padrão não inclui `private`, de propósito).
- Uma migration nova que precise adicionar outra função auxiliar de
  autorização (não exposta a cliente) deve criá-la já em `private`, não
  em `public` — nunca depender de revogar `EXECUTE` depois.
- `private` nunca deve ser adicionado a `[api].schemas` em
  `supabase/config.toml` — isso reabriria a exposição via Data API que
  esta sessão fechou. Se um `config push` futuro alterar esse array,
  pare e revise antes de aplicar (mesmo cuidado já registrado na seção
  "Cuidados ao alterar papéis e permissões").
- **Dia 7, Sessão 1:** por causa da regra acima, o cliente Supabase JS do
  servidor (`supabase.rpc(...)`) **nunca** consegue chamar uma função
  `private.*` diretamente — o Data API só roteia para `public`/
  `graphql_public`, independente de `GRANT`. Qualquer função `private`
  que precise ser chamada pelo código da aplicação precisa de um wrapper
  fino em `public`, `security invoker`, que só repassa a chamada (exemplo
  real: `public.get_google_connection_credentials` →
  `private.get_google_credential_envelope`,
  `supabase/migrations/20260817154646_..._public_wrapper.sql`) — a
  checagem de autorização continua inteiramente dentro da função
  `private`, nunca duplicada no wrapper.

## Como rodar a verificação de RLS contra o Postgres remoto real (Dia 5, Sessão 2; corrigido na Sessão 3)

- `npm run verify:rls` (`scripts/verify-rls-remote.mjs` → roda
  `scripts/rls-persona-check.sql` e, em seguida, `scripts/
rls-persona-check-post.sql` numa segunda invocação separada — o CLI só
  imprime o resultado do último `select` de um arquivo, por isso são dois
  arquivos, não um) executa 37 asserções (as 28 originais + 9 novas do
  fluxo de projetos) contra o **Postgres remoto real do projeto
  vinculado**, simulando cada persona com `set local role authenticated`
  - `request.jwt.claim.sub`, dentro de uma transação sempre revertida
    (`begin; ... rollback;`). Requer o Supabase CLI logado e vinculado —
    mesmo pré-requisito de `db push`.
- **Isso não é um login real do Supabase Auth** — nenhuma conta é
  criada; é Postgres real testado com JWT simulada. Não confunda os
  dois no relato de uma sessão.
- **Corrigido no Dia 5, Sessão 3 — não consome mais código real:** até a
  Sessão 2, os fixtures de gestor/projeto passavam pelos triggers reais
  de alocação de código (chamando `nextval()` de verdade, não revertido
  por `ROLLBACK`), consumindo permanentemente `manager_code_seq`/
  `project_code_seq` a cada execução. `rls-persona-check.sql` agora
  desliga só os dois triggers de alocação, só durante o insert das
  fixtures (com código explícito fora do intervalo real), religa os dois
  antes de qualquer asserção e confirma a restauração lendo
  `pg_trigger.tgenabled` — ver `docs/RLS.md` seção 13. Verificado: 17→17
  e 23→23, zero fixture remanescente, 37/37 passando.
- **Custo residual aceito, documentado:** `alter table ... disable
trigger` toma um lock `ACCESS EXCLUSIVE` em `manager_profiles`/
  `projects` até o `rollback;` (poucos segundos, tabelas pequenas hoje) —
  evite rodar durante uso concorrente real da aplicação.
- Nunca rode `setval()` manualmente para "corrigir" uma sequência sem
  decisão explícita de Caio — mesmo princípio de nunca resetar uma
  sequência de produção para esconder um teste (`AGENTS.md`).
- **Dia 6, Sessão 1:** confirmar a correção de um bug crítico real em
  `create_client_project` (`docs/RLS.md` seção 14) exigiu uma chamada
  real com o trigger de alocação de código ativo, consumindo um
  `project_code` real — `project_code_seq` avançou de `23` para `24`.
  `manager_code_seq` não foi afetado. Não revertido via `setval()`.

## Como rodar a verificação opcional de conexão com o Trello (Dia 6, Sessão 1)

- `npm run verify:trello` (`scripts/verify-trello-connection.mjs`) só faz
  sentido depois de configurar `TRELLO_API_KEY`/`TRELLO_TOKEN` em
  `.env.local` — sem elas, o script informa isso e sai com sucesso (não é
  uma falha).
- Chama só `GET /1/members/me` e `GET /1/members/me/boards` — nunca cria,
  atualiza, arquiva ou apaga quadro, lista ou card. Não faz parte de
  `npm test` (depende de rede e de uma credencial real opcional).
- Como gerar `TRELLO_API_KEY`/`TRELLO_TOKEN`: `docs/TRELLO_INTEGRATION.md`
  seção 2.1 explica por que o par chave+token manual (não o fluxo
  interativo `/1/authorize`, nem OAuth 1.0) é o método correto para esta
  integração servidor-a-servidor com o workspace da própria QCM.
- Nunca cole a chave/token no chat — coloque diretamente em `.env.local`
  (nunca commitado) e rode o script localmente.

## Como configurar o provisionamento real do Trello (Dia 6, Sessão 2)

1. Gere a chave de API em `https://trello.com/power-ups/admin` (crie um
   Power-Up/App se ainda não tiver um; a chave fica na aba **API Key**).
2. Gere o token autorizando essa chave, abrindo no navegador (troque
   `{sua-chave}` pela chave do passo 1):
   `https://trello.com/1/authorize?expiration=never&scope=read,write&response_type=token&key={sua-chave}&name=AV%20QCM`
   — `expiration=never` e `scope=read,write` refletem a decisão registrada
   em `docs/TRELLO_INTEGRATION.md` seção 8.2 (Caio optou por token que
   nunca expira, usando a própria conta pessoal). Ajuste o parâmetro
   `expiration` se decidir revisar essa escolha depois.
3. Cole a chave e o token **direto em `.env.local`** (nunca neste chat,
   nunca em nenhum outro arquivo do repositório):
   ```
   TRELLO_API_KEY=...
   TRELLO_TOKEN=...
   ```
4. Opcional: rode `npm run verify:trello` para uma checagem rápida de
   leitura por linha de comando, ou abra `/app/configuracoes/trello`
   logado como proprietário/administrador — a tela faz a mesma
   verificação ao vivo a cada carregamento (nunca em cache) e mostra a
   identidade autenticada e os workspaces acessíveis.
5. Provisionar um quadro real e projetar uma tarefa real são sempre ações
   manuais, com confirmação explícita na própria tela — nenhum script
   ou comando cria objetos reais no Trello sozinho.
6. Para revogar o token (vazamento, troca de conta etc.):
   `https://trello.com/u/{seu-usuario}/account` → **Applications** →
   **Revoke**, gerar um novo pelo passo 2, e atualizar `TRELLO_TOKEN` em
   `.env.local` — nunca uma ação automática da AV.

## Como criar o usuário real de Caio no Supabase (Dia 3+)

> **Executado no Dia 5, Sessão 1** contra o projeto real
> `qcm-creative-factory` — ver [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md)
> seção 6 para o registro do que foi feito (sem nenhum segredo). O roteiro
> abaixo permanece como referência para recriar o vínculo em outro
> ambiente (ex.: um segundo projeto de desenvolvimento, ou um usuário de
> teste adicional).

1. Criar um projeto Supabase (console do Supabase, fora deste
   repositório).
2. Aplicar as migrations em `supabase/migrations/`, na ordem dos nomes
   (`20260807000001_core_schema.sql`, `20260807000002_rls_isolation.sql`,
   `20260808000001_auth_users_rosa.sql`), contra o Postgres desse
   projeto.
3. Aplicar `supabase/seed.sql` — cria a organização QCM Digital, os cinco
   papéis do sistema, e Caio Lyra como usuário/gestor `001` com
   `assistant_name = 'Rosa'`.
4. No painel de Authentication do Supabase (ou via API administrativa),
   criar um usuário real para `caiolyra.up@gmail.com`, com uma senha
   definida diretamente no painel — nunca neste repositório, em nenhum
   arquivo, commit ou log.
5. Copiar o UUID gerado para esse usuário (`auth.users.id`) e rodar, uma
   única vez, contra o mesmo projeto:
   ```sql
   update app_users
   set auth_user_id = '<uuid-do-usuario-criado-no-passo-4>'
   where email = 'caiolyra.up@gmail.com';
   ```
6. Confirmar que Caio tem os papéis esperados
   (`select roles.code from user_roles join roles on roles.id = user_roles.role_id join app_users on app_users.id = user_roles.user_id where app_users.email = 'caiolyra.up@gmail.com';`
   deve incluir `owner`, `administrator` e `manager`) e que
   `manager_profiles.manager_code = '001'` para ele.
7. Preencher `.env.local` (nunca `.env.example`) com
   `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   reais desse projeto, e entrar pela tela `/login` com o e-mail e a
   senha definidos no passo 4.
8. Verificar que `/app` carrega o perfil (não redireciona de volta para
   `/login`) e mostra e-mail, código de gestor, papéis e assistente
   virtual.
9. Confirmar que a assistente virtual exibida é "Rosa" e que
   "Acesso administrativo (Rosa)" aparece como "Sim" — isso confirma que
   o papel `owner`/`administrator` foi resolvido a partir do banco, não
   de um valor fixo no código.

## Cuidados ao alterar papéis e permissões (Dia 3, Sessão 2)

- A matriz de permissões vive em código
  (`src/lib/permissions/catalog.ts`, `src/lib/permissions/matrix.ts`) —
  editar quem tem qual permissão é uma mudança de código normal
  (revisável em diff, coberta por `tests/permissions.test.ts`), não uma
  migration. Ver `docs/PERMISSIONS.md` para o significado de cada
  permissão antes de mudar a matriz.
- **Nunca** remova a checagem `isProtectedOwnerRoleRemoval` de
  `canChangeUserRoles` (`src/server/auth/authorize.ts`) para "resolver"
  um caso de uso — essa é a única barreira de aplicação que impede
  alguém (inclusive um administrador, inclusive o próprio Proprietário
  por engano) de remover o papel `owner` de quem o tem. Se um caso de
  uso legítimo parecer exigir isso, é sinal de que o caso de uso precisa
  ser repensado, não a proteção.
- Adicionar uma permissão nova ao catálogo não a concede a ninguém
  automaticamente — é preciso adicioná-la também a
  `ROLE_PERMISSIONS` no papel certo, em `src/lib/permissions/matrix.ts`.
  O padrão é negação por padrão: uma permissão só existente no catálogo,
  sem estar em nenhuma lista de papel, nunca é concedida a ninguém.
- A matriz de permissões em código nunca deve conceder algo que a RLS
  (`docs/RLS.md`) negaria — ela pode ser igual ou mais restritiva que a
  RLS, nunca mais permissiva. Antes de conceder uma permissão nova a um
  papel, confira a política de RLS da tabela envolvida.
- Toda ação da lista de ações sensíveis (`docs/PERMISSIONS.md` seção 6)
  deve, quando a funcionalidade real for implementada, exigir
  confirmação explícita do usuário e gravar um evento em `audit_logs`
  antes/junto do efeito — nunca depois, nunca "opcionalmente".

## Checklist manual para validar login real no Supabase (Dia 3, Sessão 3)

> Todos os testes automatizados do Dia 3 (`tests/auth.test.ts`,
> `tests/rls.test.ts`, `tests/permissions.test.ts`,
> `tests/authorize.test.ts`, `tests/access-scenarios.test.ts`) são
> unitários/estáticos — provam que a lógica está correta, não que o
> Supabase real vai se comportar assim. Quando um projeto Supabase
> remoto existir (ver seção anterior, "Como criar o usuário real de
> Caio no Supabase"), rode este checklist manual antes de considerar o
> Dia 3 validado ponta a ponta. Detalhe de cada item em
> `docs/ACCESS_TEST_PLAN.md` seção 5.

1. **Login de Caio funciona.** Entrar em `/login` com o e-mail/senha
   reais de Caio; `/app` deve carregar (não redirecionar de volta),
   mostrando código de gestor `001` e assistente "Rosa".
   **Executado no Dia 5, Sessão 1 — confirmado, com duas correções pelo
   caminho** (ver `DECISIONS.md`): o provedor de e-mail do Auth estava
   desligado no projeto reaproveitado (ativado por Caio no Dashboard) e
   `getCurrentUser()` tratava `roles(code)`/`manager_profiles(manager_code)`
   como array quando o PostgREST real devolve objeto único — corrigido em
   `src/server/auth/current-user.ts`, com tipos reais do banco gerados
   (`src/types/database.ts`) para pegar esse tipo de erro em `tsc` daqui
   pra frente.
2. **`/app/admin` e `/app/rosa` liberam para Caio.** Ambas as rotas
   devem mostrar o conteúdo normal (não "Acesso negado").
   **Executado no Dia 5, Sessão 1 — confirmado por Caio, ambas carregam
   normalmente.**
3. **Um segundo usuário sem papel administrativo é bloqueado.** Criar
   (manualmente, no painel do Supabase) um segundo usuário de teste,
   vinculá-lo a um `app_users` sem papel `owner`/`administrator`, e
   confirmar que `/app/admin`/`/app/rosa` mostram "Acesso negado" para
   ele, mas `/app` continua acessível.
   **Não executado nesta sessão** — só a conta de Caio existe; fica para
   uma sessão futura com mais fixtures de usuário (ver `TASKS.md`
   "Dívidas técnicas").
4. **Um gestor não lê o projeto de outro gestor.** Com dois usuários
   com papel `manager`, cada um com um projeto atribuído
   (`project_assignments.is_current = true`), confirmar por uma
   consulta autenticada (não como superusuário — ver seção anterior
   "Cuidados com RLS") que o gestor A recebe zero linhas ao tentar ler o
   projeto do gestor B.
   **Não executado nesta sessão** — mesma razão do item 3; não há
   projeto nenhum criado ainda (Dia 5 em diante cria projetos/carteira).
5. **Login com credencial inválida mostra erro tratável.** Tentar
   `/login` com senha errada deve mostrar a mensagem de erro da
   aplicação, não uma página de erro não tratada do Next.js.
   **Executado indiretamente no Dia 5, Sessão 1** — a primeira tentativa
   de login (antes do provedor de e-mail ser reativado) mostrou "E-mail ou
   senha inválidos" corretamente, sem tela de erro não tratada.
6. **Logout encerra a sessão de fato.** Depois de `/logout`, acessar
   `/app` deve redirecionar para `/login` novamente.
   **Executado no Dia 5, Sessão 1 — confirmado por Caio: logout volta
   para `/login`, e um novo login funciona normalmente em seguida.**

Itens 1, 2, 5 e 6 executados e confirmados no Dia 5, Sessão 1, com a
conta real de Caio. Itens 3 e 4 continuam pendentes de mais usuários de
teste reais — ver `docs/SUPABASE_REMOTE.md` seção 10.

## Como testar o login localmente sem um Supabase real

Sem `.env.local` preenchido, `/login` mostra a mensagem "Supabase ainda
não está configurado" em vez de quebrar — isso é esperado e testado em
`tests/auth.test.ts`. Para testar o fluxo completo, é necessário um
projeto Supabase real (local via `supabase start`, quando o CLI estiver
instalado, ou remoto) e seguir os passos da seção anterior.

## O que ainda não existe

- Um projeto Supabase remoto conectado. O código de autenticação
  (Supabase Auth SSR, clientes `browser`/`server`/`proxy`, `/login`,
  `/auth/callback`, `/logout`, `/app`) existe desde o Dia 3, Sessão 1,
  mas nenhuma conta real foi criada e nenhuma credencial foi usada nesta
  sessão.
- Qualquer integração externa (OpenAI, Anthropic, Google, Trello,
  Cremona, Meta Ads). O schema físico e a RLS existem localmente
  (`supabase/migrations/`) desde o Dia 2.
- Cadastro público, portal de cliente e painel administrativo completo
  da Rosa — a matriz de permissões e a experiência documentada existem
  desde o Dia 3, Sessão 2 (`docs/PERMISSIONS.md`,
  `docs/ADMIN_EXPERIENCE.md`), mas `/app/admin`/`/app/rosa` continuam
  rotas mínimas; painel completo é Dia 4 em diante.
- Validação real (não estática) de que cada papel é bloqueado/permitido
  como esperado — o Dia 3, Sessão 3 provou a lógica com testes por
  persona (`docs/ACCESS_TEST_PLAN.md`), mas o checklist manual desta
  seção ainda não foi executado contra um Supabase de verdade.
- Deploy configurado (Vercel). A CI local existe (`.github/workflows/
ci.yml`) mas ainda não foi executada no GitHub — não há remote
  configurado.

## Operação Trello: reconciliação, retry e rotação de token (Dia 6, Sessão 3)

1. Antes de qualquer mutação real, rodar `npm run verify:trello`. O script
   só confirma presença/validade das credenciais e identidade básica; ele
   não deve imprimir segredo nem criar recurso.
2. Abrir `/app/configuracoes/trello`. A tela mostra a AV como fonte da
   verdade, ausência de background sync e ausência de webhook ativo.
3. Para um card vinculado, abrir o detalhe da tarefa e rodar a prévia de
   reconciliação. A prévia é somente leitura e deve listar o que a AV
   espera, o que o Trello contém e o que será alterado.
4. Aplicar correção só com confirmação explícita. Se o card estiver
   ausente, usar a ação separada de recriação; se o ID salvo estiver
   antigo mas o marcador achar exatamente um card, usar reparo de
   mapeamento; se houver múltiplos marcadores, resolver manualmente no
   Trello antes de continuar.
5. Falhas retryable (`network`, `timeout`, 429, 5xx) voltam para retry
   limitado com backoff persistido. Não há sleep longo dentro de Server
   Action e não há loop infinito. "Tentar agora" é sempre uma ação manual
   de owner/admin.
6. Para rotação/revogação de token: revogar o token antigo no Trello,
   gerar novo token fora do repositório, atualizar somente `.env.local` ou
   o ambiente seguro equivalente, rodar `npm run verify:trello`, depois
   rodar uma prévia de reconciliação antes de qualquer mutação.
7. Não registrar webhook enquanto não houver deployment HTTPS público. O
   plano futuro fica em `docs/TRELLO_WEBHOOK_PLAN.md`.

## Como configurar a conexão real com o Google Workspace (Dia 7, Sessão 1)

1. Checklist completo de configuração manual no Google Cloud Console:
   `docs/GOOGLE_WORKSPACE.md` seção 10 (projeto dedicado, tela de
   consentimento, ativar Drive API/Forms API, criar credencial OAuth tipo
   Web, registrar a URI de callback exata).
2. Preencher em `.env.local` (nunca em `.env.example`, nunca neste chat):
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `GOOGLE_REDIRECT_URI=http://localhost:3000/api/google/oauth/callback`
   e `GOOGLE_TOKEN_ENCRYPTION_KEY` (32 bytes em base64, gerar com
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`).
3. Logado como `owner` (só `owner` tem `google.manage`), abrir
   `/app/configuracoes/google` e clicar "Conectar" — a AV redireciona
   para o Google, Caio autoriza com a própria conta, o Google redireciona
   de volta para `/api/google/oauth/callback`.
4. Confirmar na tela: status "Conectado", a conta Google correta, escopo
   exibido é só `https://www.googleapis.com/auth/drive.file`.
5. Rodar `npm run verify:google` para uma checagem read-only por linha de
   comando — decifra a credencial armazenada, renova o access token,
   confirma o escopo real via `/tokeninfo` e a identidade via
   `about.get`. Requer o Supabase CLI logado/vinculado (mesmo
   pré-requisito de `npm run verify:rls`), porque o script lê o envelope
   cifrado via `supabase db query --linked`, não pelo Data API.
6. "Verificar conexão" na própria tela faz a mesma checagem com a sessão
   real do owner e grava o resultado (`last_verified_at`); `npm run
verify:google` é um diagnóstico de linha de comando independente, que
   nunca grava nada no banco.
7. Para desconectar: marcar a caixa de confirmação explícita e clicar
   "Desconectar" — revoga o acesso no Google (melhor esforço) e sempre
   marca a conexão local como desconectada, mesmo se a revogação no
   Google falhar.
8. Para reautorizar (ex.: acesso revogado do lado do Google, escopo
   insuficiente): clicar "Reautorizar" — mesmo fluxo de "Conectar",
   atualiza a mesma linha lógica da conexão.
9. Nunca cole `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_ENCRYPTION_KEY`, o
   código de autorização, o access token ou o refresh token em chat, log,
   print ou documentação — só em `.env.local`.

## Como provisionar pastas reais no Google Drive (Dia 7, Sessão 2)

1. Confirmar que a conexão está `Conectada` em `/app/configuracoes/google`
   (ver seção anterior).
2. Abrir `/app/configuracoes/google/drive`, digitar o código de 5 dígitos
   de um projeto **real** já existente na AV e clicar "Pré-visualizar" —
   nenhuma pasta é criada só por pré-visualizar.
3. Conferir a prévia exata: conta Google, projeto, os 10 nomes de pasta
   na ordem aprovada, total de pastas.
4. Marcar a caixa de confirmação (nomeia conta, projeto, nomes e o fato
   de que a ação é real) e clicar "Provisionar pastas reais" — só
   `owner` vê esse formulário.
5. Repetir o provisionamento a qualquer momento é seguro: pastas já
   `active` são devolvidas como estão, nunca recriadas.
6. "Verificar árvore no Drive real" roda uma checagem read-only
   (`files.get` por pasta mapeada) e atualiza o estado de cada uma sem
   corrigir nada automaticamente.
7. `npm run verify:drive` é o diagnóstico de linha de comando
   equivalente, independente da sessão do navegador — requer o Supabase
   CLI logado/vinculado, mesmo pré-requisito de `verify:rls`/
   `verify:google`.
8. Se o app OAuth estiver em Testing (padrão desta sessão —
   `docs/GOOGLE_DRIVE.md` seção 3), o refresh token expira em ~7 dias;
   reautorizar em `/app/configuracoes/google` resolve sem perder nenhum
   mapeamento já provisionado.
9. Uma pasta marcada `missing`/`ambiguous`/`error` nunca é corrigida
   automaticamente — resolver manualmente no Drive real antes de tentar
   provisionar de novo (checklist completo em `docs/GOOGLE_DRIVE.md`
   seção 10).

## Como provisionar o formulário real de onboarding no Google Forms (Dia 7, Sessão 3)

1. Confirmar que a conexão está `Conectada` em `/app/configuracoes/google`
   e que a árvore de pastas do projeto já está `active`, incluindo `01 —
Onboarding` (`/app/configuracoes/google/drive`) — o provisionamento de
   Form bloqueia se a pasta de destino não estiver pronta.
2. Abrir `/app/configuracoes/google/forms`, digitar o código de 5 dígitos
   de um projeto **real** já existente na AV e clicar "Pré-visualizar" —
   nenhum Form é criado só por pré-visualizar.
3. Conferir a prévia exata: conta Google, projeto, template aprovado
   completo (seções, perguntas, contagens), título do Form, nome do
   arquivo no Drive, pasta de destino, total de recursos reais criados
   (sempre 1).
4. Marcar a caixa de confirmação (nomeia conta, projeto real, template,
   contagem de perguntas e o fato de que a ação cria um Form real não
   publicado) e clicar "Provisionar formulário real" — só `owner` vê
   esse formulário.
5. Repetir o provisionamento a qualquer momento é seguro: um Form já
   `active_unpublished` é devolvido como está, nunca recriado.
6. "Verificar formulários no Google real" roda uma checagem read-only
   (`forms.get` + Drive `files.get` por Form mapeado) e atualiza o estado
   de cada um sem corrigir nada automaticamente.
7. `npm run verify:forms` é o diagnóstico de linha de comando
   equivalente, independente da sessão do navegador — requer o Supabase
   CLI logado/vinculado, mesmo pré-requisito de `verify:rls`/
   `verify:google`/`verify:drive`.
8. Se o app OAuth estiver em Testing, o refresh token expira em ~7 dias;
   reautorizar em `/app/configuracoes/google` resolve sem perder nenhum
   mapeamento de Form já provisionado.
9. Um Form marcado `missing`/`ambiguous`/`drifted`/`error` nunca é
   corrigido automaticamente — resolver manualmente no Google Forms/Drive
   real antes de tentar provisionar de novo (checklist completo em
   `docs/GOOGLE_FORMS.md` seção 12).
10. O formulário provisionado permanece **não publicado** — publicar
    manualmente ou implementar ingestão de resposta exige a decisão
    pendente `Q-GFM-01` (`docs/OPEN_QUESTIONS.md`), nunca uma
    consequência automática deste fluxo.
