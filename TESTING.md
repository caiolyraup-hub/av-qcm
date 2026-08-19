# TESTING.md — Estratégia de testes

## Pirâmide de testes

1. **Unitários** (base, maioria dos testes) — funções puras e regras de
   domínio, sem I/O.
2. **Integração** — interação entre módulos internos e, futuramente, com
   Supabase/APIs externas em ambiente controlado.
3. **E2E (futuro)** — fluxos completos via navegador, quando houver telas
   operacionais reais a validar ponta a ponta.

## Testes unitários

- Ferramenta: **Vitest**.
- Cobrem funções puras em `src/lib` e `src/server` (ex.: `buildHealthPayload`
  em `src/server/health.ts`).
- Não dependem de rede, banco de dados, navegador ou credenciais.
- Localização: `tests/*.test.ts`, espelhando o que está sendo testado.

## Testes de integração (futuro)

- Serão introduzidos quando houver Supabase e rotas que dependam de estado
  persistido. Usarão um banco de teste isolado, nunca o banco de produção.

## Testes de schema sem banco (Dia 2, Sessão 1)

- `tests/codes.test.ts` cobre `src/lib/codes.ts` (funções puras): formato
  válido/inválido de código de gestor (3 dígitos) e de projeto (5
  dígitos), formatação com zero à esquerda e rejeição de limites (zero,
  negativo, não inteiro, acima da faixa).
- `tests/schema.test.ts` lê `supabase/migrations/*_core_schema.sql` como
  texto (sem conectar em nenhum Postgres) e verifica que a migration
  contém: as doze tabelas centrais obrigatórias, `gen_random_uuid()` como
  origem das chaves primárias, `organization_id` nas tabelas sensíveis,
  o formato e a imutabilidade dos códigos de gestor/projeto, a separação
  entre estágio e saúde do projeto (com os onze estágios e as quatro
  saúdes mínimas), os campos obrigatórios de auditoria e os triggers que
  tornam `audit_logs` append-only.
- Este teste de schema é deliberadamente um teste de string, não uma
  execução real de SQL: ele pega um erro grave (tabela/coluna esquecida,
  constraint removida por engano), mas não substitui rodar a migration
  contra um Postgres de verdade. Isso é aceitável nesta sessão porque não
  há Supabase local conectado; quando houver, um teste de integração real
  (aplicar a migration em um banco de teste efêmero) deve ser adicionado
  além deste, não no lugar dele.

## Testes de revisão de segurança (Dia 2, Sessão 2)

- `tests/schema.test.ts` ganhou testes que comparam o SQL da migration
  com o código TypeScript, em vez de string fixa — os estágios e níveis
  de saúde de projeto no `CHECK` do banco são comparados diretamente
  contra `PROJECT_STAGES`/`PROJECT_HEALTH_STATUSES` importados de
  `src/types/domain.ts`. Isso pega drift real entre SQL e TypeScript
  (ex.: alguém adiciona um estágio só em um dos dois lados), não apenas
  a presença de uma string qualquer.
- `tests/schema.test.ts` também cobre as 7 correções desta sessão:
  índice de `audit_logs.created_at`; índice único parcial de um único
  gestor atual por projeto; índice parcial de apoio à RLS; triggers de
  `project_assignments` append-only; FK composta decisor↔empresa; checks
  de consistência `status`/`completed_at`.
- `tests/security-docs.test.ts` (novo) cobre dois pontos que não são
  sobre SQL: varre `supabase/seed.sql` em busca de padrões óbvios de
  segredo (senha, token, chave de API, bloco de chave privada) via
  regex; e confirma que `docs/THREAT_MODEL.md`/`docs/RETENTION.md`
  existem, têm um tamanho mínimo de conteúdo e cobrem as
  ameaças/categorias mínimas exigidas pela sessão. Não valida a
  qualidade do conteúdo — apenas que ele existe e não foi esquecido em
  uma edição futura.
- Total após esta sessão: 54 testes, todos ainda sem rede, banco ou
  navegador.

## Testes de RLS e isolamento (Dia 2, Sessão 3)

- `tests/rls.test.ts` (novo) lê
  `supabase/migrations/*_rls_isolation.sql` como texto e verifica, por
  tabela: que `row level security` está habilitada; que existe ao menos
  uma `create policy`; que nenhuma política usa `using (true)` (exceto
  em `roles`, excluída de propósito da checagem por ser catálogo
  estático não sensível); que nenhuma política libera o papel `anon`;
  que toda política é `to authenticated`. Também confirma que as oito
  funções auxiliares existem e são `security definer` com `search_path`
  fixo; que `audit_logs` não tem política de `update`/`delete` (e que
  os triggers append-only da Sessão 1 continuam presentes); que
  `project_assignments` não tem política de `delete`; que o acesso a
  projeto é decidido por atribuição atual (`project_assignments.
is_current`) ou papel administrativo, nunca por auto-declaração; e
  que a coluna `auth_user_id`/`auth.uid()` existe como preparação para
  o Supabase Auth do Dia 3, sem referenciar `auth.users` diretamente.
- O mesmo arquivo confirma que `docs/RLS.md` existe, cobre os cinco
  papéis do sistema, e que `docs/THREAT_MODEL.md` foi atualizado para
  refletir a mitigação desta sessão.
- Como em `tests/schema.test.ts`, isto é validação de string, não
  execução real de política — nenhuma consulta é de fato negada ou
  aceita nesta sessão, porque não há Postgres conectado nem
  autenticação real. Um teste de integração de verdade (tentar ler o
  projeto de outro gestor e receber zero linhas) só é possível a partir
  do Dia 3, quando `auth.uid()` resolver para alguém real.
- Total após esta sessão: 117 testes, todos ainda sem rede, banco ou
  navegador.

## Testes de autenticação (Dia 3, Sessão 1)

- `tests/roles.test.ts` (novo) — testes diretos das funções puras de
  papel em `src/server/auth/roles.ts` (`hasRole`, `isOwner`,
  `isAdministrator`, `isOwnerOrAdministrator`, `canAccessRosaAdmin`),
  incluindo o caso de papéis acumulados (owner + administrator + manager,
  o caso de Caio) e o caso de lista vazia.
