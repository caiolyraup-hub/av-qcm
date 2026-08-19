# AV da QCM

Software interno da **QCM Digital**: o centro operacional da empresa,
reunindo clientes, projetos, tarefas, aprovações, custos de IA e memória
operacional em um único lugar. Uso exclusivamente interno — clientes da QCM
não têm acesso a esta aplicação. Veja o produto em detalhe em
[`PRODUCT.md`](./PRODUCT.md).

## Atualização — Dia 7, Sessão 3

Fundação segura de provisionamento de um Google Form de onboarding, não
publicado, por projeto real — reaproveita a árvore de pastas do Google
Drive já provisionada na Sessão 2 e a conexão OAuth já fundada na Sessão
1 (mesmo escopo único `drive.file`, reconfirmado contra a documentação
oficial de referência do Forms API). Template aprovado
(`client_onboarding` v1, 5 seções, 19 perguntas) derivado do subconjunto
respondível-pelo-cliente do contrato de 26 campos de onboarding já
existente em `DATA_MODEL.md`. Saga de provisionamento em três fases
(criação, posicionamento no Drive, conteúdo), cada uma retomável
separadamente — Forms não suporta ID pré-gerado como pastas do Drive
(diferença estrutural central desta sessão), então a recuperação de uma
criação ambígua depende só de nome temporário único e marcador opaco.
Detecção de drift somente leitura, interface em
`/app/configuracoes/google/forms` com prévia exata do template e
confirmação explícita. Validado com 19 novas asserções de persona (total 158) contra o Postgres remoto real, incluindo isolamento
cross-organização aplicado desde a migration original (não como
correção posterior). Ver [`docs/GOOGLE_FORMS.md`](./docs/GOOGLE_FORMS.md)
para o detalhe completo, incluindo o que continua fora de escopo
(publicação, resposta, compartilhamento, Planilha vinculada) e se a
ativação/mutação real aconteceu nesta sessão.

## Atualização — Dia 7, Sessão 2

Primeiro provisionamento real de recurso no Google Drive — só pastas,
com estrutura aprovada por Caio (`AV QCM/Clientes/[código] — [empresa]` +
sete subpastas). Provisionamento idempotente com ID pré-gerado
(`files.generateIds`) como mecanismo central contra duplicação em
retry, recuperação segura de falha ambígua de rede (verifica antes de
criar, nunca cria uma segunda pasta), detecção de drift somente leitura,
interface em `/app/configuracoes/google/drive` com prévia exata e
confirmação explícita. Um bug real de posse cross-organização foi
encontrado e corrigido durante a escrita dos testes, antes de qualquer
dado real existir. Validado com 139 asserções de persona contra o
Postgres remoto real. Ver [`docs/GOOGLE_DRIVE.md`](./docs/GOOGLE_DRIVE.md)
para o detalhe completo, incluindo o que continua fora de escopo
(arquivo, formulário, compartilhamento).

## Atualização — Dia 7, Sessão 1

