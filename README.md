# AV da QCM

Software interno da **QCM Digital**: o centro operacional da empresa,
reunindo clientes, projetos, tarefas, aprovações, custos de IA e memória
operacional em um único lugar. Uso exclusivamente interno — clientes da QCM
não têm acesso a esta aplicação. Veja o produto em detalhe em
[`PRODUCT.md`](./PRODUCT.md).

## Estado atual do projeto

**Dia 1, Sessão 3 — Integração, decisões, CI e definição de pronto
concluídas.**

A fundação técnica (Sessão 1) está pronta: projeto Next.js executável,
página inicial, rota de verificação de saúde (`/api/health`), padrões de
código e documentação inicial. A Sessão 2 formalizou o domínio de negócio
completo. A Sessão 3 integrou as duas, corrigiu inconsistências (cronograma
de 21 dias, fuso horário), consolidou decisões pendentes do Plano Mestre,
criou a CI local e formalizou convenções de desenvolvimento — sem
implementar nenhuma funcionalidade nova: nenhuma autenticação, banco de
dados ou integração externa foi implementada ainda. Veja o quadro completo
em [`TASKS.md`](./TASKS.md).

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

| Comando                | Descrição                                |
| ---------------------- | ---------------------------------------- |
| `npm run dev`          | Sobe o servidor de desenvolvimento       |
| `npm run build`        | Gera o build de produção                 |
| `npm run start`        | Roda o build de produção                 |
| `npm run lint`         | Executa o ESLint                         |
| `npm run typecheck`    | Verifica os tipos com TypeScript         |
| `npm run test`         | Executa a suíte de testes (Vitest)       |
| `npm run test:watch`   | Executa os testes em modo observador     |
| `npm run format`       | Formata o código com Prettier            |
| `npm run format:check` | Verifica formatação sem alterar arquivos |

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

## Limites desta primeira sessão

Não implementados nesta sessão (documentados, não construídos):
autenticação, banco de dados, papéis e permissões reais, Rosa funcional,
qualquer integração externa (Supabase, OpenAI, Anthropic, Google, Trello,
Cremona, Meta Ads), deploy e CI/CD. Veja a lista normativa completa em
[`docs/SCOPE.md`](./docs/SCOPE.md) e o quadro de sessões em
[`TASKS.md`](./TASKS.md).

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
- [`docs/RISKS.md`](./docs/RISKS.md) — registro de riscos (R-01 a R-35)
- [`docs/OPEN_QUESTIONS.md`](./docs/OPEN_QUESTIONS.md) — questões abertas
  e ambiguidades
- [`docs/TRACEABILITY.md`](./docs/TRACEABILITY.md) — rastreabilidade de
  requisitos

### Engenharia e processo

- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — convenções de contribuição
- [`docs/DEVELOPMENT_WORKFLOW.md`](./docs/DEVELOPMENT_WORKFLOW.md) —
  regra das três sessões, paralelismo, branches e worktrees
- [`docs/DEFINITION_OF_DONE.md`](./docs/DEFINITION_OF_DONE.md) —
  definição de pronto (sessão, funcionalidade, integração, IA, banco,
  produção)
- [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) — integração
  contínua local (format, lint, typecheck, test, build)
