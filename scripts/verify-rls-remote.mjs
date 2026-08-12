#!/usr/bin/env node
// Roda scripts/rls-persona-check.sql contra o projeto Supabase remoto real,
// dentro de uma transação sempre revertida (npm run verify:rls). Requer o
// Supabase CLI logado e o projeto vinculado (mesma sessão de terminal usada
// para `npx supabase db push --linked`).
//
// CORRIGIDO (Dia 5, Sessão 3): até a sessão anterior, este script criava
// fixtures de gestor/projeto sem código explícito, o que acionava os
// triggers reais de alocação de código e consumia manager_code_seq/
// project_code_seq de forma permanente a cada execução — mesmo com toda
// fixture revertida (ver docs/SUPABASE_REMOTE.md para o histórico do
// problema). scripts/rls-persona-check.sql agora desabilita só os dois
// triggers de alocação, só durante o insert das fixtures (com código
// explícito fora do intervalo real), e restaura ambos — verificado por
// leitura direta de pg_trigger — antes de qualquer asserção de persona
// rodar. As sequências não avançam mais.
//
// Roda em DUAS invocações separadas do CLI (não uma só) porque
// `supabase db query -f` só imprime o resultado do último `select` de um
// arquivo: a primeira invocação roda fixtures + asserções + `rollback;` e
// imprime o resultado agregado (passou/falhou/sequências antes-depois); a
// segunda, uma conexão nova e independente, roda só depois que a primeira
// já terminou (e portanto já revertida), e confirma que nenhuma fixture
// permanece. Ver o cabeçalho de rls-persona-check.sql para o racional
// completo da escolha de método de fixture.
//
// Não requer nem usa a service role key. Não deixa fixture nenhuma no banco.

import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const personaPath = path.resolve(
  process.cwd(),
  "scripts/rls-persona-check.sql",
);
const postCheckPath = path.resolve(
  process.cwd(),
  "scripts/rls-persona-check-post.sql",
);
const persona = readFileSync(personaPath, "utf-8");

const combined = ["begin;", persona].join("\n");

const tmpDir = mkdtempSync(path.join(tmpdir(), "av-qcm-rls-check-"));
const tmpFile = path.join(tmpDir, "rls-persona-check.sql");
writeFileSync(tmpFile, combined, "utf-8");

console.log(
  "1/2 — fixtures + asserções de persona, dentro de uma transação revertida...\n",
);

const mainResult = spawnSync(
  "npx",
  ["supabase", "db", "query", "--linked", "-f", tmpFile],
  { stdio: "inherit", shell: true },
);

if ((mainResult.status ?? 1) !== 0) {
  process.exit(mainResult.status ?? 1);
}

console.log(
  "\n2/2 — confirmando que nenhuma fixture permanece após o rollback...\n",
);

const postResult = spawnSync(
  "npx",
  ["supabase", "db", "query", "--linked", "-f", postCheckPath],
  { stdio: "inherit", shell: true },
);

process.exit(postResult.status ?? 1);