Fundação segura da conexão OAuth com o Google Workspace (Drive/Forms,
escopo único `https://www.googleapis.com/auth/drive.file`) — nenhuma
pasta, arquivo, formulário ou resposta é criado/lido/alterado nesta
sessão, só a conexão em si. Fluxo completo com `state` CSRF + PKCE S256,
refresh token cifrado (AES-256-GCM, primeira tabela do projeto guardando
um segredo), identidade verificada via Drive `about.get`, interface em
`/app/configuracoes/google` restrita a `owner` para gerenciar
(`google.manage`, primeira exceção deliberada à regra "administrador
igual a proprietário") e `owner`/`administrator` para visualizar
(`google.view`). Validado com 119 asserções de persona contra o Postgres
remoto real, incluindo isolamento cross-organização. Ver
[`docs/GOOGLE_WORKSPACE.md`](./docs/GOOGLE_WORKSPACE.md) para o detalhe
completo, incluindo o que fica para sessões futuras de Drive/Forms.

## Atualização — Dia 5, Sessão 2

Sessão de correção de segurança sobre o Supabase remoto conectado na
Sessão 1 — não implementou funcionalidade nova. Cinco lacunas de
autorização confirmadas e corrigidas diretamente no banco: funções
auxiliares de RLS movidas para um schema `private` nunca exposto ao Data
API (fechando de vez o achado do advisor aceito-sem-corrigir na Sessão
1); alocação de código de gestor/projeto movida de `DEFAULT` de coluna
para um trigger que autoriza antes de consumir a sequência; `audit_logs`
não aceita mais ator nulo; a organização nunca mais pode ficar sem
proprietário nem ter o papel `owner` concedido/removido por quem não é
`owner`; um usuário sem papel nenhum não vê mais o diretório de colegas.
Índices de chave estrangeira ausentes corrigidos. Tudo validado com 28
asserções contra o Postgres remoto real (JWT simulada, transação sempre
revertida — não é login real). Ver
[`docs/RLS.md`](./docs/RLS.md) seção 12 e [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md)
seção 12 para o detalhe completo, incluindo um efeito colateral real
registrado sem esconder (consumo permanente de parte das sequências de
código durante os próprios testes desta sessão).

## Atualização — Dia 5, Sessão 1

Primeiro projeto Supabase remoto real conectado (`qcm-creative-factory`) e
primeiro caminho de autenticação validado contra o serviço de verdade:
migrations conferidas no banco real, grants do Data API corrigidos
(achado real de segurança de um projeto reaproveitado), cadastro público e
login anônimo desabilitados, acesso anônimo a dados operacionais negado
por erro de permissão real. Ver
[`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) e o relatório final
da sessão para o que foi validado com a conta real de Caio.

## Atualização — Dia 4, Sessão 3

O shell interno passou por uma revisão de acessibilidade, responsividade e
consistência visual: navegação mobile real (drawer com botão, `aria-expanded`,
`Escape`, foco travado), link "Pular para o conteúdo", rota ativa exposta via
`aria-current`, indicador de foco consistente, `prefers-reduced-motion`
respeitado, e ações futuras desabilitadas com explicação sempre visível (não
apenas `title`). Nenhuma capacidade operacional real foi implementada. Ver
[`docs/ACCESSIBILITY.md`](./docs/ACCESSIBILITY.md) e
[`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md).

## Atualização — Dia 4, Sessão 2

A área interna agora tem arquitetura da informação centralizada: navegação em
grupos, metadados tipados de rotas, páginas com hierarquia operacional distinta
e fluxos futuros documentados sem declarar funcionamento real. A AV continua em
destaque como comando central, Rosa permanece como área proprietária protegida,
e as telas informam quando banco, IA ou integrações ainda não estão conectados.

Novos documentos: [`docs/INFORMATION_ARCHITECTURE.md`](./docs/INFORMATION_ARCHITECTURE.md)
e [`docs/USER_FLOWS.md`](./docs/USER_FLOWS.md).

## Estado atual do projeto

**Dia 7, Sessão 3 concluída — fundação de provisionamento de formulário de onboarding no Google Forms.**

Ver [`docs/GOOGLE_FORMS.md`](./docs/GOOGLE_FORMS.md) para o detalhe
completo, incluindo se a ativação/mutação real aconteceu nesta sessão.

**Dia 7, Sessão 1 concluída — fundação segura da conexão OAuth com o Google Workspace.**

Ver [`docs/GOOGLE_WORKSPACE.md`](./docs/GOOGLE_WORKSPACE.md) para o
detalhe completo. Nenhum recurso real do Drive/Forms foi criado — o
escopo desta sessão foi só a conexão segura.

**Dia 5, Sessão 2 concluída — endurecimento de autorização do Supabase remoto real.**

Ver [`docs/RLS.md`](./docs/RLS.md) seção 12 para o detalhe completo.
Nenhuma funcionalidade operacional nova — o escopo foi correção de
segurança sobre a base conectada na Sessão 1.

**Dia 5, Sessão 1 concluída — primeira conexão real com Supabase.**

Ver [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) para o detalhe
completo. Nenhuma funcionalidade operacional nova (projetos, carteira,
Cremona) foi implementada — o escopo desta sessão foi só a infraestrutura
de autenticação/banco real.

**Dia 4, Sessão 3 concluída — acessibilidade, responsividade e consistência
visual do shell interno.**

Ver detalhes completos em [`docs/ACCESSIBILITY.md`](./docs/ACCESSIBILITY.md) e
[`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md). Nenhum dado
real, IA real, integração externa ou Supabase remoto foi conectado.

**Dia 4, Sessão 2 concluída — shell e arquitetura da informação da área interna.**

A aplicação agora tem uma primeira experiência interna utilizável: shell comum
em `/app`, navegação principal, topo com usuário/papel/AV, central "Hoje",
área `/app/av` como comando conversacional, placeholders úteis para Clientes,
Produção, Aprovações, Relatórios, Reuniões, Carteira e Configurações, e Rosa
como visão proprietária condicionada à autorização já criada no Dia 3. A Sessão
2 removeu dados fictícios operacionais e reorganizou as telas com estados
honestos de indisponibilidade; não há chat com IA real, integrações externas,
Supabase remoto, portal de cliente ou deploy.

**Dia 3 concluído — Autenticação, papéis, matriz de permissões e testes
de fronteira de acesso.**

O Dia 1 entregou a fundação técnica e documental; o Dia 2 entregou o
schema físico do banco (Sessão 1), a revisão de segurança e retenção
(Sessão 2) e a primeira versão funcional de RLS (Sessão 3). O Dia 3
entregou Supabase Auth SSR (Sessão 1: login por e-mail/senha, rotas
`/login`, `/auth/callback`, `/logout`, `/app`, helpers de usuário atual
e papéis vindos do banco, Caio previsto como proprietário/gestor `001`/
AV Rosa), a matriz de permissões e a experiência administrativa inicial
(Sessão 2: catálogo de 43 permissões, 11 ações sensíveis, rotas mínimas
`/app/admin`/`/app/rosa`) e, nesta Sessão 3, os testes integrados que
provam que cada papel (Proprietário/Rosa, Administrador, Vendedor,
Gestor, Operacional) consegue fazer o que deve e é bloqueado do que não
deve — ver [`docs/ACCESS_TEST_PLAN.md`](./docs/ACCESS_TEST_PLAN.md).
**Nenhum projeto Supabase remoto foi criado ou conectado em nenhuma das
três sessões** — o login não pode ser exercitado de ponta a ponta ainda;
ver [`RUNBOOK.md`](./RUNBOOK.md) para o roteiro de setup real e o
checklist manual de validação. Veja o quadro completo em
[`TASKS.md`](./TASKS.md).

## Requisitos locais

- Node.js 20.9+ (versão registrada em [`.nvmrc`](./.nvmrc))
- `npm` (único gerenciador de pacotes deste projeto)

## Instalação

```bash
npm install
```

## Execução

```bash
npm run dev
```

Acesse `http://localhost:3000`.

## Comandos disponíveis

| Comando                 | Descrição                                                                                                                                                                                                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`           | Sobe o servidor de desenvolvimento                                                                                                                                                                                                                                                      |
| `npm run build`         | Gera o build de produção                                                                                                                                                                                                                                                                |
| `npm run start`         | Roda o build de produção                                                                                                                                                                                                                                                                |
| `npm run lint`          | Executa o ESLint                                                                                                                                                                                                                                                                        |
| `npm run typecheck`     | Verifica os tipos com TypeScript                                                                                                                                                                                                                                                        |
| `npm run test`          | Executa a suíte de testes (Vitest)                                                                                                                                                                                                                                                      |
| `npm run test:watch`    | Executa os testes em modo observador                                                                                                                                                                                                                                                    |
| `npm run format`        | Formata o código com Prettier                                                                                                                                                                                                                                                           |
| `npm run format:check`  | Verifica formatação sem alterar arquivos                                                                                                                                                                                                                                                |
| `npm run verify:remote` | Verifica o Supabase remoto real (requer `.env.local`)                                                                                                                                                                                                                                   |
| `npm run verify:rls`    | Testa isolamento de RLS contra o Postgres remoto real, com fixtures/JWT simulada, sempre revertido (custo real e pequeno em sequências de código a cada execução — ver `docs/RLS.md` seção 12.6)                                                                                        |
| `npm run verify:google` | Verifica a conexão real com o Google Workspace (read-only): decifra a credencial armazenada, renova o access token, confirma escopo e identidade (requer Supabase CLI logado — ver `docs/GOOGLE_WORKSPACE.md`)                                                                          |
| `npm run verify:drive`  | Verifica as pastas reais mapeadas no Google Drive (read-only): confere ID, tipo, pai, marcador e nome de cada pasta mapeada, nunca cria/move/renomeia/apaga nada (requer Supabase CLI logado — ver `docs/GOOGLE_DRIVE.md`)                                                              |
| `npm run verify:forms`  | Verifica os formulários reais mapeados no Google Forms (read-only): confere ID, template, digest, título, `mimeType`, pai, marcador, estado de publicação e estrutura de seções/perguntas, nunca cria/publica/move/apaga nada (requer Supabase CLI logado — ver `docs/GOOGLE_FORMS.md`) |

## Shell interno (Dia 4, Sessão 1)

- `src/app/app/layout.tsx` protege a área interna, resolve o usuário atual e
  aplica `AppShell` em todas as rotas de `/app`.
- `src/config/navigation.ts` define a navegação: Hoje, AV, Clientes,
  Produção, Aprovações, Relatórios, Reuniões, Carteira, Configurações e Rosa.
- `src/components/app/*` concentra os componentes reutilizáveis do shell:
  `AppShell`, `Sidebar`, `Topbar`, `PageHeader`, `StatusBadge`,
  `StateBlock`, `MetricTile`, `TaskList`, `ProjectSwitcher`,
  `AssistantPanel` e `PlaceholderPage`.
- `/app/av` deixa claro que a AV será o centro do uso, mas o campo de mensagem
  está desabilitado e marcado como "em breve".
- `/app/rosa` mantém `canUseRosa()` server-side e comunica visão proprietária,
  acesso global, permissões administrativas, riscos/carga/custos futuros e modo
  "ver como usuário" futuro.

## Estrutura principal

```
src/
  app/            rotas (App Router), incluindo /api/health
  components/     componentes de interface
  components/ui/  primitivos de UI reutilizáveis
  lib/            utilitários puros, sem estado
  server/         lógica server-side / domínio
  types/          tipos compartilhados
  config/         configuração e constantes públicas
tests/            testes automatizados (Vitest)
```

## Autenticação (Dia 3, Sessão 1)

- Login interno por e-mail e senha via Supabase Auth SSR (`@supabase/ssr`
  - `@supabase/supabase-js`), sem cadastro público — contas são
    provisionadas manualmente (ver [`RUNBOOK.md`](./RUNBOOK.md)).
- `src/proxy.ts` (Next.js 16 renomeou `middleware.ts` para `proxy.ts`)
  atualiza a sessão em toda requisição e redireciona quem não está
  autenticado para `/login` ao acessar `/app`.
- `src/server/auth/current-user.ts` resolve o usuário atual e seus
  papéis a partir de `app_users`/`user_roles`/`roles` — nunca de
  `user_metadata` do Supabase, que o próprio usuário poderia editar.
- Sem `.env.local` preenchido, `/login` mostra uma mensagem clara em vez
  de quebrar o build ou a aplicação.
- **Nenhum projeto Supabase remoto foi criado nesta sessão** — o código
  está pronto, mas o login não pode ser testado ponta a ponta até um
  projeto real existir.

## Limites do Dia 3

Não implementados ainda (documentados, não construídos): painel visual
completo de Rosa e da administração (Dia 4 em diante), chat com IA (Dia
8+), integrações externas além do Supabase e da projeção manual para
Trello (OpenAI, Anthropic, Google, Cremona, Meta Ads), deploy e CI/CD
real. Veja a lista
normativa completa em [`docs/SCOPE.md`](./docs/SCOPE.md) e o quadro de
sessões em [`TASKS.md`](./TASKS.md).

### Dia 6, Sessão 3 — Trello reconciliation

A integração com Trello continua sendo uma projeção operacional interna:
a AV é a fonte da verdade. A Sessão 3 adiciona prévia de reconciliação
somente leitura, correção confirmada de drift, reparo explícito de
mapeamento stale, recriação separada de card ausente, retry limitado e
painel de saúde em `/app/configuracoes/trello`. Não há worker em segundo
plano, webhook real, tunnel, deploy ou sincronização em massa.

## Referências

- [`AGENTS.md`](./AGENTS.md) — regras de engenharia para qualquer agente
- [`PRODUCT.md`](./PRODUCT.md) — visão de produto
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — arquitetura técnica
- [`DATA_MODEL.md`](./DATA_MODEL.md) — modelo conceitual de dados
- [`TASKS.md`](./TASKS.md) — quadro de desenvolvimento
- [`DECISIONS.md`](./DECISIONS.md) — decisões técnicas registradas
- [`TESTING.md`](./TESTING.md) — estratégia de testes
- [`RUNBOOK.md`](./RUNBOOK.md) — operação local
- [`PROMPT_LOG.md`](./PROMPT_LOG.md) — histórico de sessões de
  desenvolvimento

### Domínio de negócio (`docs/`)

- [`docs/DOMAIN.md`](./docs/DOMAIN.md) — glossário, personas, regras de
  negócio, eventos, estados e invariantes
- [`docs/MODULES.md`](./docs/MODULES.md) — mapa dos 21 módulos da
  aplicação, com o cronograma oficial de 21 dias
- [`docs/FLOWS.md`](./docs/FLOWS.md) — 20 fluxos operacionais ponta a
  ponta, com diagramas
- [`docs/SCOPE.md`](./docs/SCOPE.md) — escopo do MVP, fora do MVP e
  evoluções futuras
- [`docs/RISKS.md`](./docs/RISKS.md) — registro de riscos (R-01 a R-40)
- [`docs/OPEN_QUESTIONS.md`](./docs/OPEN_QUESTIONS.md) — questões abertas
  e ambiguidades
- [`docs/TRACEABILITY.md`](./docs/TRACEABILITY.md) — rastreabilidade de
  requisitos
- [`docs/PERMISSIONS.md`](./docs/PERMISSIONS.md) — matriz de permissões
  por papel
- [`docs/ADMIN_EXPERIENCE.md`](./docs/ADMIN_EXPERIENCE.md) — experiência
  de Rosa e dos demais papéis
- [`docs/ACCESS_TEST_PLAN.md`](./docs/ACCESS_TEST_PLAN.md) — plano de
  testes de acesso por persona
- [`docs/ACCESSIBILITY.md`](./docs/ACCESSIBILITY.md) — acessibilidade do
  shell interno (Dia 4, Sessão 3)
- [`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md) — registro
  de verificação visual em navegador (Dia 4, Sessão 3)
- [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) — conexão com o
  Supabase remoto real, grants, Auth interno e recuperação de divergência
  (Dia 5, Sessão 1)
- [`docs/GOOGLE_WORKSPACE.md`](./docs/GOOGLE_WORKSPACE.md) — conexão OAuth
  segura com o Google Workspace, criptografia do refresh token, RLS e
  interface de configuração (Dia 7, Sessão 1)
- [`docs/GOOGLE_DRIVE.md`](./docs/GOOGLE_DRIVE.md) — provisionamento
  idempotente de pastas no Google Drive, estrutura aprovada, detecção de
  drift e recuperação operacional (Dia 7, Sessão 2)
- [`docs/GOOGLE_FORMS.md`](./docs/GOOGLE_FORMS.md) — fundação de
  provisionamento de um Google Form de onboarding não publicado por
  projeto, template aprovado, recuperação de criação ambígua e detecção
  de drift (Dia 7, Sessão 3)

### Engenharia e processo

- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — convenções de contribuição
- [`docs/DEVELOPMENT_WORKFLOW.md`](./docs/DEVELOPMENT_WORKFLOW.md) —
  regra das três sessões, paralelismo, branches e worktrees
- [`docs/DEFINITION_OF_DONE.md`](./docs/DEFINITION_OF_DONE.md) —
  definição de pronto (sessão, funcionalidade, integração, IA, banco,
  produção)
- [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) — integração
  contínua local (format, lint, typecheck, test, build)
