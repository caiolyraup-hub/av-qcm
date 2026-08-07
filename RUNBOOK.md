# RUNBOOK.md — Operação local

## Como instalar

Requer Node.js 20.9+ (recomendado: versão registrada em `.nvmrc`) e `npm`.

```bash
npm install
```

## Como executar

```bash
npm run dev
```

Abra `http://localhost:3000`.

## Como validar o projeto

Rode, em sequência, e confirme que todos passam:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

## Como resolver falhas comuns de instalação

- **Erro de versão do Node**: confirme a versão ativa com `node -v` e
  compare com `.nvmrc`. Se usar `nvm`, rode `nvm use`.
- **Lockfile inconsistente**: apague `node_modules` e rode `npm install`
  novamente. Não misture `npm` com `pnpm`/`yarn` neste projeto.
- **Erro de permissão no Windows**: execute o terminal sem privilégios
  elevados desnecessários; problemas de permissão geralmente indicam
  antivírus bloqueando `node_modules`.

## Como verificar a rota de saúde

Com o servidor rodando (`npm run dev` ou `npm run build && npm run start`):

```bash
curl http://localhost:3000/api/health
```

Resposta esperada (exemplo):

```json
{
  "status": "ok",
  "service": "av-qcm",
  "environment": "development",
  "timestamp": "2026-08-05T12:00:00.000Z"
}
```

## Como lidar com variáveis de ambiente ausentes

Nesta sessão, nenhuma variável de ambiente é obrigatória: a aplicação
compila e roda sem `.env.local`. Para simular um ambiente específico, copie
`.env.example` para `.env.local` e ajuste `APP_ENV`. Nunca versione
`.env.local`.

## Como diagnosticar falha na CI

A CI (`.github/workflows/ci.yml`) roda exatamente os mesmos comandos do
fluxo local, na mesma ordem:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

Se a CI falhar (quando o repositório tiver remote e a CI rodar de fato):

1. Reproduza localmente com `npm ci` (não `npm install`) para replicar
   exatamente o lockfile usado pela CI.
2. Rode os comandos acima em sequência, na ordem exata do workflow, e
   identifique o primeiro que falha.
3. Confira a versão do Node (`node -v`) contra a versão do workflow
   (Node.js 24) e contra `.nvmrc`.
4. Se passar localmente mas falhar na CI, verifique diferenças de
   ambiente (variáveis, cache de `npm` desatualizado no runner) antes de
   suspeitar de flakiness.

## Como retornar à baseline sem apagar trabalho

Se uma sessão precisar descartar alterações locais não commitadas para
retomar de um estado limpo, **nunca use comandos destrutivos
diretamente**. Em vez disso:

1. Rode `git status` para ver o que seria afetado.
2. Se houver algo que talvez valha preservar, salve primeiro:
   `git stash push -u -m "descrição"` (o `-u` inclui arquivos não
   rastreados).
3. Só então volte à branch/commit desejado (`git checkout <branch>` ou
   `git checkout <commit>`).
4. Para recuperar o que foi guardado depois: `git stash list` e
   `git stash pop`.

Nunca use `git reset --hard`, `git clean -f` ou `git checkout -- .`
sem antes confirmar que nada relevante será perdido (ver `AGENTS.md`
seção 9).

## Cuidados ao editar migrations e o seed

- `supabase/migrations/*.sql` e `supabase/seed.sql` nunca devem conter
  senha, token, chave de API ou dado pessoal real de cliente/decisor —
  mesmo em ambiente local. `tests/security-docs.test.ts` varre o seed em
  busca de padrões óbvios de segredo, mas essa varredura é uma rede de
  segurança, não uma revisão manual substituível.
- Nunca rode `supabase/seed.sql` contra um banco que não seja local/de
  desenvolvimento — ele recria a organização QCM e o gestor `001` com
  IDs fixos, o que é intencional apenas para reprodutibilidade local.
- Ao adicionar uma nova migration, prefira um arquivo aditivo (`CREATE
TABLE`/`ALTER TABLE`/`CREATE INDEX` novos) em vez de editar uma
  migration antiga já referenciada em outra sessão — a única exceção
  aceita até agora foi a própria revisão do Dia 2, Sessão 2, que corrigiu
  a migration do Dia 2, Sessão 1 porque nada havia sido aplicado em
  nenhum ambiente real ainda (ver `DECISIONS.md`).
- Antes de considerar uma alteração de schema pronta, confira
  `docs/THREAT_MODEL.md` e `docs/RETENTION.md` — se a tabela nova lida
  com dado de cliente, isolamento por organização ou histórico que não
  pode ser apagado, ela provavelmente precisa de uma entrada em um dos
  dois documentos.

## O que ainda não existe

- Autenticação, banco de dados e qualquer integração externa (Supabase,
  OpenAI, Anthropic, Google, Trello, Cremona, Meta Ads).
- Deploy configurado (Vercel). A CI local existe (`.github/workflows/
ci.yml`) mas ainda não foi executada no GitHub — não há remote
  configurado.
- Qualquer funcionalidade além da página inicial e da rota `/api/health`.
