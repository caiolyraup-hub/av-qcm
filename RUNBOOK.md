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

## O que ainda não existe

- Autenticação, banco de dados e qualquer integração externa (Supabase,
  OpenAI, Anthropic, Google, Trello, Cremona, Meta Ads).
- Deploy configurado (Vercel) e pipeline de CI.
- Qualquer funcionalidade além da página inicial e da rota `/api/health`.
