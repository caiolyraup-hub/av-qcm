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

## Next.js e Vercel

- App Router com `src/` e alias `@/*`.
- Estrutura compatível com deploy na Vercel sem configuração adicional além
  de variáveis de ambiente.
- Nenhum deploy foi realizado nesta sessão.

## Supabase (planejado)

Será a fonte de PostgreSQL, autenticação e armazenamento interno da AV. O
banco da AV é a **fonte principal da verdade** da organização — dados
importados de ferramentas externas (Trello, planilhas do Meta Ads) são
sincronizados para dentro dele, não o contrário. Schema físico e políticas
de acesso serão definidos a partir do Dia 2 (ver `DATA_MODEL.md`).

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

- Autenticação real de funcionários e papéis/permissões.
- Schema físico do banco (migrations) e políticas de acesso (RLS).
- Camada de provedores de IA.
- Integrações externas listadas acima.
- Pipeline de deploy (a CI local já existe; deploy continua fora de
  escopo).

Ver `DECISIONS.md` para o registro formal de decisões já tomadas.
