# AGENTS.md — Regras de engenharia para qualquer agente

Este documento é a **fonte principal das regras de engenharia** deste repositório.
Vale para qualquer agente de desenvolvimento (humano ou IA) e para qualquer
ferramenta (Claude Code, Codex, Cursor, etc). Nenhuma regra aqui depende de uma
ferramenta específica.

## 1. Antes de qualquer alteração

- Inspecione o estado real do projeto (`git status`, estrutura de pastas,
  `package.json`) antes de agir. Nunca assuma o estado a partir de memória de
  sessões anteriores.
- Preserve qualquer alteração do usuário que já esteja no repositório. Não
  apague, sobrescreva ou reorganize arquivos sem necessidade direta da tarefa.
- Se encontrar arquivos ou branches não reconhecidos, investigue antes de
  remover ou substituir — podem ser trabalho em andamento.

## 2. Segurança

- Nunca inclua segredos, tokens, chaves ou credenciais em código, testes,
  logs, commits ou documentação.
- `.env.example` deve conter apenas categorias de variáveis com valores
  vazios ou fictícios. Nunca crie ou versione um `.env` real.
- Não exponha versões de dependências, stack trace interno ou detalhes de
  infraestrutura em respostas públicas (ex.: `/api/health`).
- Valide explicitamente qualquer dado vindo de fora do sistema (formulários,
  APIs externas, uploads) antes de confiar nele.

## 3. Organização do repositório

- Estrutura padrão: `src/app` (rotas), `src/components` (UI reutilizável,
  com `src/components/ui` para primitivos), `src/lib` (utilitários puros),
  `src/server` (lógica server-side), `src/types` (tipos compartilhados),
  `src/config` (configuração e constantes públicas), `tests` (testes).
- Um único gerenciador de pacotes (`npm`) e um único lockfile
  (`package-lock.json`). Nunca adicione `pnpm-lock.yaml` ou `yarn.lock`.
- Imports internos usam sempre o alias `@/*` (equivalente a `src/*`).

## 4. Convenções de código

- TypeScript em modo estrito. Não use `any` sem justificativa explícita em
  comentário.
- Identificadores técnicos (variáveis, funções, tipos, arquivos) em inglês.
  Textos de interface voltados ao usuário em português brasileiro.
- Componentes pequenos e objetivos, com responsabilidade única.
- Separe claramente interface (`src/app`, `src/components`), domínio
  (`src/server`, `src/lib`) e infraestrutura/integrações futuras.
- Comente apenas o que não é óbvio pelo código: decisões não triviais,
  riscos, contornos de bugs. Não descreva o que o código já mostra.
- Nenhum código morto, nenhuma abstração criada "para o futuro" sem uso
  atual, nenhum módulo fictício apenas para parecer completo.

## 5. Comandos obrigatórios de verificação

Antes de considerar qualquer alteração pronta, execute e garanta sucesso em:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

Se algum comando falhar, corrija a causa raiz e execute novamente. Nunca
declare uma tarefa concluída com verificação falhando ou pulando etapas
(`--no-verify` e afins são proibidos sem autorização explícita do usuário).

## 6. Escopo por sessão

- Cada sessão de desenvolvimento tem um escopo definido (ver `TASKS.md` e
  `PROMPT_LOG.md`). Não implemente funcionalidades de sessões futuras, mesmo
  que pareçam simples ou relacionadas.
- Integrações externas (Supabase, OpenAI, Anthropic, Google, Trello,
  Cremona, Meta Ads) só devem ser implementadas quando a sessão
  correspondente autorizar. Antes disso, apenas documente-as.
- Se uma ambiguidade não bloquear o trabalho, escolha a opção mais simples,
  segura e reversível, e registre a decisão em `DECISIONS.md`. Só pergunte ao
  usuário quando houver um impedimento real.

## 7. Definição de pronto

Critérios detalhados e específicos por tipo de entrega (sessão,
funcionalidade, integração, geração de IA, banco/segurança, produção)
vivem em [`docs/DEFINITION_OF_DONE.md`](./docs/DEFINITION_OF_DONE.md).
Resumo mínimo válido para qualquer tarefa:

- O código compila e passa em todas as verificações da seção 5.
- A funcionalidade foi testada manualmente (quando houver interface) ou por
  teste automatizado (quando for lógica pura).
- A documentação relevante (`README.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`,
  `TASKS.md`, `DECISIONS.md`) foi atualizada, se a mudança afetar o que
  esses documentos descrevem.
- Não há segredos, arquivos temporários ou artefatos de build no commit.

## 8. Testes

- Toda lógica de domínio nova (funções puras, regras de negócio) deve ter
  teste automatizado real, que verifique comportamento, não apenas execute
  sem erro.
- Não crie testes triviais (`true === true`) só para existir cobertura.
- Testes não devem depender de rede, banco de dados, navegador ou
  credenciais reais.

## 9. Branches, commits e worktrees

- Trabalhe em uma branch isolada por sessão/tarefa quando o repositório
  ainda não estiver em uma. Nomes de branch devem ser neutros, descrevendo o
  trabalho, não a ferramenta que o executou (padrão
  `d{dia}-s{sessão}-{descrição}` — ver
  [`docs/DEVELOPMENT_WORKFLOW.md`](./docs/DEVELOPMENT_WORKFLOW.md)).
- Quando houver sessões paralelas no mesmo dia, cada uma roda em seu
  próprio worktree, com propriedade de arquivos declarada explicitamente.
  Nunca execute dois agentes no mesmo diretório de trabalho ao mesmo
  tempo.
- Mensagens de commit devem ser objetivas e descrever a motivação da
  mudança, não apenas o que mudou.
- Nunca faça `push`, `force push` ou deploy sem autorização explícita do
  usuário na conversa atual.
- Nunca use `git reset --hard`, `git clean -f` ou comandos destrutivos
  similares sem necessidade comprovada e sem antes verificar se há trabalho
  não commitado que seria perdido.

## 10. Documentação viva

- Sempre que uma mudança tornar um documento desatualizado, atualize o
  documento na mesma tarefa. Documentação desatualizada é considerada um
  defeito, não um item separado.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