- `tests/auth.test.ts` (novo) — testes estáticos, mesma estratégia de
  `tests/schema.test.ts`/`tests/rls.test.ts` (leitura de arquivo como
  texto, sem rede/banco/Supabase real), cobrindo: existência e conteúdo
  dos três clientes Supabase (`browser.ts`/`server.ts`/`proxy.ts`,
  usando `@supabase/ssr` e o padrão `getAll`/`setAll`, nunca
  `@supabase/auth-helpers`); existência de `src/proxy.ts` e ausência de
  qualquer `middleware.ts`; que o proxy protege `/app` e redireciona
  para `/login`; que `.env.example` documenta as variáveis do Supabase
  sem nenhum valor preenchido; que nenhum arquivo em `src/app`/
  `src/components` contém `service_role`; que `current-user.ts`/
  `roles.ts` nunca acessam `.user_metadata` e que os papéis vêm de
  `user_roles`/`roles`; que `current-user.ts` usa `getClaims()` e nunca
  `getSession()` para autorizar; que `app_users.auth_user_id` já existe
  e é usado para resolver o usuário atual; que o seed prevê Caio como
  gestor `001` e Rosa como sua assistente virtual (`assistant_name`);
  que não existe cadastro público (`/login` não linka para nenhuma rota
  de cadastro, e nenhuma rota `/signup`/`/cadastro`/`/registro` existe);
  que as quatro rotas mínimas existem (`/login`, `/auth/callback`,
  `/logout`, `/app`); que `/app` exige `getCurrentUser()`, redireciona
  para `/login` quando ausente e usa `dynamic = "force-dynamic"` para
  evitar cache indevido de dados de sessão; e que `RUNBOOK.md`/
  `docs/RLS.md` documentam o setup de autenticação.
- Como nas sessões anteriores, isto é validação estática — nenhuma
  chamada real a `supabase.auth.signInWithPassword`/`getClaims` é feita
  aqui, porque não há projeto Supabase conectado (Dia 3, Sessão 1).
  Testes de comportamento real (login de fato funcionando, proxy
  redirecionando uma requisição de verdade) ficam para quando houver um
  Supabase real, local ou remoto.
- Total após esta sessão: 154 testes, todos ainda sem rede, banco ou
  navegador.

## Testes da matriz de permissões (Dia 3, Sessão 2)

- `tests/permissions.test.ts` (novo) — testes diretos do catálogo
  (`src/lib/permissions/catalog.ts`) e da matriz
  (`src/lib/permissions/matrix.ts`): chaves de permissão únicas;
  ausência de qualquer permissão de apagar auditoria/histórico;
  ausência de papel de cliente e correspondência exata entre
  `ROLE_PERMISSIONS` e os cinco papéis de `ROLE_CODES`; proprietário
  com todas as permissões do catálogo; administrador com o mesmo
  conjunto de permissões do proprietário; vendedor podendo criar/editar
  dados comerciais sem poder transferir/alterar saúde-estágio; gestor
  atuando em projetos atribuídos sem permissão global; operacional com
  estritamente menos permissões que o gestor; união de permissões para
  múltiplos papéis sem abrir `users.roles.manage` nem qualquer
  permissão de apagar; negação por padrão de permissão inexistente
  (`hasPermission`/`hasAnyPermission`/`hasAllPermissions`).
- `tests/authorize.test.ts` (novo) — testes diretos de
  `src/server/auth/authorize.ts`: detecção de remoção do papel `owner`
  (`isProtectedOwnerRoleRemoval`); administrador podendo alterar papéis
  comuns mas nunca removendo `owner` de ninguém, nem o próprio owner
  usando a função para se auto-remover (`canChangeUserRoles`); acesso
  administrativo/Rosa restrito a proprietário e administrador
  (`canAccessAdminArea`/`canUseRosa`), negado por padrão sem papel
  algum; leitura de conversa própria sempre permitida, leitura de
  conversa de outro exigindo `conversations.view.corporate` e sempre
  gerando a obrigatoriedade de auditoria (`canReadConversation`/
  `requiresAuditForConversationAccess`); modo "ver como usuário" sempre
  `readOnly: true`, `null` para quem não tem permissão
  (`canEnterViewAsMode`/`startViewAsSession`); lista mínima de onze
  ações sensíveis coberta e reconhecida por `isSensitiveAction`.
- `tests/admin-experience.test.ts` (novo) — testes estáticos, mesma
  estratégia de `tests/auth.test.ts`: `docs/PERMISSIONS.md` e
  `docs/ADMIN_EXPERIENCE.md` existem, cobrem os cinco papéis e
  documentam a regra da AV como interface conversacional/ChatGPT
  interno; rotas `/app/admin` e `/app/rosa` existem, chamam
  `getCurrentUser()` e o helper de autorização certo, mostram mensagem
  de acesso negado e evitam cache indevido (`dynamic = "force-dynamic"`);
  nenhum arquivo da camada de permissões usa `.user_metadata` ou
  menciona `service_role`.
- Como nas sessões anteriores, isto é validação estática/unitária pura
  — nenhuma chamada real a Supabase acontece, porque não há projeto
  conectado (Dia 3, Sessão 2). Testes de comportamento real (a
  transferência de projeto realmente exigindo confirmação na interface,
  por exemplo) ficam para quando a funcionalidade em si existir.
- Total após esta sessão: 201 testes, todos ainda sem rede, banco ou
  navegador.

## Testes integrados de papéis e negações (Dia 3, Sessão 3)

- `tests/fixtures/personas.ts` (novo) — não é um arquivo de teste (não
  termina em `.test.ts`, não roda sozinho), é um módulo de apoio com
  oito personas fictícias tipadas (`TestPersona`): Caio (proprietário,
  gestor `001`, papéis `owner`/`administrator`/`manager`, assistente
  "Rosa"), administrador, vendedor, gestor, operacional, usuário misto
  (vendedor + gestor), usuário sem papel e o marcador `UNAUTHENTICATED`
  para o caso sem sessão. E-mails fictícios em `*@qcm.test` (TLD
  reservado pela IANA, nunca resolve de verdade); o e-mail de Caio é o
  mesmo já documentado desde o Dia 2 (`supabase/seed.sql`), não um
  segredo.
- `tests/access-scenarios.test.ts` (novo) — os oito cenários exigidos
  pela sessão, um `describe` por persona, compondo os helpers já
  testados isoladamente em `tests/permissions.test.ts`/
  `tests/authorize.test.ts`/`tests/roles.test.ts` na perspectiva de uma
  persona completa (não uma execução real contra navegador/banco — ver
  `DECISIONS.md` sobre por que "integrado" significa isso aqui). Cobre
  também: papel desconhecido/corrompido nunca derruba a aplicação
  (regressão do bug corrigido nesta sessão); escopo de conversa da AV
  por papel (`ai.chat.*`, incluindo a existência de uma permissão
  equivalente a `ai.assistant.chat`); rotas `/app`/`/app/admin`/
  `/app/rosa` não referenciam nenhuma variável de ambiente além de
  `NEXT_PUBLIC_*`; e confirmação estática de que `docs/RLS.md`/
  `docs/PERMISSIONS.md` continuam documentando RLS e a matriz de
  permissões como camadas distintas.
