# CONTRIBUTING.md — Convenções de contribuição

> Independente de ferramenta: vale para qualquer agente (humano ou IA) e
> qualquer executor (Codex, Claude Code, etc). A fonte de regras de
> engenharia é `AGENTS.md`; este documento detalha convenções práticas de
> contribuição do dia a dia.

## Preparação do ambiente

- Node.js na versão registrada em [`.nvmrc`](./.nvmrc) (atualmente 24).
- `npm` como único gerenciador de pacotes — nunca `pnpm` ou `yarn`; nunca
  mais de um lockfile no repositório.
- `npm install` para instalar dependências.

## Comandos locais

```bash
npm run dev            # servidor de desenvolvimento
npm run build           # build de produção
npm run start            # roda o build de produção
npm run lint             # ESLint
npm run typecheck        # TypeScript
npm run test              # Vitest (uma vez)
npm run test:watch        # Vitest (modo observador)
npm run format             # Prettier (escreve)
npm run format:check        # Prettier (somente verifica)
```

Antes de considerar qualquer trabalho pronto, execute, em sequência:
`format:check`, `lint`, `typecheck`, `test`, `build` — todos precisam
passar (ver `docs/DEFINITION_OF_DONE.md`).

## Convenção de branches

```
d{dia}-s{sessão}-{descrição-curta}
```

Exemplos: `d01-s01-fundacao`, `d01-s02-dominio`, `d01-s03-integracao`,
`d02-s01-banco`. Nomes neutros — nunca acoplados ao nome do agente ou
ferramenta que executou a sessão. Detalhes completos em
[`docs/DEVELOPMENT_WORKFLOW.md`](./docs/DEVELOPMENT_WORKFLOW.md).

## Convenção de commits

- Mensagens objetivas, no imperativo, descrevendo a motivação da
  mudança — não apenas o que mudou.
- Prefixos livres, mas consistentes com o histórico do repositório
  (`chore:`, `docs:`, `feat:`, `fix:` — ver `git log` para exemplos já
  usados).
- Uma sessão normalmente gera um commit final coeso; não crie commits
  intermediários "WIP" no histórico principal.

## Fluxo das três sessões e worktrees

Ver [`docs/DEVELOPMENT_WORKFLOW.md`](./docs/DEVELOPMENT_WORKFLOW.md) para
a regra completa de paralelismo entre Sessão 1/Sessão 2 e o papel de
integração da Sessão 3, incluindo exemplos de `git worktree` para
Windows.

## Propriedade de arquivos

Cada sessão paralela declara explicitamente quais arquivos pode criar,
quais pode alterar, e quais são reservados para a sessão de integração
(tipicamente `package.json`, lockfile, migrations centrais, documentação
principal, configuração global). Nunca edite um arquivo fora da sua
propriedade declarada sem antes verificar conflito com outra sessão em
andamento.

## Idioma

- Documentos e interface (textos visíveis ao usuário): **português
  brasileiro**.
- Identificadores técnicos (variáveis, funções, tipos, arquivos, nomes de
  branch): **inglês**, exceto onde a convenção de branch do projeto usa
  português para a descrição curta (ex.: `d01-s01-fundacao`).

## TypeScript estrito

`strict: true` está ativo desde a Sessão 1 e não deve ser relaxado. Não
use `any` sem justificativa explícita em comentário.

## Proibição de segredos no repositório

Nunca commite tokens, chaves, senhas ou credenciais — em código, testes,
logs, documentação ou nomes de arquivo. `.env.example` só pode conter
valores vazios ou fictícios. Antes de commitar, revise o diff em busca de
segredos, especialmente ao trabalhar com integrações (ver `RISKS.md`
R-06).

## Testes

Toda lógica de domínio nova precisa de teste automatizado real (que
verifique comportamento, não apenas execução sem erro). Testes não podem
depender de rede, banco de dados, navegador ou credenciais reais nesta
fase do projeto (ver `TESTING.md`).

## Atualização da documentação

Uma mudança que torna um documento desatualizado deve atualizar esse
documento na mesma sessão — documentação desatualizada é um defeito, não
um item separado (ver `AGENTS.md` seção 10).

## Revisão do diff

Antes de encerrar uma sessão ou abrir uma PR, revise o diff completo:
nenhum arquivo fora do escopo declarado da sessão, nenhum segredo,
nenhum artefato de build (`node_modules`, `.next`) e nenhuma alteração
não relacionada ao objetivo da sessão.

## Push e deploy

Nunca faça `push`, `force push` ou deploy sem autorização explícita do
usuário na conversa atual, mesmo que a sessão anterior tenha autorizado
uma ação semelhante.

## Working tree com alterações do usuário

Antes de qualquer alteração, inspecione `git status`. Se houver trabalho
não commitado que não foi feito pela sessão atual, preserve-o — não use
`git reset --hard`, `git clean -f` ou comandos destrutivos equivalentes
sem necessidade comprovada e sem antes confirmar que nada será perdido.

## Como relatar bloqueios

Se a sessão encontrar um impedimento real (ambiguidade que não pode ser
resolvida com a opção mais simples e segura, identidade Git ausente,
dependência não instalável, etc.), documente o bloqueio
explicitamente no relatório final da sessão e em `TASKS.md` (seção
"Bloqueios"), em vez de tentar contornar silenciosamente ou fingir que
foi resolvido.
