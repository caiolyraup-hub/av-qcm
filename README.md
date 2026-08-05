# AV da QCM

Software interno da **QCM Digital**: o centro operacional da empresa,
reunindo clientes, projetos, tarefas, aprovações, custos de IA e memória
operacional em um único lugar. Uso exclusivamente interno — clientes da QCM
não têm acesso a esta aplicação. Veja o produto em detalhe em
[`PRODUCT.md`](./PRODUCT.md).

## Estado atual do projeto

**Dia 1, Sessão 1 — Fundação técnica e documental concluída.**

Existe apenas a base técnica: projeto Next.js executável, página inicial,
rota de verificação de saúde (`/api/health`), padrões de código e
documentação inicial. Nenhuma autenticação, banco de dados ou integração
externa foi implementada ainda. Veja o quadro completo em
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
Cremona, Meta Ads), deploy e CI/CD. Veja a lista completa em
[`PRODUCT.md`](./PRODUCT.md#fora-do-mvp-nesta-fase) e em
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
