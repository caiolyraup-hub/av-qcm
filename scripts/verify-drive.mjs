#!/usr/bin/env node
// Verificação opcional, somente leitura, das pastas reais do Google Drive
// mapeadas no banco (Dia 7, Sessão 2). Mesma estratégia de
// verify-google-connection.mjs: lê o envelope cifrado e os mapeamentos
// via `supabase db query --linked` (mesma autenticação de CLI já exigida
// por `npm run verify:rls`/`npm run verify:google`), decifra só em
// memória Node com GOOGLE_TOKEN_ENCRYPTION_KEY, troca o refresh token por
// um access token temporário e faz um `GET /files/{id}` por pasta
// mapeada — nunca POST/PATCH/DELETE, nunca cria, move, renomeia,
// compartilha, envia para lixeira, apaga ou faz upload de nada.
//
// Documentação oficial consultada em 2026-08-17 — ver docs/GOOGLE_DRIVE.md.
//
// Diferente de `npm run verify:google` (identidade/escopo OAuth), este
// script verifica especificamente a árvore de pastas mapeada. Não faz
// parte de `npm test` (depende de rede, do CLI do Supabase autenticado, e
// de credenciais reais opcionais) — rode manualmente com
// `npm run verify:drive`.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createDecipheriv } from "node:crypto";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return {};

  const parsed = {};
  for (const rawLine of readFileSync(envPath, "utf-8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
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
const clientId = env.GOOGLE_CLIENT_ID;
const clientSecret = env.GOOGLE_CLIENT_SECRET;
const encryptionKeyRaw = env.GOOGLE_TOKEN_ENCRYPTION_KEY;

if (!clientId || !clientSecret) {
  console.log(
    "GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET não configuradas em .env.local — verificação das pastas do Drive não executada (isso não é uma falha; ver docs/GOOGLE_DRIVE.md).",
  );
  process.exit(0);
}

if (!encryptionKeyRaw) {
  console.log(
    "GOOGLE_TOKEN_ENCRYPTION_KEY não configurada em .env.local — verificação não executada.",
  );
  process.exit(0);
}

let encryptionKey;
try {
  encryptionKey = Buffer.from(encryptionKeyRaw, "base64");
} catch {
  encryptionKey = Buffer.alloc(0);
}
if (encryptionKey.length !== 32) {
  console.error(
    "[FALHA] GOOGLE_TOKEN_ENCRYPTION_KEY inválida (esperado: 32 bytes em base64).",
  );
  process.exit(1);
}

function runSupabaseQuery(sqlFile) {
  return execFileSync(
    "npx",
    [
      "supabase",
      "db",
      "query",
      "--linked",
      "--output-format",
      "json",
      "-f",
      sqlFile,
    ],
    {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
}

console.log(
  "Lendo a conexão e os mapeamentos de pastas via `supabase db query --linked` (somente leitura)...\n",
);

let connectionOutput;
let foldersOutput;
try {
  connectionOutput = runSupabaseQuery(
    "scripts/google-connection-envelope-query.sql",
  );
  foldersOutput = runSupabaseQuery("scripts/google-drive-folders-query.sql");
} catch (error) {
  console.error(
    "[FALHA] Não foi possível consultar o Supabase remoto (CLI não autenticado/vinculado?). Rode `npx supabase login` e tente novamente.",
  );
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

let connectionRow;
let folderRows;
try {
  connectionRow = JSON.parse(connectionOutput).rows?.[0] ?? null;
  folderRows = JSON.parse(foldersOutput).rows ?? [];
} catch {
  console.error(
    "[FALHA] Resposta do `supabase db query` não é um JSON válido.",
  );
  process.exit(1);
}

if (!connectionRow) {
  console.log(
    "Nenhuma conexão ativa com o Google Workspace foi encontrada. Nada para verificar.",
  );
  process.exit(0);
}

if (folderRows.length === 0) {
  console.log(
    "Nenhuma pasta do Drive mapeada ainda para nenhuma organização. Nada para verificar.",
  );
  process.exit(0);
}

console.log(
  `[OK] Conexão encontrada — conta: ${connectionRow.google_account_email}. ${folderRows.length} mapeamento(s) de pasta encontrado(s).`,
);

function decryptRefreshToken({
  encrypted_refresh_token,
  iv,
  auth_tag,
  key_version,
}) {
  if (key_version !== 1) {
    throw new Error(
      `versão de chave não suportada por este script: ${key_version}`,
    );
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey,
    Buffer.from(iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(auth_tag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted_refresh_token, "base64")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}

let refreshToken;
try {
  refreshToken = decryptRefreshToken(connectionRow);
  console.log("[OK] Envelope cifrado decifrado com sucesso.");
} catch {
  console.error(
    "[FALHA] Não foi possível decifrar a credencial armazenada — GOOGLE_TOKEN_ENCRYPTION_KEY incorreta ou dado corrompido.",
  );
  process.exit(1);
}

let accessToken;
try {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.access_token) {
    console.error(
      `[FALHA] O Google recusou a renovação do token (HTTP ${response.status}, ${body?.error ?? "erro desconhecido"}).`,
    );
    process.exit(1);
  }
  accessToken = body.access_token;
  console.log(
    "[OK] Access token temporário obtido (mantido só em memória, nunca gravado).\n",
  );
} catch (error) {
  console.error(
    "[FALHA] Erro de rede ao renovar o access token:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
} finally {
  refreshToken = null;
}

let failures = 0;
let inSync = 0;
let drift = 0;
let missing = 0;

for (const row of folderRows) {
  if (!row.external_folder_id) {
    console.error(
      `[FALHA] ${row.folder_kind} (${row.expected_name}): sem ID externo registrado.`,
    );
    failures += 1;
    continue;
  }

  try {
    const url = new URL(
      `https://www.googleapis.com/drive/v3/files/${row.external_folder_id}`,
    );
    url.searchParams.set(
      "fields",
      "id,name,mimeType,parents,trashed,appProperties",
    );
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (response.status === 404) {
      console.log(
        `[AUSENTE] ${row.folder_kind} (\"${row.expected_name}\") — não encontrada no Drive real.`,
      );
      missing += 1;
      continue;
    }

    const body = await response.json().catch(() => null);
    if (!response.ok || !body) {
      console.error(
        `[FALHA] ${row.folder_kind}: GET /files/${row.external_folder_id} devolveu status ${response.status}.`,
      );
      failures += 1;
      continue;
    }

    if (body.trashed === true) {
      console.log(
        `[AUSENTE] ${row.folder_kind} (\"${row.expected_name}\") — está na lixeira do Drive.`,
      );
      missing += 1;
      continue;
    }

    const issues = [];
    if (body.mimeType !== "application/vnd.google-apps.folder")
      issues.push("tipo diferente de pasta");
    if (body.appProperties?.avQcmMarker !== row.application_marker)
      issues.push("marcador não confere");
    if (body.name !== (row.actual_last_known_name ?? row.expected_name))
      issues.push("nome mudou");

    if (issues.length === 0) {
      console.log(
        `[OK] ${row.folder_kind} — "${body.name}" em sincronia com o Drive real.`,
      );
      inSync += 1;
    } else {
      console.log(
        `[DIFERENÇA] ${row.folder_kind} — "${body.name}": ${issues.join(", ")}.`,
      );
      drift += 1;
    }
  } catch (error) {
    console.error(
      `[FALHA] ${row.folder_kind}: erro de rede ao verificar —`,
      error instanceof Error ? error.message : String(error),
    );
    failures += 1;
  }
}

console.log(
  `\nResumo: ${inSync} em sincronia, ${drift} com diferença, ${missing} ausente(s), ${failures} falha(s) de verificação.`,
);
console.log(
  "Nenhuma pasta, arquivo ou outro recurso do Google foi criado, movido, renomeado, compartilhado ou apagado por esta verificação.",
);

if (failures > 0) {
  process.exit(1);
}