- Dois bugs de robustez foram encontrados escrevendo estes testes e
  corrigidos no mesmo commit (ver `DECISIONS.md`): `permissionsForRoles`
  lançava exceção para um papel fora dos cinco conhecidos em vez de
  negar por padrão; `getCurrentUser()` validava papéis só por
  truthiness, não contra `ROLE_CODES`. Ambos cobertos por teste de
  regressão em `tests/access-scenarios.test.ts`.
- `docs/ACCESS_TEST_PLAN.md` (novo) é o índice legível — por Caio, sem
  precisar ler código — ligando cada persona/regra ao teste que a
  prova, e a lista explícita do que só um Supabase real vai conseguir
  provar (RLS negando de fato, `auth.uid()` resolvendo, login ponta a
  ponta, erro de escrita tratável).
- Continua tudo unitário/estático — nenhuma chamada real a Supabase,
  nenhum navegador, nenhuma biblioteca de teste de UI (Playwright etc.)
  foi adicionada nesta sessão.
- Total após esta sessão: 235 testes, todos ainda sem rede, banco ou
  navegador.

## Testes do shell interno (Dia 4, Sessão 1)

- `tests/app-shell.test.ts` valida, por leitura estática e imports puros, que
  o shell interno existe (`AppShell`, `Sidebar`, `Topbar`, layout de `/app`),
  que a navegação contém as dez áreas obrigatórias, que as rotas principais
  existem, que as páginas internas usam estrutura comum, que a AV aparece como
  área central, que Rosa aparece como área proprietária usando autorização,
  que não existe portal de cliente, que os estados visuais básicos existem e
  que os labels de status são consistentes.
- O mesmo teste reforça que a interface interna não usa `service_role`, não
  importa provedor real de IA nem integrações externas, e que a documentação
  registra a Dia 4, Sessão 1 mantendo a regra da AV como ChatGPT interno.
- Como nas sessões anteriores, esses testes não usam navegador, banco,
  Supabase remoto, rede ou credenciais reais.

## Testes de arquitetura da informação (Dia 4, Sessão 2)

- `tests/app-shell.test.ts` foi atualizado para a navegação agrupada, a
  configuração central de rotas, a centralidade da AV e a ausência de dados
  fictícios.
- `tests/information-architecture.test.ts` valida que as rotas principais estão
  centralizadas, cada rota tem título/propósito distinto em PT-BR, Rosa e
  Administração são permission-aware, rotas restritas continuam com checagem
  server-side, `/app/av` declara IA real indisponível, Cliente 360 trata projeto
  inexistente honestamente, não há portal de cliente, nem campos de segredo,
  nem promessa de integração real.
- `tests/user-flows.test.ts` valida os caminhos futuros representados na
  interface: Hoje → Cliente 360, Hoje → AV, Reunião → Transcrição → Revisão →
  Tarefas → AV → Trello, Produção → Aprovações, Relatório → correção do gestor
  e Rosa → risco → projeto/gestor.
- Todos continuam unitários/estáticos, sem Supabase remoto, navegador, rede ou
  serviço real.

## Testes de acessibilidade e responsividade do shell (Dia 4, Sessão 3)

- `tests/accessibility.test.ts` (novo) — valida, por leitura estática do
  código-fonte: skip link presente em `AppShell` apontando para
  `#main-content`; `MobileNav` usa botão real com `aria-expanded`/
  `aria-controls`, fecha com `Escape`, devolve foco ao botão de origem,
  trava foco dentro do painel, bloqueia rolagem de fundo, e reutiliza a
  mesma configuração central de navegação (sem lista duplicada, sem
  reimplementar checagem de permissão no cliente); `NavLink` marca
  `aria-current` via `usePathname()`; ações futuras desabilitadas
  (`AssistantPanel`, `OperationalRoutePage`, `/app`, `/app/rosa`) têm
  explicação associada por `aria-describedby`, não apenas `title`; o
  seletor de projeto mantém explicação visível; `globals.css` define
  `:focus-visible` consistente e respeita `prefers-reduced-motion`.
- `tests/responsive-shell.test.ts` (novo) — confirma, por leitura de
  classes Tailwind no código-fonte: a barra lateral completa só aparece a
  partir do breakpoint `lg`; a navegação mobile só aparece abaixo dele;
  alvo de toque do menu mobile com tamanho mínimo recomendado (44px); o
  conteúdo principal usa largura fluida com limite máximo, sem largura
  fixa em pixels; grades operacionais e o painel da AV reorganizam
  colunas por breakpoint; o topo do usuário empilha em telas estreitas.
- `tests/navigation-semantics.test.ts` (novo) — confirma landmarks
  (`nav` com nome acessível distinto no desktop e no mobile, `main` único
  por página), ícones decorativos escondidos de tecnologia assistiva, o
  drawer mobile exposto como diálogo modal com nome acessível, Rosa e
  Administração continuando dependentes de permissão na configuração
  central de navegação, rotas restritas continuando protegidas
  server-side (sem virar Client Component), e que apenas os componentes
  que precisam de interação no navegador (`NavLink`, `MobileNav`) são
  Client Components — o resto do shell permanece Server Component.
