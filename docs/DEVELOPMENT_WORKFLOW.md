# DEVELOPMENT_WORKFLOW.md — Estratégia de desenvolvimento paralelo

> Este documento é independente de ferramenta: os prompts descritos aqui
> podem ser executados pelo Codex, Claude Code ou qualquer outro agente
> de desenvolvimento. Nenhuma regra aqui depende de uma ferramenta
> específica (ver `AGENTS.md`).

## 1. Regra das três sessões

Cada dia do cronograma (ver `docs/MODULES.md`) é dividido em até três
sessões:

- **Sessão 1 — implementação principal.** Executa o núcleo do escopo do
  dia.
- **Sessão 2 — módulo independente, análise ou implementação paralela.**
  Trabalha em algo que não colide com a Sessão 1 (arquivos diferentes,
  módulo diferente, ou uma análise/revisão que não escreve código de
  produto).
- **Sessão 3 — integração, resolução de conflitos, testes e
  documentação.** Reconcilia o que as Sessões 1 e 2 produziram, resolve
  divergências, roda as verificações completas e atualiza a
  documentação.

Esta sessão (Dia 1, Sessão 3) é um exemplo do papel da terceira sessão:
integrar a fundação técnica (Sessão 1) com a documentação estratégica
(Sessão 2), corrigir inconsistências e preparar o próximo dia.

## 2. Regra de paralelismo

As Sessões 1 e 2 de um mesmo dia só podem trabalhar **simultaneamente**
quando **todas** as condições abaixo forem verdadeiras:

- Partem do mesmo commit-base já integrado (o commit final da Sessão 3 do
  dia anterior).
- Estão em branches diferentes.
- Estão em worktrees diferentes (ver seção 5).
- Têm propriedade de arquivos claramente separada (ver seção 3).
- Não alteram simultaneamente arquivos compartilhados.

**Nunca execute dois agentes no mesmo diretório de trabalho ao mesmo
tempo.** Se duas sessões precisarem tocar o mesmo arquivo, elas não são
paralelizáveis — ou uma espera a outra, ou o arquivo é dividido, ou a
tarefa vira uma sessão única.

## 3. Propriedade de arquivos

Todo prompt de sessão deve declarar explicitamente:

- **Arquivos que a sessão pode criar.**
- **Arquivos que a sessão pode alterar.**
- **Arquivos compartilhados reservados para a Sessão 3** (integração).
- **Dependências que podem ser modificadas** (se nenhuma, dizer
  explicitamente "nenhuma").
- **Critério de aceite** da sessão.

Arquivos como `package.json`, o lockfile, migrations centrais,
documentação principal (`README.md`, `AGENTS.md`, `PRODUCT.md`,
`ARCHITECTURE.md`, `DATA_MODEL.md`, `TASKS.md`, `DECISIONS.md`) e
configuração global (`tsconfig.json`, `eslint.config.mjs`, CI) devem ter
**um único proprietário por sessão** — normalmente a Sessão 3, que
consolida o que as sessões 1 e 2 produziram.

## 4. Branches

Padrão neutro, sem acoplar o nome da branch à ferramenta executora:

```
d{dia}-s{sessão}-{descrição-curta}
```

Exemplos usados neste projeto:

- `d01-s01-fundacao`
- `d01-s02-dominio`
- `d01-s03-integracao`

Para os dias seguintes, substitua dia, sessão e descrição, por exemplo:

- `d02-s01-banco`
- `d02-s02-revisao-banco`
- `d02-s03-integracao`

## 5. Worktrees

Documentado aqui como referência para os dias seguintes. **Os worktrees
do Dia 2 não são criados nesta sessão** (ver `AGENTS.md` e restrições da
Sessão 3).

Estrutura sugerida:

- Repositório principal: `C:\Users\CaioLyra\av-qcm`
- Worktree da Sessão 1 do dia: `C:\Users\CaioLyra\worktrees\av-qcm-d{dia}-s01`
- Worktree da Sessão 2 do dia: `C:\Users\CaioLyra\worktrees\av-qcm-d{dia}-s02`

Ambas as branches de um dia partem do **commit final integrado do dia
anterior** (o commit da Sessão 3 anterior).

### Exemplo (PowerShell / Git para Windows)

```powershell
# A partir do repositório principal, já no commit final do Dia 1 (Sessão 3)
git worktree add ..\worktrees\av-qcm-d02-s01 -b d02-s01-banco
git worktree add ..\worktrees\av-qcm-d02-s02 -b d02-s02-revisao-banco

# Trabalhar em cada worktree de forma independente
cd ..\worktrees\av-qcm-d02-s01
npm install
# ... trabalho da Sessão 1 ...

# Ao final do dia, a partir do repositório principal:
cd C:\Users\CaioLyra\av-qcm
git checkout -b d02-s03-integracao d02-s01-banco
git merge d02-s02-revisao-banco   # resolver conflitos aqui, se houver

# Limpeza dos worktrees do dia, após a integração estar commitada
git worktree remove ..\worktrees\av-qcm-d02-s01
git worktree remove ..\worktrees\av-qcm-d02-s02
```

`git worktree` também funciona no Git Bash em Windows com a mesma
sintaxe (apenas trocando `\` por `/` nos caminhos).

## 6. Handoff

Ao final de cada sessão, o agente deve entregar um resumo objetivo com:

- Branch.
- Commit-base (de onde a sessão partiu).
- Commit final (se criado).
- Arquivos alterados.
- Decisões tomadas.
- Testes executados.
- Testes falhos (se houver, e como foram tratados).
- Pendências.
- Riscos.
- Comandos necessários para quem for continuar.
- Confirmação de ausência de push ou deploy, quando aplicável.

Este formato de handoff é o que torna a Sessão 3 de cada dia capaz de
integrar o trabalho das Sessões 1 e 2 sem precisar reconstruir contexto
a partir do zero.
