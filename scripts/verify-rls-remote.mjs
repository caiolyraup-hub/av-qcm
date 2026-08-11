#!/usr/bin/env node
// Roda scripts/rls-persona-check.sql contra o projeto Supabase remoto real,
// dentro de uma transação sempre revertida (npm run verify:rls). Requer o
// Supabase CLI logado e o projeto vinculado (mesma sessão de terminal usada
// para `npx supabase db push --linked`).
//
// IMPORTANTE (Dia 5, Sessão 2): este script cria fixtures de gestor/projeto
// para exercitar isolamento entre carteiras, o que aciona os triggers reais
// de alocação de código — cada execução consome alguns valores reais de
// manager_code_seq/project_code_seq de forma permanente (nextval() não é
// revertido por ROLLBACK, mesmo que a linha nunca seja persistida — ver
// docs/SUPABASE_REMOTE.md). Isso é um efeito colateral conhecido e aceito,
// não um bug: não rode este script repetidamente sem necessidade, e nunca
// em produção com dado real.
//
// Não requer nem usa a service role key. Não deixa fixture nenhuma no banco
// (toda a transação é revertida ao final, `rollback;` é a última linha do
// arquivo combinado).

import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const scriptPath = path.resolve(process.cwd(), "scripts/rls-persona-check.sql");
const persona = readFileSync(scriptPath, "utf-8");

const combined = ["begin;", persona, "rollback;"].join("\n");

const tmpDir = mkdtempSync(path.join(tmpdir(), "av-qcm-rls-check-"));
const tmpFile = path.join(tmpDir, "rls-persona-check.sql");
writeFileSync(tmpFile, combined, "utf-8");

console.log(
  "Rodando verificação de RLS contra o Supabase remoto real, dentro de uma transação revertida...\n",
);

const result = spawnSync(
  "npx",
  ["supabase", "db", "query", "--linked", "-f", tmpFile],
  { stdio: "inherit", shell: true },
);

process.exit(result.status ?? 1);
