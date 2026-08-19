# ARCHITECTURE.md — AV da QCM

> O domínio de negócio que esta arquitetura serve está formalizado em
> [`docs/DOMAIN.md`](./docs/DOMAIN.md); o mapa de módulos, em
> [`docs/MODULES.md`](./docs/MODULES.md).

## Visão geral

A AV da QCM é um **monólito modular** construído com **Next.js (App
Router)**, preparado para implantação futura na **Vercel**. Nesta sessão
existe apenas a fundação técnica: nenhuma integração externa está
implementada.

```mermaid
flowchart LR
    subgraph Client[Navegador do funcionário]
        UI[Interface Next.js]
    end

    subgraph App[AV da QCM - monólito modular]
        Frontend[src/app + src/components]
        Domain[src/server + src/lib]
        Health[/api/health/]
    end

    subgraph Future[Planejado - sessões futuras]
        DB[(Supabase / PostgreSQL)]
        AI[Camada de IA - Vercel AI SDK]
        Workflows[Vercel Workflow]
        Drive[Google Drive]
        Trello[Trello]
    end

    UI --> Frontend
    Frontend --> Domain
    Domain --> Health
    Domain -.futuro.-> DB
    Domain -.futuro.-> AI
    Domain -.futuro.-> Workflows
    Domain -.futuro.-> Drive
    Domain -.futuro.-> Trello
```

## Camadas e limites

Quatro camadas conceituais, hoje mapeadas dentro de um único monólito
Next.js (nenhuma delas vira serviço separado sem decisão registrada em
`DECISIONS.md`):

- **Interface (`src/app`, `src/components`)**: páginas, layouts e
  componentes. Fala português para o usuário final. Não contém regra de
  negócio — apenas apresentação e composição. Consome o domínio, nunca o
  contrário.
- **Domínio (`src/server`, futuramente organizado por módulo de
  `MODULES.md`)**: regras de negócio, invariantes e transições de estado
  descritas em `DOMAIN.md`. Não sabe renderizar nada nem como uma
  integração externa específica funciona.
- **Aplicação (`src/lib`, orquestração dentro de `src/server`)**:
  coordena casos de uso — chama domínio, integrações e persistência na
  ordem certa. `src/lib` guarda utilitários genéricos e sem estado.
- **Infraestrutura/integrações (futuro, ex.: `src/server/integrations/*`)**:
  Supabase, provedores de IA, Trello, Google, Cremona, Meta Ads. Cada
  integração é isolada atrás de uma interface própria, para que o domínio
  nunca dependa diretamente de uma API externa.
- **Configuração (`src/config`)**: constantes e configuração pública da
  aplicação. Nunca contém segredos.
- **Tipos (`src/types`)**: contratos de dados compartilhados entre
  camadas.

### Shell e arquitetura da informação — Dia 4, Sessão 2

O shell interno usa `src/app/app/layout.tsx` como layout comum e centraliza a
navegação em `src/config/navigation.ts`. A estrutura de cada área operacional
vive em `src/config/information-architecture.ts`, evitando rótulos e propósitos
espalhados entre páginas.

As rotas usam Server Components por padrão, `next/link` para navegação interna
e mantêm autorização server-side nas áreas restritas: `/app/rosa` usa
`canUseRosa()` e `/app/admin` usa `canAccessAdminArea()`. As páginas de
Clientes, Produção, Aprovações, Relatórios, Reuniões, Carteira e Configurações
renderizam `OperationalRoutePage`, mas cada uma recebe seções, ações futuras e
conexões próprias. `/app/clientes/[projectCode]` existe como modelo estrutural
do Cliente 360 e aguarda `params` como `Promise`, conforme o App Router atual.

### Acessibilidade e responsividade do shell — Dia 4, Sessão 3

