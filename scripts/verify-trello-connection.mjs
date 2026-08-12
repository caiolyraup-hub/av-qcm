#!/usr/bin/env node
// Verificação opcional, somente leitura, de conexão com o Trello (Dia 6,
// Sessão 1). Só roda de verdade se TRELLO_API_KEY/TRELLO_TOKEN estiverem
// definidas em .env.local — caso contrário, informa isso e sai com
// sucesso (ausência de configuração não é uma falha desta verificação).
//
// Chama exatamente dois endpoints de leitura, documentação oficial
// consultada em 2026-08-12 (docs/TRELLO_INTEGRATION.md seção 2):
//   GET /1/members/me
//   GET /1/members/me/boards
//
// NUNCA cria, atualiza, arquiva ou apaga quadro, lista ou card — isso é
// Dia 6, Sessão 2. Não faz parte de `npm test` (depende de rede e de uma
// credencial real opcional) — rode manualmente via
// `node scripts/verify-trello-connection.mjs`.
//
// Segurança: nunca imprime o valor de TRELLO_API_KEY/TRELLO_TOKEN. Nomes
// de conta/quadro reais são redigidos no log (só contagens e booleanos) —
// ver docs/TRELLO_INTEGRATION.md seção 5.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) {
    return {};
  }

  const parsed = {};
  const content = readFileSync(envPath, "utf-8");

  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }

  return parsed;
}

const env = { ...loadEnvLocal(), ...process.env };
const apiKey = env.TRELLO_API_KEY;
const token = env.TRELLO_TOKEN;

if (!apiKey || !token) {
  console.log(
    "TRELLO_API_KEY/TRELLO_TOKEN não configuradas em .env.local — verificação de conexão com o Trello não executada (isso não é uma falha; ver RUNBOOK.md para como configurar).",
  );
  process.exit(0);
}

const baseUrl = "https://api.trello.com/1";

async function getJson(pathname, params = {}) {
  const url = new URL(`${baseUrl}${pathname}`);
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, value);
  }
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `OAuth oauth_consumer_key="${apiKey}", oauth_token="${token}"`,
      Accept: "application/json",
    },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

console.log(
  "Verificando conexão somente leitura com o Trello (GET /1/members/me, GET /1/members/me/boards)...\n",
);

try {
  const me = await getJson("/members/me");

  if (me.status !== 200 || !me.body) {
    console.error(
      `[FALHA] GET /1/members/me devolveu status ${me.status}. Credencial pode estar inválida ou revogada — não redigido aqui além do status HTTP.`,
    );
    process.exit(1);
  }

  console.log(
    `[OK] Membro autenticado confirmado (id presente: ${Boolean(me.body.id)}, username presente: ${Boolean(me.body.username)}).`,
  );

  const boards = await getJson("/members/me/boards", { fields: "id" });

  if (boards.status !== 200 || !Array.isArray(boards.body)) {
    console.error(
      `[FALHA] GET /1/members/me/boards devolveu status ${boards.status}.`,
    );
    process.exit(1);
  }

  console.log(
    `[OK] ${boards.body.length} quadro(s) visível(is) para esta conta (somente contagem — nenhum nome/id impresso).`,
  );
  console.log(
    "\nConexão somente leitura confirmada. Nenhum quadro, lista ou card foi criado, atualizado ou apagado por esta verificação.",
  );
} catch (error) {
  console.error(
    "[FALHA] Erro de rede ao consultar a API do Trello:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
}