- Como nas sessões anteriores, isto é validação estática de código-fonte,
  não uma execução real de interação em navegador — a verificação em
  navegador real desta sessão (Chrome local via Chrome DevTools Protocol,
  sem biblioteca nova instalada) está documentada separadamente em
  [`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md), incluindo
  o que foi e o que não foi possível testar sem uma sessão Supabase real.
- Total após esta sessão: 300 testes, todos ainda sem rede, banco ou
  navegador (a verificação de navegador real ficou fora da suíte
  automatizada, documentada separadamente).

## Testes do ambiente Supabase remoto (Dia 5, Sessão 1)

- `tests/supabase-remote.test.ts` (novo) — estático, mesma estratégia das
  sessões anteriores: `.gitignore` ignora `.env*` preservando
  `.env.example`; `.env.example` sem valor real; o script
  `scripts/verify-remote-supabase.mjs` lê configuração só de variável de
  ambiente (nunca URL/chave fixa no código), nunca usa a service role,
  falha com `exit 1` quando não configurado, e distingue erro de
  permissão (`42501`) de resultado vazio por RLS; as três migrations de
  grants do Dia 5 nunca usam `GRANT ALL` nem liberam `anon`; `enable_signup`
  e `enable_anonymous_sign_ins` continuam `false` em `supabase/config.toml`;
  nenhum documento versionado contém uma chave secreta ou senha real.
- **Verificação real, fora desta suíte de propósito:**
  `npm run verify:remote` (script acima) roda contra o Supabase remoto de
  verdade — cliente com só a chave publicável recebe erro de permissão real
  ao ler uma tabela operacional (não lista vazia), cadastro público e
  login anônimo são rejeitados pela API real. Nunca deve ser adicionado a
  `npm run test`: os testes locais continuam sem depender de rede
  disponível (`AGENTS.md` seção 8).
- Quatro problemas reais só apareceram testando contra o serviço/navegador
  real (não pegos por nenhum teste estático): provedor de e-mail do Auth
  desligado no projeto; `roles(code)`/`manager_profiles(manager_code)`
  tratados como array quando o PostgREST real devolve objeto único
  (`row.roles.map is not a function` no primeiro login); botão "Sair"
  inalcançável no desktop por falta de rolagem na barra lateral fixa; e a
  correção de `config push` já registrada acima. Os três com correção de
  código/config têm teste de regressão novo — ver `DECISIONS.md` para o
  relato completo de cada um.
- Total após esta sessão: 321 testes locais (21 novos), todos ainda sem
  rede, banco ou navegador — a verificação com rede real fica
  deliberadamente fora da suíte, documentada em
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md).

## Testes de endurecimento de autorização (Dia 5, Sessão 2)

- `tests/rls-hardening.test.ts` (novo, 46 testes) — mesma estratégia de
  `tests/rls.test.ts`: leitura de string sobre o SQL das seis migrations
  novas desta sessão, sem conexão com banco. Cobre: as nove funções
  movidas para o schema `private`, com referências internas corrigidas
  de `public.` para `private.`; o trigger de alocação de código
  checando autorização antes de chamar `next_manager_code`/
  `next_project_code`, e sendo `security invoker` (não `security
definer` — regressão específica do bug real encontrado nesta sessão,
  ver `DECISIONS.md`); `audit_logs` sem a alternativa de ator nulo; os
  dois triggers de proteção de proprietário e a ausência de e-mail/UUID
  hardcoded; a política de `app_users` exigindo papel reconhecido, com o
  helper `security definer` que evita a recursão real encontrada durante
  o desenvolvimento; os cinco índices de chave estrangeira novos, sem
  duplicação; nenhum segredo nas seis migrations novas.
- **Verificação real, fora desta suíte de propósito:** `npm run
verify:rls` (`scripts/verify-rls-remote.mjs` →
  `scripts/rls-persona-check.sql`) roda 28 asserções de persona contra o
  **Postgres remoto real**, com organizações/usuários/papéis/projetos
  fixture e claims de JWT simuladas (`set local role authenticated` +
  `request.jwt.claim.sub`), dentro de uma transação sempre revertida.
  Isso é **Postgres remoto real testado com JWT simulada, não é login
  real do Supabase Auth** (nenhuma conta de Auth criada). Efeito
  colateral real e documentado: sequências não são revertidas por
  `ROLLBACK`, então cada execução consome permanentemente alguns códigos
  de gestor/projeto reais (nenhum atribuído a uma linha real) — não deve
  ser rodado em loop nem sem necessidade. Nunca adicionado a `npm run
test` pelo mesmo motivo de `verify:remote` (`AGENTS.md` seção 8) e por
  esse custo real adicional.
- Dois bugs reais só apareceram rodando essas 28 asserções contra o
  banco remoto de verdade (não pegos por nenhum teste estático antes de
  existirem): um trigger `security definer` que desabilitava sua própria
  checagem de bypass porque `current_user` vira o dono da função dentro
  de `security definer`, não quem chamou; e uma recursão de RLS real
  entre as políticas de `app_users` e `user_roles`. Ambos corrigidos
  antes de aplicar contra produção — ver `DECISIONS.md` para o relato
  completo de cada um.
- Total após esta sessão: 367 testes locais (46 novos), todos ainda sem
  rede, banco ou navegador — a verificação com rede/banco real
  (`verify:remote`, `verify:rls`) fica deliberadamente fora da suíte.

### Dia 5, Sessão 3 — projetos e carteira

- `tests/projects-validation.test.ts`: validação pura de criação/
  atribuição de projeto (sem banco) — nome obrigatório, normalização,
  formato de código de 5/3 dígitos, confirmação explícita exigida na
  transferência, nenhuma regra de formato de contato inventada (o schema
  não documenta uma).
- `tests/projects-workflow.test.ts`: mesma estratégia de leitura de
  string de `tests/rls-hardening.test.ts`, agora sobre as quatro
  migrations desta sessão — `security invoker` (nunca `definer`) nas duas
  novas funções, `EXECUTE` revogado de `PUBLIC`/`anon`, organização/ator
  sempre derivados do lado do banco, autorização checada antes de
  qualquer insert/nextval, bloqueio `for update` antes da transferência,
  histórico fechado por `UPDATE` (nunca `DELETE`), auditoria obrigatória
  nas duas funções, nenhum segredo nas migrations novas.
- `tests/projects-app-layer.test.ts`: as páginas novas usam os módulos
  reais de consulta (nunca dado fictício), continuam Server Components,
  os server actions só leem os campos de formulário documentados (nunca
  espalham `FormData` inteiro), checam permissão antes de chamar o RPC,
  nunca repassam `error.message` cru ao usuário, nenhuma chave de
  service role na camada de projetos.
- `tests/app-shell.test.ts`/`tests/information-architecture.test.ts`
  ajustados: `clientes`/`carteira` saíram da lista de rotas que usam o
  modelo estrutural genérico (`OperationalRoutePage`) e passaram a ter
  suas próprias asserções sobre consulta real e tratamento honesto de
  "não encontrado".
- Comportamento real contra o Postgres remoto (não repetido localmente):
  37/37 asserções de persona, incluindo o RPC de transferência de ponta a
  ponta, rejeição de gestor inativo/não-gestor/mesmo-gestor/outra
  organização, e confirmação de que nenhuma sequência avançou — ver
  `docs/RLS.md` seção 13.
- Total após esta sessão: 428 testes locais (61 novos).

### Dia 6, Sessão 1 — fundação de tarefas e contrato do Trello

- `tests/tasks-validation.test.ts`: validação pura de criação/transição/
  reatribuição/prazo/arquivamento de tarefa (sem banco) — título
  obrigatório, formato de UUID/data/hora, e o grafo exato de transições
  aprovado por Caio (`isAllowedTaskTransition`).
- `tests/tasks-workflow.test.ts`: mesma estratégia de leitura de string,
  agora sobre as migrations de tarefas — estados/timezone/constraints do
  schema, unicidade real de ocorrência de recorrência e de mapeamento
  Trello, nenhuma credencial nas migrations, as seis funções
  `security invoker` com `EXECUTE` revogado de `PUBLIC`/`anon`, e as duas
  migrations de correção de bugs reais (defaults `null` ausentes;
  `RETURNING` + política autorreferencial).
- `tests/tasks-app-layer.test.ts`: páginas usam os módulos reais de
  consulta, `listTasksDueToday` usa `America/Maceio` explícito (nunca
  `toISOString()` do servidor), server actions só leem os campos
  documentados e checam a permissão certa antes do RPC certo, nenhum
  erro de RPC repassado cru, `scripts/verify-trello-connection.mjs` só
  faz `GET`, nenhum código sob `src/app`/`src/components` referencia
  `TRELLO_API_KEY`/`TRELLO_TOKEN` (nunca alcançável pelo navegador).
- `tests/permissions.test.ts` estendido: cada papel (vendedor, gestor,
  operacional) com o escopo de tarefa exatamente documentado; um papel
  desconhecido não recebe nenhuma permissão `tasks.*`.
- `tests/accessibility.test.ts`/`tests/app-shell.test.ts` ajustados: a
  ação "Revisar tarefas reais" em Hoje deixou de ser um botão desabilitado
  (tarefa real existe agora); `/app/producao` saiu da lista de rotas que
  usam o modelo estrutural genérico.
- Comportamento real contra o Postgres remoto (não repetido localmente):
  20 novas asserções em `npm run verify:rls` (total 57), incluindo a
  prova real de idempotência de `generate_task_occurrence` (duas chamadas
  para a mesma ocorrência devolvem a mesma tarefa) e a confirmação de que
  o bug de `RETURNING` foi corrigido de verdade — ver `docs/RLS.md`
  seção 14.
- Total após esta sessão: 518 testes locais (90 novos).

### Dia 6, Sessão 2 — provisionamento real de quadro/card no Trello

- `tests/trello-adapter.test.ts`: cobertura mockada de
  `src/server/trello/adapter.ts` (`vi.stubGlobal("fetch", ...)`, nenhuma
  chamada de rede real) — credenciais só no cabeçalho `Authorization`
  (nunca na URL), classificação de erro por status/rede/timeout/resposta
  inválida, `createBoard` sempre com `defaultLists=false`, `findBoardByMarker`/
  `findCardByMarker` decidindo `none`/`found`/`ambiguous` pelo número de
  correspondências (nunca escolhendo uma automaticamente), `archiveCard`
  enviando só `closed=true`, cabeçalhos de rate limit.
- `tests/trello-provisioning.test.ts`: `config.ts` nunca inventa
  configuração ausente (`getDateOnlyDuePolicy` volta para `"none"` para
  qualquer valor não reconhecido); `buildCardDescription` só inclui a
  descrição da tarefa quando explicitamente aprovado; `computeCardDueIso`
  para as três políticas de prazo sem horário, com um horário explícito
  sempre vencendo a política; `mapTrelloRpcError`/`describeTrelloErrorCategory`
  nunca repassam texto técnico; verificação estática de que toda Server
  Action em `actions.ts` chama `requireTrelloManager()` (permissão
  `trello.manage`) antes de qualquer RPC, e que `provisionTrelloBoardAction`
  resolve o projeto por `project_code` (nunca aceita um UUID bruto vindo
  do formulário); nenhuma service role/credencial hardcoded na camada;
  `/app/configuracoes/trello` nunca imprime a credencial nem os nomes
  exatos das variáveis de ambiente, é Server Component, e toda mutação
  exige um checkbox de confirmação explícita.
- `tests/tasks-app-layer.test.ts` e `tests/app-shell.test.ts` ajustados: a
  checagem estática "nenhuma chamada a api.trello.com fora do script
  opcional" passou a também permitir `src/server/trello/adapter.ts` (seu
  propósito é exatamente esse); a checagem "shell não implementa
  integração externa" ganhou uma exceção restrita e nomeada só para
  `src/app/app/configuracoes/trello/page.tsx` — toda outra página/
  componente do shell continua proibida de importar `trello`/`google`/
  `meta`/`cremona`.
- Comportamento real contra o Postgres remoto (não repetido localmente):
  28 novas asserções em `npm run verify:rls` (total 85), incluindo
  idempotência de `reserve_trello_board`/`reserve_task_trello_link`,
  rejeição de `external_board_id` duplicado, e um teste de regressão para
  o gap de RLS cross-organização corrigido nesta sessão — ver
  `docs/RLS.md` seção 15.
- **Não testado nesta sessão:** nenhuma chamada real à API do Trello —
  `TRELLO_API_KEY`/`TRELLO_TOKEN` ainda não configurados por Caio no
  momento em que o código foi commitado. `npm run verify:trello`
  continua reportando corretamente "não configurado", sem falhar.
- Total após esta sessão: 568 testes locais (50 novos).

## E2E (futuro)

- Planejado para quando existirem fluxos operacionais completos (login,
  cadastro de cliente, aprovação). Ferramenta a definir em sessão própria.

## Segurança e permissões

- A partir da introdução de autenticação, todo teste de rota protegida deve
  cobrir explicitamente o caso de acesso negado, não apenas o caso feliz.
- Testes de segurança devem validar que dados sensíveis nunca aparecem em
  respostas públicas (ver teste de `/api/health` como exemplo mínimo).

## Idempotência

- Operações que sincronizam dados com sistemas externos (Trello, Drive)
  deverão ter teste garantindo que rodar a mesma sincronização duas vezes
  não duplica dados. Ainda não aplicável nesta sessão.

## Testes de IA (futuro)

- Quando a camada de IA existir, respostas de modelo não serão testadas por
  igualdade exata de texto; testes validarão estrutura de saída, chamadas de
  ferramentas esperadas e ausência de vazamento de dados sensíveis no
  prompt/; resposta.

## Comandos locais atuais

```bash
npm run test        # roda a suíte uma vez
npm run test:watch  # roda em modo observador durante o desenvolvimento
```

## Integração contínua

`.github/workflows/ci.yml` roda a mesma sequência de verificação
(`format:check`, `lint`, `typecheck`, `test`, `build`) em `pull_request`,
em `push` para `main` e sob `workflow_dispatch`, com Node.js 24 e
permissões mínimas (`contents: read`). Não acessa secrets, Supabase, nem
faz deploy.

**Importante:** a CI foi criada e validada localmente nesta sessão — os
comandos que ela chama existem e passam no ambiente local — mas **ainda
não foi executada no GitHub**, porque este repositório não tem remote
configurado. Validação local não é equivalente a uma execução real de CI;
a primeira execução real só ocorre quando o repositório for publicado e
um `pull_request`/`push` disparar o workflow.

## Critério para uma sessão ser considerada concluída

Uma sessão só é considerada concluída quando, localmente:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

todos executam com sucesso, sem etapas puladas ou ignoradas. Critérios
mais detalhados por tipo de entrega estão em
[`docs/DEFINITION_OF_DONE.md`](./docs/DEFINITION_OF_DONE.md).

### Dia 6, Sessão 3 — reconciliação e saúde Trello

- `tests/trello-reconciliation.test.ts`: cálculo canônico do estado
  desejado do card, drift de título/lista/prazo/arquivado, ausência de
  falso drift em comentários/anexos/checklists/labels/membros/votos,
  preservação de texto manual na descrição, retry limitado, parsing de
  rate limit e salvaguardas estáticas contra criação/destruição silenciosa
  durante reconciliação.
- `tests/trello-reconciliation-migration.test.ts`: checagens estáticas da
  migração nova, grants mínimos, `security invoker`, owner/admin em RPCs,
  coalescing por tarefa, leases, backoff persistido, auditoria de reparo,
  ausência de payload bruto/credenciais e ausência de webhook real.
- `tests/trello-adapter.test.ts` e `tests/app-shell.test.ts` foram
  ajustados para a busca de card por marcador via cards do board
  (`filter=all`, incluindo arquivados) e para permitir a subrota
  administrativa Trello sem liberar Trello em outras áreas do shell.
- A suíte local passou durante a implementação com 595 testes. O bloco
  final da sessão deve registrar novamente os comandos obrigatórios, sem
  reaproveitar esse resultado como verificação final.

### Dia 7, Sessão 1 — fundação segura da conexão OAuth com o Google Workspace

- `tests/google-crypto.test.ts`: round trip real de AES-256-GCM (não
  mockado — é o algoritmo de verdade via `node:crypto`), IV único por
  chamada, falha fechada com ciphertext alterado/auth tag inválida/chave
  errada, versão de chave desconhecida rejeitada, nunca há fallback para
  texto puro.
- `tests/google-oauth-state.test.ts`: geração de `state`/PKCE únicos,
  comprimento do `code_verifier` conforme RFC 7636, `code_challenge`
  determinístico (S256), expiração de `state` por TTL, caminho de
  retorno restrito a uma lista segura (proteção contra open redirect),
  serialização/parsing do cookie de estado rejeitando payload
  corrompido/incompleto.
- `tests/google-scopes.test.ts`: `checkGrantedScopes` aceita só
  `drive.file`, rejeita escopo insuficiente e rejeita qualquer escopo
  além do solicitado (inclusive `drive` completo e escopos de
  perfil/e-mail nunca pedidos).
- `tests/google-oauth-client.test.ts`: cobertura mockada (`vi.stubGlobal("fetch", ...)`,
  mesmo padrão de `tests/trello-adapter.test.ts`) da URL de autorização,
  troca de código por token, renovação de access token preservando o
  refresh token quando o Google não devolve um novo, `about.get`, e
  revogação best-effort — nenhuma chamada de rede real.
- `tests/google-errors.test.ts`: todo mapeamento de categoria de erro
  (callback e verificação) devolve texto seguro em PT-BR, nunca a
  categoria/mensagem técnica crua.
- `tests/google-migration.test.ts`: leitura de string das duas migrations
  novas (mesma estratégia de `tests/rls-hardening.test.ts`) — refresh
  token nunca em coluna de texto puro, tabela de credenciais em `private`
  sem nenhum `GRANT`, RLS habilitada nas duas tabelas, políticas de
  insert/update owner-only (mais estritas que select), `security invoker`
  - `search_path` travado nas funções públicas, `security definer` +
    revalidação própria de owner/organização nas três funções privilegiadas
    do envelope, `EXECUTE` revogado de `public`/`anon`, auditoria gravada
    sem segredo no `new_value`, reautorizar nunca cria uma segunda conexão
    ativa, desconectar nunca usa `DELETE`.
- `tests/google-oauth-routes.test.ts`: checagem estática das duas Route
  Handlers — permissão exigida antes do redirect ao Google, toda guard
  clause (state ausente/expirado/incompatível, code ausente, sessão
  incompatível) resolvida antes da única chamada a
  `finalizeGoogleConnection`, cookie sempre apagado (inclusive em
  sucesso), nenhum log de segredo.
- `tests/google-app-layer.test.ts`: a tela é `force-dynamic`, exige
  `google.view`/`google.manage` nos lugares certos, nunca renderiza
  token/segredo/envelope cifrado/IV/tag, desconectar exige confirmação
  explícita, Server Actions exigem `google.manage` e verificam
  confirmação antes de qualquer efeito, o access token nunca é
  persistido, uma falha de revogação no Google nunca bloqueia a
  desconexão local.
- `tests/google-permissions.test.ts`: `google.view`/`google.manage` por
  papel, incluindo a exceção deliberada de administrator, união de
  papéis nunca abrindo `google.manage`, papel corrompido sempre negado.
- `tests/google-scope-boundary.test.ts`: regressão provando, por
  ausência real no código-fonte (não formatação), que esta sessão não
  implementa criação de arquivo/pasta do Drive, upload, Picker, API do
  Forms, watch/Pub/Sub, webhook, Meet, Calendar, service account, worker/
  cron — e que o único domínio de API do Google efetivamente chamado é
  `accounts.google.com`/`oauth2.googleapis.com`/`www.googleapis.com`
  (só `drive/v3/about`).
- `tests/app-shell.test.ts` ajustado: a checagem "shell não importa
  integração externa" ganhou a mesma exceção restrita e nomeada já usada
  pelo Trello, agora também para `src/app/app/configuracoes/google`.
- `tests/permissions.test.ts` ajustado: o teste "administrator tem o
  mesmo conjunto de permissões que owner" passou a expressar a exceção
  `google.manage` explicitamente, em vez de uma igualdade estrita que a
  decisão desta sessão tornou incorreta.
- **Verificação real, fora desta suíte de propósito:** `npm run
verify:rls` (`scripts/rls-persona-check.sql`, seção "Dia 7, Sessão 1")
  roda 34 novas asserções de persona contra o **Postgres remoto real**
  (total 119) — owner/administrator da própria organização,
  vendedor/gestor/operacional/roleless negados, e **owner de outra
  organização (cross-organização) negado** em SELECT, INSERT, leitura do
  envelope cifrado e todos os RPCs de gestão. `npm run verify:remote`
  ganhou uma nova checagem real (`checkAnonCannotReadGoogleConnections`)
  confirmando que um cliente anônimo real recebe erro de permissão
  (`42501`), não lista vazia. `npm run verify:google`
  (`scripts/verify-google-connection.mjs`) é a verificação read-only
  contra o Google real — decifra o envelope armazenado usando
  `GOOGLE_TOKEN_ENCRYPTION_KEY` local, renova o access token, confirma o
  escopo exato via `/tokeninfo` e a identidade via `about.get`; nunca
  cria/altera recurso do Google; reporta honestamente "não configurado"
  quando não há credencial, sem falhar.
- Total após esta sessão: 736 testes locais (141 novos), todos ainda sem
  rede, banco ou navegador — as verificações com rede/banco/serviço real
  (`verify:remote`, `verify:rls`, `verify:google`) ficam deliberadamente
  fora da suíte `npm run test`.

### Dia 7, Sessão 2 — provisionamento controlado de pastas no Google Drive

- `tests/google-drive-structure.test.ts`: normalização de nome de pasta
  (espaço repetido, caractere de controle, nome vazio, acentos
  preservados, comprimento seguro), a árvore aprovada tem exatamente 10
  pastas na ordem certa, raiz sempre primeiro e pai sempre antes de
  filho.
- `tests/google-drive-adapter.test.ts`: cobertura mockada (mesmo padrão
  de `tests/google-oauth-client.test.ts`) de `files.generateIds`
  (espaço/tipo corretos), `files.create` (mimeType de pasta, ID pré-
  gerado, um único parent, `appProperties` opacas,
  `ignoreDefaultVisibility=true`, nunca corpo de mídia), `files.get`
  (campos mínimos, 404 distinto de `trashed`), busca por marcador
  (sintaxe `appProperties has {...}`, nunca escolhe automaticamente entre
  múltiplos candidatos), e `withDriveRetry` (backoff limitado, nunca
  repete erro não-retryable, nunca excede o limite de tentativas).
- `tests/google-drive-errors.test.ts`: todo mapeamento de categoria de
  erro de provisionamento/drift devolve texto seguro em PT-BR.
- `tests/google-drive-migration.test.ts`: leitura de string das três
  migrations novas — refresh/segredo nunca persistido, RLS habilitada
  sem política de `delete`, `select` owner-ou-admin e `insert`/`update`
  só owner, índices únicos parciais cobrindo as cinco vagas lógicas
  (raiz/coleção/raiz de projeto/subpasta/ID externo/marcador), `reserve`
  nunca insere uma segunda linha para a mesma vaga e rejeita reserva
  concorrente/mapeamento ambíguo, `finalize` só aceita o mesmo
  `operation_id` que reservou, `security invoker` + `search_path`
  travado + sem `GRANT ALL` em toda função nova, e a correção real de
  posse cross-organização (conexão/pasta-mãe/projeto) aplicada via
  migration aditiva separada.
- `tests/google-drive-drift.test.ts`: `checkFolderDrift` mockando só
  `getDriveFolder` — `in_sync` quando tudo confere, `missing` para
  lixeira/404, `drift_detected` para marcador/pai/nome divergentes,
  `error` para outras falhas, nunca chama nada além de uma leitura.
- `tests/google-drive-app-layer.test.ts`: a tela é `force-dynamic`, exige
  `google.view`/`google.manage` nos lugares certos, a pré-visualização
  (GET) nunca provisiona, o formulário de provisionar exige confirmação
  nomeando conta/projeto/pastas, nunca oferece excluir/mover/renomear/
  compartilhar/provisionar em massa, nunca renderiza segredo, Server
  Actions exigem `google.manage` e checam confirmação antes de qualquer
  efeito, e propriedades de segurança da orquestração (pasta ativa nunca
  reprocessada, filho nunca antes do pai, recuperação de ambiguidade
  sempre verifica antes de criar, toda chamada real passa por
  `withDriveRetry`, access token nunca persistido).
- `tests/google-scope-boundary.test.ts` (estendido): passou a provar,
  por presença/ausência real no código, que a criação de pasta é a única
  mutação nova (mimeType sempre de pasta, nunca mídia/upload), que só
  `driveAdapter.ts` chama `POST /files`, que nunca há `PATCH`/`DELETE`
  para o Drive, e que os únicos domínios/rotas do Google referenciados
  continuam restritos a OAuth + `about.get` + o conjunto de pastas
  (`generateIds`/`files`/`files/{id}`) + o link de exibição
  `drive.google.com`.
- **Verificação real, fora desta suíte de propósito:** `npm run
verify:rls` (seção "Dia 7, Sessão 2" de `scripts/rls-persona-check.sql`)
  roda 20 novas asserções contra o **Postgres remoto real** (total 139)
  — inclui a regressão direta do bug real de posse cross-organização
  encontrado e corrigido nesta sessão (owner de outra organização
  rejeitado ao referenciar a conexão/pasta-mãe/projeto de `org1`
  especificamente). `npm run verify:remote` ganhou uma nova checagem
  real de negação anônima para `google_drive_folders`. `npm run
verify:drive` (`scripts/verify-drive.mjs`) é a verificação read-only
  contra o Drive real — decifra o envelope, renova o access token, e
  confere cada pasta mapeada (`files.get`) sem criar/mover/renomear/
  compartilhar/apagar nada; reporta honestamente "nada mapeado ainda"
  quando aplicável.
- Total após esta sessão: 825 testes locais (89 novos), todos ainda sem
  rede, banco ou navegador — as verificações com rede/banco/serviço real
  (`verify:remote`, `verify:rls`, `verify:google`, `verify:drive`) ficam
  deliberadamente fora da suíte `npm run test`.

### Dia 7, Sessão 3 — fundação de provisionamento de formulário de onboarding no Google Forms

> A implementação e a suíte abaixo foram escritas por um subagente de
> pesquisa que saiu do escopo pedido (deveria só ler o repositório) —
> auditadas linha por linha nesta sessão antes de serem aceitas
> (`DECISIONS.md`). O texto abaixo descreve o que a auditoria confirmou
> como real, não uma implementação feita do zero por esta sessão.

- `tests/google-forms-structure.test.ts`: template aprovado tem
  exatamente 5 seções e 19 perguntas na ordem certa, digest determinístico
  muda quando qualquer campo do template muda, normalização de nome
  (mesmo padrão de `driveStructure.ts`), nomes de título/arquivo/
  documento temporário seguem exatamente as regras aprovadas.
- `tests/google-forms-adapter.test.ts`: cobertura mockada de
  `forms.create` (`unpublished=true`, payload inicial só com
  `info.title`/`info.documentTitle`, nunca item/setting), `forms.get`
  (extrai itens/`publishSettings` com segurança), `forms.batchUpdate`
  (descrição + itens numa única requisição, `requiredRevisionId` quando
  conhecido, resposta alinhada 1:1 com `itemRequests`), Drive
  `files.update` do arquivo do Form (`addParents`/`removeParents` numa
  única chamada, `appProperties` opacas), busca por marcador (nunca
  escolhe automaticamente entre múltiplos candidatos), e
  `withFormsRetry` (backoff limitado, só para leitura). Token de acesso
  nunca aparece na URL, só no cabeçalho.
- `tests/google-forms-errors.test.ts`: todo mapeamento de categoria de
  erro de provisionamento/drift devolve texto seguro em PT-BR.
- `tests/google-forms-migration.test.ts`: leitura de string da migration
  nova — nenhum segredo/token/e-mail de respondente/resposta persistido,
  RLS habilitada sem política de `delete` nas duas tabelas, `select`
  owner-ou-admin e `insert`/`update` só owner, índices únicos (vaga por
  projeto não parcial, ID externo/marcador/`operation_id` parciais, item
  único por `(form, item_key)`), `reserve_google_form` nunca insere uma
  segunda linha para o mesmo projeto e valida posse de
  conexão/projeto/pasta desde o início, `transition_google_form_state`
  só aceita o mesmo `operation_id` que reservou, `security invoker` +
  `search_path` travado + sem `GRANT ALL`/`GRANT` a `anon` em toda
  função nova.
- `tests/google-forms-drift.test.ts`: `checkFormDrift` mockando
  `getForm`/`getDriveFormFile` — `in_sync` quando tudo confere,
  `missing` para lixeira/404 (Form ou arquivo do Drive), `drift_detected`
  com a lista exata de diferenças (`mimeType`, marcador, pai, nome,
  título, publicado), `error` para outras falhas, **nunca chama nada
  além de uma leitura de cada** (contagem de chamada travada em 1 —
  propriedade que bloqueou uma tentativa de conectar retry automático
  ali durante a auditoria desta sessão, revertida de propósito,
  `DECISIONS.md`).
- `tests/google-forms-app-layer.test.ts`: a tela é `force-dynamic`, exige
  `google.view`/`google.manage` nos lugares certos, a pré-visualização
  (GET) nunca provisiona, o formulário de provisionar exige confirmação
  nomeando conta/projeto/template/contagem de perguntas, nunca oferece
  publicar/excluir/mover/renomear/compartilhar/editar pergunta
  diretamente, nunca renderiza segredo, Server Actions exigem
  `google.manage` e checam confirmação antes de qualquer efeito, e
  propriedades de segurança da orquestração (Form já ativo nunca
  reprocessado, `forms.create` nunca repetido quando já há
  `external_form_id`, criação ambígua nunca tenta um segundo
  `forms.create`, conteúdo parcial/conflitante nunca sobrescrito,
  estrutura já aplicada é reconciliada em vez de reenviada, Drive
  `files.update` move e renomeia numa única chamada, access token nunca
  persistido).
- `tests/google-forms-oauth-scope.test.ts`: escopo obrigatório continua
  só `drive.file`, nenhuma referência a `forms.body`/
  `forms.body.readonly`/`forms.responses.readonly`/escopo amplo do
  Drive, nenhuma autorização incremental, `checkGrantedScopes` nunca
  enfraquecida pelo código de Forms.
- `tests/google-forms-scope-boundary.test.ts`: prova, por
  presença/ausência real no código, que a fundação desta sessão nunca
  coleta/publica resposta, nunca implementa quiz/e-mail/upload de
  arquivo/recibo/edição de resposta/Planilha vinculada/compartilhamento/
  Shared Drive/watch/Pub/Sub/webhook/Docs/Sheets/Slides/Meet/Calendar/
  Apps Script/service account/worker/cron/IA sobre resposta/portal de
  cliente, que `forms.create` sempre usa `unpublished=true`, e que
  `provisionOnboardingForm` cria no máximo um Form por chamada.
- `tests/google-scope-boundary.test.ts` (estendido): as duas checagens
  que bloqueariam qualquer chamada a `forms.googleapis.com` foram
  atualizadas para permitir isso exclusivamente em
  `src/server/google/formsAdapter.ts` — nenhum outro arquivo chama a API
  do Forms diretamente; a checagem de ausência do fluxo completo de
  onboarding (Dia 11+) passou a verificar uso real (query/RPC) de
  `onboarding_records` pelo código do Google, não só a menção do nome da
  tabela em comentário.
- **Verificação real, fora desta suíte de propósito:** `npm run
verify:rls` — nova seção "Dia 7, Sessão 3" de
  `scripts/rls-persona-check.sql`, escrita nesta sessão (a única parte
  desta funcionalidade que não veio do subagente auditado), roda 19
  novas asserções contra o **Postgres remoto real** (total 158) —
  inclui isolamento cross-organização de `reserve_google_form` aplicado
  desde a migration original, restrição a `owner` nas quatro RPCs, e
  idempotência real (repetir a reserva/o upsert de item nunca duplica
  linha). `npm run verify:forms` (`scripts/verify-forms.mjs`) é a
  verificação read-only contra o Google real — reporta honestamente
  "não configurado" quando `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`
  ausentes (confirmado nesta sessão: OAuth não configurado nesta
  máquina).
- Total após esta sessão: 954 testes locais (129 novos em relação à
  Sessão 2 — todos já existentes quando a auditoria começou, nenhum
  teste novo adicionado pela auditoria em si, só duas correções pontuais
  de comentário/SQL fora da suíte Vitest), todos ainda sem rede, banco
  ou navegador — as verificações com rede/banco/serviço real
  (`verify:remote`, `verify:rls`, `verify:google`, `verify:drive`,
  `verify:forms`) ficam deliberadamente fora da suíte `npm run test`.