O shell ganhou dois novos Client Components pequenos e dedicados —
`src/components/app/NavLink.tsx` (marca `aria-current="page"` via
`usePathname()`) e `src/components/app/MobileNav.tsx` (drawer de navegação
para telas abaixo do breakpoint `lg`, com `aria-expanded`, `Escape`,
travamento de foco e retorno de foco ao botão de origem) — o restante do
shell (`AppShell`, `Sidebar`, `Topbar`, `OperationalRoutePage`) permanece
Server Component. `Sidebar` continua a única fonte de filtragem de
navegação por permissão (`navigationByGroup()` + `hasAnyPermission`); o
drawer mobile recebe os grupos já filtrados como prop serializável, sem
reimplementar checagem de permissão no cliente. Detalhamento completo em
[`docs/ACCESSIBILITY.md`](./docs/ACCESSIBILITY.md) e evidência de
verificação em navegador em
[`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md).

## Next.js e Vercel

- App Router com `src/` e alias `@/*`.
- Estrutura compatível com deploy na Vercel sem configuração adicional além
  de variáveis de ambiente.
- Nenhum deploy foi realizado nesta sessão.

## Supabase e migrations (Dia 2 em diante)

Será a fonte de PostgreSQL, autenticação e armazenamento interno da AV. O
banco da AV é a **fonte principal da verdade** da organização — dados
importados de ferramentas externas (Trello, planilhas do Meta Ads) são
sincronizados para dentro dele, não o contrário.

- **Estratégia de schema:** SQL puro versionado em `supabase/migrations/`,
  uma migration por incremento de schema, nomeada
  `<timestamp>_<descrição>.sql` (convenção do Supabase CLI). Nenhuma
  ferramenta de ORM/ODM gera o schema; o SQL é a fonte da verdade do
  formato dos dados, revisável em diff como qualquer outro código.
- **Dia 2, Sessão 1:** primeira migration
  (`supabase/migrations/20260807000001_core_schema.sql`) com as entidades
  centrais (organização, usuários internos, papéis, código de gestor,
  clientes/decisores, projetos, histórico de atribuição, cascas de
  onboarding/formulário de design, auditoria). Detalhe completo em
  `DATA_MODEL.md`, seção "Modelo físico".
- **Ambiente local:** as migrations rodam contra um Postgres local
  (Supabase CLI/`supabase start`, quando instalado) ou qualquer Postgres
  compatível. **Dia 5, Sessão 1:** um projeto Supabase remoto real
  (`qcm-creative-factory`) foi conectado e todas as migrations existentes
  foram confirmadas aplicadas nele — ver
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md). Continua não
  havendo credencial real em nenhum arquivo versionado deste repositório
  (`.env.local` fica só na máquina local, ignorado por `.gitignore`).
- **Seed local:** `supabase/seed.sql` cria a organização QCM e o usuário
  Caio Lyra (gestor `001`) para desenvolvimento local. Não contém
  segredo — é dado de organização/usuário, não credencial.
- **RLS:** deliberadamente ainda não implementada. Toda tabela sensível
  já carrega `organization_id` para que a Sessão 3 do Dia 2 adicione
  políticas sem precisar alterar o formato das tabelas. A lista de
  trabalho completa para a Sessão 3 (quais tabelas, qual escopo por
  papel, quais testes) vive em `DATA_MODEL.md`, seção "Preparação para
  RLS".
- **Autenticação:** implementada no código a partir do Dia 3, Sessão 1
  (ver seção "Supabase Auth SSR (Dia 3, Sessão 1)" abaixo). A migration
  do Dia 2 não dependia de `auth.users` do Supabase nem de qualquer
  mecanismo de sessão; a migration do Dia 3 adiciona apenas
  `app_users.assistant_name`, ainda sem referência a `auth.users`.
- **Dia 2, Sessão 2 (revisão de segurança e retenção):** revisou o
  schema da Sessão 1 e corrigiu inconsistências pequenas e seguras
  (histórico de atribuição agora append-only por trigger, índice único
  garantindo um único gestor atual por projeto, consistência entre
  decisor e empresa do projeto — ver `DATA_MODEL.md`, seção "Revisão de
  segurança e consistência"). Modelo de ameaças completo em
  [`docs/THREAT_MODEL.md`](./docs/THREAT_MODEL.md); política de
  retenção em [`docs/RETENTION.md`](./docs/RETENTION.md). RLS final,
  autenticação e integrações continuam fora de escopo.
- **Dia 2, Sessão 3 (RLS e isolamento):** primeira versão funcional de
  Row Level Security aplicada em
  `supabase/migrations/20260807000002_rls_isolation.sql` — RLS
  habilitada nas doze tabelas do schema físico, com políticas por papel
  (Proprietário/Rosa, Administrador, Gestor/Operacional, Vendedor) e
  oito funções auxiliares de autorização (`security definer`,
  `search_path` fixo). Coluna `app_users.auth_user_id` adicionada como
  preparação para o Supabase Auth do Dia 3, sem login real ainda.
  Detalhamento completo em [`docs/RLS.md`](./docs/RLS.md). Ainda sem
  conexão com Supabase remoto, autenticação real ou validação contra um
  Postgres de verdade — as políticas são validadas por leitura e por
  testes de string (`tests/rls.test.ts`) nesta sessão.
- **Dia 5, Sessão 1 (grants do Data API):** RLS sozinha deixou de ser
  suficiente para uma tabela nova ser alcançável pela API do Supabase —
  desde 30/05/2026, um `GRANT` explícito por tabela também é exigido.
  `supabase/migrations/20260809162334_data_api_grants.sql` concede a
  `authenticated` exatamente as operações que a RLS já permite (nunca
  mais), e duas migrations adicionais corrigem um privilégio legado amplo
  herdado do projeto Supabase reaproveitado e fecham a execução direta
  das funções auxiliares de RLS por `anon`. Grant e RLS continuam duas
  camadas independentes: uma falta de `GRANT` barra a consulta antes de
  RLS ser sequer consultada. Detalhe completo em
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md).
- **Dia 5, Sessão 2 (endurecimento de autorização):** as nove funções
  `security definer` mencionadas acima, mais as de alocação de código,
  saíram de `public` para um schema `private` nunca exposto ao Data API
  (`[api].schemas` continua só `public`/`graphql_public`) — fecha o
  achado do advisor de exposição via RPC sem trocar `security definer`
  por `security invoker` nem revogar o `EXECUTE` de que a própria RLS
  depende. Alocação de código de gestor/projeto deixou de ser `DEFAULT`
  de coluna (avaliado antes do `with check` de RLS) e passou a ser um
  trigger que autoriza antes de consumir a sequência. `audit_logs` não
  aceita mais ator nulo em insert comum; dois triggers novos impedem
  organização sem proprietário; diretório de `app_users` restrito a quem
  tem papel reconhecido. Detalhe completo em [`docs/RLS.md`](./docs/RLS.md)
  seção 12.

## Supabase Auth SSR (Dia 3, Sessão 1)

Login interno por e-mail e senha, usando os pacotes oficiais
`@supabase/ssr` e `@supabase/supabase-js` — nenhum pacote antigo de
`auth-helpers`. Estratégia adotada, alinhada à documentação atual do
Supabase:

- **Três clientes** em `src/lib/supabase/`: `browser.ts`
  (`createBrowserClient`, para Client Components), `server.ts`
  (`createServerClient` com cookies via `next/headers`, para Server
  Components/Server Actions/Route Handlers) e `proxy.ts`
  (`createServerClient` ligado aos cookies do `NextRequest`/
  `NextResponse`, usado pelo proxy).
- **Cookies via `getAll`/`setAll`** — o padrão atual da documentação do
  `@supabase/ssr` (não o antigo `get`/`set`/`remove` individual).
- **`src/proxy.ts`**, não `middleware.ts` — Next.js 16 renomeou
  Middleware para Proxy (mesmo mecanismo, `export function proxy()` e
  `export const config = { matcher }`). Ele só atualiza a sessão e
  redireciona para `/login` quem tenta acessar uma rota interna
  (`/app`) sem sessão; nenhuma lógica de autorização por papel roda ali
  — isso é responsabilidade do servidor/banco (`src/server/auth`,
  RLS).
- **`supabase.auth.getClaims()`**, não `getSession()`, para decidir
  acesso — `getClaims()` valida o JWT (ou verifica localmente com as
  chaves de assinatura do projeto) em vez de confiar em um valor lido
  direto de um cookie que o cliente poderia adulterar.
- **Variáveis de ambiente:** `NEXT_PUBLIC_SUPABASE_URL` e
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (nome atual da documentação do
  Supabase para a chave pública; `SUPABASE_SERVICE_ROLE_KEY` documentada
  em `.env.example` mas nunca usada em código que roda no navegador).
- **Sem cadastro público:** `/login` só tem formulário de e-mail/senha;
  contas são provisionadas manualmente no Supabase Auth e vinculadas a
  `app_users.auth_user_id` (ver `RUNBOOK.md`) — decisão registrada em
  `DECISIONS.md`.
- **Papéis nunca vêm de `user_metadata`:** `src/server/auth/current-user.ts`
  resolve o usuário e seus papéis consultando `app_users`/`user_roles`/
  `roles` diretamente, os mesmos dados que a RLS usa (`docs/RLS.md`).
  `user_metadata` é editável pelo próprio usuário e nunca é lido para
  decidir permissão.
- **Sem quebra sem configuração:** todo acesso a
  `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  passa por `src/lib/supabase/env.ts`, que lança um erro específico
  (`SupabaseNotConfiguredError`) capturado pela página `/login` para
  mostrar uma mensagem clara em vez de quebrar o build ou a navegação.
- **O que esta sessão não faz:** não cria nem conecta um projeto
  Supabase remoto, não implementa cadastro público, não implementa a
  matriz administrativa completa da Rosa (Dia 3, Sessão 2) e não altera
  as políticas de RLS além do necessário para preparar o vínculo com
  `auth.uid()` (que já existia desde o Dia 2, Sessão 3).

## Matriz de permissões (Dia 3, Sessão 2)

Camada de autorização de aplicação, em código, sobre a base já
estabelecida pela RLS (Dia 2, Sessão 3) e pelo login (Dia 3, Sessão 1):

- **Onde vive:** `src/types/permissions.ts` (formatos), `src/lib/permissions/catalog.ts`
  (catálogo de permissões e ações sensíveis), `src/lib/permissions/matrix.ts`
  (`ROLE_PERMISSIONS`, união para múltiplos papéis),
  `src/server/auth/permissions.ts` (`hasPermission`/`hasAnyPermission`/
  `hasAllPermissions`) e `src/server/auth/authorize.ts` (regras
  compostas: proteção do proprietário, acesso administrativo/Rosa,
  conversas corporativas, modo "ver como usuário", ações sensíveis).
  Detalhamento completo em [`docs/PERMISSIONS.md`](./docs/PERMISSIONS.md).
- **Relação com a RLS:** a RLS continua sendo a única barreira que
  realmente impede um acesso indevido no banco, mesmo com um bug de
  aplicação (`docs/RLS.md`). A matriz de permissões em código decide o
  que a **interface oferece** (que botão mostrar, que rota liberar, que
  ação pedir confirmação) e pode ser igual ou mais restritiva que a
  RLS, nunca mais permissiva — nenhuma permissão de aplicação libera
  algo que a RLS negaria. Onde a matriz é deliberadamente mais estrita
  (ex.: `projects.archive`/`.reactivate` restritas a Proprietário/
  Administrador, embora a RLS hoje permitisse um gestor atribuído mudar
  `stage` para `archived`), isso é uma decisão de produto documentada
  em `docs/PERMISSIONS.md`, não uma lacuna de segurança.
- **Papéis nunca vêm de `user_metadata`:** os papéis efetivos de um
  usuário continuam vindo de `user_roles`/`roles` via
  `src/server/auth/current-user.ts` (Dia 3, Sessão 1); a matriz só
  traduz esse conjunto de papéis em permissões concretas.
- **Rotas mínimas:** `/app/admin` e `/app/rosa`
  (`src/app/app/admin/page.tsx`, `src/app/app/rosa/page.tsx`) usam
  `canAccessAdminArea`/`canUseRosa` e mostram uma mensagem de acesso
  negado quando a permissão falta — ainda não são o painel completo
  (Dia 4 em diante).
- **O que esta sessão não faz:** não cria tabela nova de permissões no
  banco (decisão registrada em `DECISIONS.md`), não implementa chat com
  IA, não implementa a funcionalidade real de transferência de projeto
  ou alteração de papéis com efeito no banco — só o contrato de
  permissão, proteção e auditoria que essas funcionalidades vão usar.

## Shell interno (Dia 4, Sessão 1)

A área interna da aplicação passou a usar um shell compartilhado em
`src/app/app/layout.tsx`. Esse layout chama `getCurrentUser()` no servidor,
redireciona acesso sem sessão para `/login?next=/app`, evita cache indevido com
`dynamic = "force-dynamic"` e envolve todas as rotas internas em `AppShell`.

Componentes reutilizáveis vivem em `src/components/app/`: `AppShell`,
`Sidebar`, `Topbar`, `PageHeader`, `StatusBadge`, `StateBlock`, `MetricTile`,
`TaskList`, `ProjectSwitcher`, `AssistantPanel` e `PlaceholderPage`. A
navegação obrigatória vive em `src/config/navigation.ts`.

Rotas criadas/preparadas nesta sessão: `/app`, `/app/av`, `/app/clientes`,
`/app/producao`, `/app/aprovacoes`, `/app/relatorios`, `/app/reunioes`,
`/app/carteira`, `/app/configuracoes`, `/app/admin` e `/app/rosa`.
`/app/rosa` continua usando `canUseRosa()`; `/app/admin` continua usando
`canAccessAdminArea()`. As telas usam estados honestos de ausência ou
indisponibilidade, sem dados fictícios operacionais e sem qualquer consulta real
a Supabase, IA ou integrações externas.

## Integração Auth + Permissões + RLS (Dia 3, Sessão 3)

As três camadas de segurança do Dia 3 formam uma única cadeia, cada elo
implementado e testado em uma sessão diferente, mas coerente de ponta a
ponta:

```
auth.uid() (Supabase Auth SSR, Dia 3 Sessão 1)
  → app_users.auth_user_id (Dia 2 Sessão 3)
    → app_users.id / organization_id / roles (getCurrentUser(), Dia 3 Sessão 1)
      → permissionsForRoles(roles) (matriz em código, Dia 3 Sessão 2)
        → hasPermission/canAccessAdminArea/canUseRosa/... decidem a experiência
      → políticas de RLS (banco, Dia 2 Sessão 3) decidem, independentemente,
        quais linhas cada consulta pode de fato ver/alterar
```

Dois pontos importantes sobre essa cadeia, validados nesta sessão com
testes integrados por persona (`tests/access-scenarios.test.ts`,
detalhado em [`docs/ACCESS_TEST_PLAN.md`](./docs/ACCESS_TEST_PLAN.md)):

- **As duas metades (aplicação e banco) nunca convergem em um único
  ponto de falha.** Se a matriz de permissões (aplicação) tiver um bug e
  mostrar um botão que não deveria, a RLS (banco) ainda nega a escrita
  real — e vice-versa, se uma política de RLS um dia for relaxada por
  engano, a matriz de permissões ainda não mostra a ação na interface
  para quem não deveria vê-la. Nenhuma das duas depende inteiramente da
  outra estar certa (`docs/THREAT_MODEL.md` T-17).
- **A identidade nunca é auto-declarada.** Em nenhum ponto da cadeia um
  valor vindo do cliente (cookie, corpo de requisição, `user_metadata`)
  decide organização, papel ou permissão — tudo é redescoberto a partir
  do banco a cada checagem, tanto no lado da aplicação
  (`getCurrentUser()`) quanto no lado do banco (`current_user_*()`).

Esta sessão não altera nenhuma das três camadas em profundidade — ela
prova, com testes, que elas já se encaixam corretamente, e corrigiu dois
pequenos problemas de robustez encontrados durante essa prova (ver
`DECISIONS.md`): `permissionsForRoles` lançava exceção em vez de negar
por padrão quando recebia um papel fora dos cinco conhecidos, e
`getCurrentUser()` aceitava qualquer valor truthy de `roles.code` sem
validar contra a lista real de papéis.

## Camada futura de IA

Acesso a OpenAI e Anthropic será unificado por uma camada única de
provedores dentro do domínio (`src/server`), consumida pela interface via
Vercel AI SDK. Nenhum provedor de IA está integrado nesta sessão.

## Workflows duráveis

Processos de longa duração (ex.: processamento de transcrições, importação
de planilhas) usarão o Vercel Workflow quando implementados. Nenhum workflow
existe nesta sessão.

## Integrações planejadas

| Sistema      | Papel na arquitetura                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Google Drive | Armazenamento operacional dos arquivos dos clientes                                                                           |
| Trello       | Projeção operacional de tarefas (não é fonte da verdade)                                                                      |
| Google Forms | Captura de dados de onboarding                                                                                                |
| Google Meet  | Reuniões e transcrições                                                                                                       |
| Cremona      | Entrada de leads via webhook orientado a eventos, incluída no MVP (ver `docs/SCOPE.md`); integração mais profunda fora do MVP |
| Meta Ads     | Planilhas exportadas, importadas para métricas na AV; protocolo conceitual em `docs/DOMAIN.md` seção 5.11                     |

Detalhamento de responsabilidade por integração (entradas, saídas, falhas
esperadas) vive em `docs/MODULES.md`, módulos 8 a 10 e 16.

## AV como fonte central da verdade

Qualquer dado espelhado de um sistema externo (ex.: um card do Trello) é uma
**projeção**, não a origem. Conflitos são resolvidos a favor do banco da AV.
Essa regra vale desde a primeira integração implementada.

## Estratégia inicial de ambientes

- Um único ambiente local de desenvolvimento nesta sessão (`development`),
  identificado por `APP_ENV` (ver `.env.example`).
- Fuso operacional oficial: `America/Maceio`. Persistência de instantes em
  UTC; exibição e regras operacionais em `America/Maceio` (decisão
  confirmada — ver `docs/DOMAIN.md` seção 11 e `DECISIONS.md`).
- Ambientes de `staging` e `production` serão configurados quando o deploy
  for autorizado, em sessão futura.

## Integração contínua (local, sem deploy)

- `.github/workflows/ci.yml` roda em `pull_request`, em `push` para
  `main` e sob `workflow_dispatch`, com permissões mínimas
  (`contents: read`), Node.js 24 e cache de `npm`.
- Sequência: checkout → setup do Node → `npm ci` → `format:check` →
  `lint` → `typecheck` → `test` → `build`.
- Não acessa secrets, não acessa Supabase, não faz deploy, não altera
  banco, não publica artefatos externos.
- Validada localmente nesta sessão (comandos existem e passam); **ainda
  não foi executada no GitHub**, pois nenhum remote está configurado.

## Estratégia de desenvolvimento paralelo

- A partir do Dia 2, dias com múltiplas sessões seguem a regra das três
  sessões (implementação principal, módulo independente/paralelo,
  integração) com branches `d{dia}-s{sessão}-{descrição}` e worktrees
  separados por sessão paralela. Detalhes completos em
  [`docs/DEVELOPMENT_WORKFLOW.md`](./docs/DEVELOPMENT_WORKFLOW.md).
- Arquivos compartilhados (`package.json`, lockfile, migrations centrais,
  documentação principal, configuração global) têm um único proprietário
  por sessão — normalmente a sessão de integração.

## Decisões ainda a implementar em sessões futuras

- **Atualizado no Dia 5, Sessão 1:** conexão com um projeto Supabase
  remoto real e vínculo da conta de Caio já existem
  (`docs/SUPABASE_REMOTE.md`). Pendente: usuários de teste reais
  adicionais (papéis diferentes) para validar isolamento cruzado entre
  organizações/gestores contra o Postgres real, não só por teste
  estático.
- Painel visual completo da Rosa e da administração (Dia 4 em diante)
  — a matriz de permissões e a experiência documentada existem desde o
  Dia 3, Sessão 2 (`docs/PERMISSIONS.md`, `docs/ADMIN_EXPERIENCE.md`),
  mas `/app/admin`/`/app/rosa` ainda são rotas mínimas.
- Validação das políticas de RLS (Dia 2, Sessão 3), do login (Dia 3,
  Sessão 1), da matriz de permissões (Dia 3, Sessão 2) e dos cenários
  integrados por persona (Dia 3, Sessão 3) contra um Postgres/Supabase
  real — hoje validados só por leitura e teste de string/estático/
  unitário puro; roteiro manual em `RUNBOOK.md`.
- Camada de provedores de IA.
- Integrações externas listadas acima.
- Pipeline de deploy (a CI local já existe; deploy continua fora de
  escopo).

Ver `DECISIONS.md` para o registro formal de decisões já tomadas.

## Trello: reconciliação manual e saúde da integração (Dia 6, Sessão 3)

A integração real com Trello continua sendo uma projeção operacional da
AV. O banco da AV calcula o estado desejado do card a partir da tarefa
atual, compara esse estado com o card real no Trello e mostra uma prévia
somente leitura antes de qualquer correção. A aplicação nunca usa um
payload antigo da outbox como fonte da verdade.

Correções exigem confirmação explícita de proprietário/administrador.
Recriação de card ausente e reparo de mapeamento antigo são ações
separadas, com nova busca por marcador imediatamente antes da mutação.
Múltiplos cards com o mesmo marcador bloqueiam a automação; a AV não
escolhe um deles, não apaga duplicata e não cria outro card.

Não há worker, cron, polling automático ou webhook ativo nesta sessão. A
tela `/app/configuracoes/trello` é a interface administrativa única para
saúde, prévia, correção manual, retry manual e recuperação segura.
Plano futuro de webhook fica documentado em
[`docs/TRELLO_WEBHOOK_PLAN.md`](./docs/TRELLO_WEBHOOK_PLAN.md), sem
registrar callback real.

## Google Workspace: fundação segura da conexão OAuth (Dia 7, Sessão 1)

Primeira integração do projeto que exige um segredo real persistido
(refresh token do Google — o token de acesso expira em ~1h). Diferente
do Trello (par chave+token estático, nunca em tabela), esta sessão
introduz a primeira tabela do projeto que guarda um segredo, sempre
cifrado (AES-256-GCM, `node:crypto` nativo), isolada em `private` sem
nenhum `GRANT` direto para `authenticated`/`anon` — só três funções
`security definer` alcançam a linha.

Fluxo de autorização (`/api/google/oauth/authorize` →
`/api/google/oauth/callback`) com `state` CSRF + PKCE S256, cookie
`HttpOnly`/`SameSite=Lax`/`Secure` (fora de dev) de vida curta (10 min).
Uma falha em qualquer etapa nunca cria ou atualiza uma conexão. Escopo
único e narrow: `https://www.googleapis.com/auth/drive.file` —
verificado no que foi realmente concedido, nunca assumido a partir do
que foi solicitado.

Gestão da conexão (conectar/verificar/reautorizar/desconectar) restrita
a `owner` (`google.manage`) — a primeira exceção deliberada à regra
"administrador tem o mesmo conjunto de permissões que proprietário"
(`docs/PERMISSIONS.md`, `src/lib/permissions/matrix.ts`), espelhada no
banco por `private.require_google_owner()`. `administrator` só vê o
status seguro (`google.view`), nunca o envelope cifrado.

Descoberta real durante a implementação: o Data API do Supabase só
alcança os schemas em `[api].schemas` (`public`/`graphql_public`) — o
cliente Supabase JS do servidor nunca conseguiria chamar uma função
`private` diretamente, mesmo com `EXECUTE` concedido. Corrigido por uma
migration aditiva com um wrapper fino `public`, `security invoker`
(`get_google_connection_credentials`), sem duplicar a checagem de
autorização (que continua só na função `private`) — ver `docs/RLS.md`
seção 17 e `RUNBOOK.md`.

Validado contra o Postgres remoto real: 119/119 asserções de persona
(`npm run verify:rls`, 34 novas), incluindo isolamento cross-organização
real (owner de outra organização negado em toda operação) e
administrator negado de ler o envelope cifrado mesmo tendo
`google.view`. Detalhe completo, incluindo o checklist de configuração
manual no Google Cloud Console, em
[`docs/GOOGLE_WORKSPACE.md`](./docs/GOOGLE_WORKSPACE.md).

Fora de escopo desta sessão (nenhum implementado): criação real de
pasta/arquivo/formulário do Drive/Forms, upload, Google Picker,
ingestão de resposta, watch/Pub/Sub, webhook, Google Meet, Google
Calendar, fluxo completo de onboarding.

## Google Drive: provisionamento controlado de pastas (Dia 7, Sessão 2)

Primeiro provisionamento real de recurso no Google Drive — só pastas.
`public.google_drive_folders` guarda uma linha lógica por vaga de pasta
(raiz, coleção de clientes, raiz de projeto, sete subpastas), reutilizada
para sempre, mesmo princípio de `google_connections`. Provisionamento em
três passos (`reserve_google_drive_folder`/
`finalize_google_drive_folder_attempt`/
`record_google_drive_folder_verification`), com `files.generateIds`
gerando o ID da pasta **antes** de reservar no banco — o mesmo ID
reservado é sempre reaproveitado em qualquer nova tentativa, o mecanismo
central que torna `files.create` seguro de repetir sem duplicar pasta.

Uma falha ambígua de rede durante a criação nunca cria uma segunda
pasta: primeiro verifica o ID exato (`files.get`), depois busca por
`appProperties` (marcador opaco, nunca nome de cliente), nunca escolhe
automaticamente entre múltiplos candidatos (`ambiguous`, bloqueia
automação). Detecção de drift é somente leitura — nunca renomeia, move,
restaura ou recria automaticamente.

**Bug real de posse cross-organização encontrado e corrigido nesta
sessão**, antes de qualquer dado real existir: `reserve_google_drive_folder`
não validava que a conexão/pasta-mãe/projeto referenciados pertenciam à
organização de quem chama — corrigido por migration aditiva, validado
com 20 asserções novas contra o Postgres remoto real (`docs/RLS.md`
seção 18, `DECISIONS.md`).

`/app/configuracoes/google/drive` mostra a prévia exata (conta, projeto,
os 10 nomes de pasta, contagem total) e exige confirmação explícita
antes de qualquer mutação real — nenhum botão de apagar, mover, renomear,
compartilhar ou provisionar todos os projetos de uma vez. Nenhum modelo
de compartilhamento existe ainda: a API de Permissions nunca é chamada,
e o link direto da pasta só é mostrado a `owner`/`administrator`.
Detalhe completo em [`docs/GOOGLE_DRIVE.md`](./docs/GOOGLE_DRIVE.md).

## Google Forms: fundação de provisionamento do formulário de onboarding (Dia 7, Sessão 3)

Fundação segura de provisionamento de exatamente um Google Form de
onboarding, não publicado, por projeto real. `public.google_forms`
guarda uma linha lógica por projeto (vaga única, índice único **não
parcial** em `(project_id, form_kind)` — diferente de pastas do Drive,
não existe estado equivalente a "disconnected" que libere a vaga);
`public.google_form_items` mapeia a chave interna de cada pergunta do
template aos IDs reais devolvidos pelo Google, nunca pelo título
visível.

Diferente da saga de pastas do Drive (um único `files.create` idempotente
por ID pré-gerado), a saga de Forms (`src/server/google/formsProvisioning.ts`)
é deliberadamente mais granular — três chamadas reais distintas
(`forms.create`, Drive `files.update` para mover/renomear, `forms.batchUpdate`
para o conteúdo), cada uma retomável separadamente — porque **Forms não
aceita ID pré-gerado pela aplicação** (diferença estrutural central desta
sessão, `docs/GOOGLE_FORMS.md` seção 5). A recuperação de uma criação
ambígua depende só do nome temporário único do documento e do marcador
opaco em `appProperties`, nunca de um ID conhecido de antemão; uma
reconciliação de `batchUpdate` compara a contagem de itens já aplicados
antes de decidir reenviar, reconciliar mapeamentos ou bloquear como
conflito — nunca reaplica o conjunto de perguntas duas vezes.

O template aprovado (`client_onboarding` v1, `src/server/google/formsStructure.ts`)
deriva do subconjunto respondível-pelo-cliente do contrato de 26 campos
de onboarding já existente (`DATA_MODEL.md`) — os 7 campos internos/de
processo nunca são perguntados ao cliente. Detecção de drift é somente
leitura, mesmo princípio da Sessão 2.

A correção de isolamento cross-organização encontrada na Sessão 2
(validar que conexão/projeto/pasta de destino referenciados pertencem à
organização de quem chama) já nasce aplicada em `reserve_google_form`
desde a migration original desta sessão, não como correção posterior —
validado com 19 asserções novas (total 158) contra o Postgres remoto
real (`docs/RLS.md` seção 19).

`/app/configuracoes/google/forms` mostra a prévia exata do template
(seções, perguntas, contagens, aviso de privacidade) e de um projeto
real específico, exigindo confirmação explícita antes de qualquer
mutação real — nenhum botão de publicar, apagar, mover, renomear,
compartilhar ou editar pergunta diretamente. Detalhe completo em
[`docs/GOOGLE_FORMS.md`](./docs/GOOGLE_FORMS.md).
