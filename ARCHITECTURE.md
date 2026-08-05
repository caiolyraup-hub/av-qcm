# ARCHITECTURE.md — AV da QCM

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

- **Frontend (`src/app`, `src/components`)**: páginas, layouts e
  componentes de interface. Fala português para o usuário final. Não contém
  regra de negócio — apenas apresentação e composição.
- **Domínio/servidor (`src/server`, `src/lib`)**: lógica que roda no
  servidor (rotas de API, regras de negócio, funções puras reutilizáveis).
  `src/lib` guarda utilitários genéricos e sem estado; `src/server` guarda
  lógica específica de domínio server-side.
- **Configuração (`src/config`)**: constantes e configuração pública da
  aplicação (nome, descrição, identificadores de serviço). Nunca contém
  segredos.
- **Tipos (`src/types`)**: contratos de dados compartilhados entre camadas.
- **Integrações (futuro)**: quando implementadas, viverão isoladas em
  módulos próprios (ex.: `src/server/integrations/*`), nunca misturadas
  diretamente com componentes de interface.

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

| Sistema      | Papel na arquitetura                                     |
| ------------ | -------------------------------------------------------- |
| Google Drive | Armazenamento operacional dos arquivos dos clientes      |
| Trello       | Projeção operacional de tarefas (não é fonte da verdade) |
| Google Forms | Captura de dados de onboarding                           |
| Google Meet  | Reuniões e transcrições                                  |
| Cremona      | Sistema conectado (detalhes a definir em sessão própria) |
| Meta Ads     | Planilhas exportadas, importadas para métricas na AV     |

## AV como fonte central da verdade

Qualquer dado espelhado de um sistema externo (ex.: um card do Trello) é uma
**projeção**, não a origem. Conflitos são resolvidos a favor do banco da AV.
Essa regra vale desde a primeira integração implementada.

## Estratégia inicial de ambientes

- Um único ambiente local de desenvolvimento nesta sessão (`development`),
  identificado por `APP_ENV` (ver `.env.example`).
- Ambientes de `staging` e `production` serão configurados quando o deploy
  for autorizado, em sessão futura.

## Decisões ainda a implementar em sessões futuras

- Autenticação real de funcionários e papéis/permissões.
- Schema físico do banco (migrations) e políticas de acesso (RLS).
- Camada de provedores de IA.
- Integrações externas listadas acima.
- Pipeline de deploy e CI.

Ver `DECISIONS.md` para o registro formal de decisões já tomadas nesta
sessão.
