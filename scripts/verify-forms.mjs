#!/usr/bin/env node
// Verificação opcional, somente leitura, dos formulários reais do Google
// Forms mapeados no banco (Dia 7, Sessão 3). Mesma estratégia de
// verify-drive.mjs: lê o envelope cifrado e os mapeamentos via
// `supabase db query --linked` (mesma autenticação de CLI já exigida por
// npm run verify:rls/verify:google/verify:drive), decifra só em memória
// Node com GOOGLE_TOKEN_ENCRYPTION_KEY, troca o refresh token por um
// access token temporário e faz um GET por formulário mapeado
// (forms.googleapis.com/v1/forms/{id}) e um GET do arquivo correspondente
// no Drive — nunca POST/PATCH/DELETE, nunca cria, publica, move, renomeia,
// compartilha, envia para lixeira, apaga formulário/pasta, e nunca lista
// ou lê nenhuma resposta de formulário (forms.responses nunca é chamado
// por este script).
//
// Documentação oficial consultada em 2026-08-18 — ver docs/GOOGLE_FORMS.md.
//
// Diferente de `npm run verify:drive` (árvore de pastas), este script
// verifica especificamente o(s) formulário(s) de onboarding mapeado(s).
// Não faz parte de `npm test` (depende de rede, do CLI do Supabase
// autenticado, e de credenciais reais opcionais) — rode manualmente com
// `npm run verify:forms`.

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
    "GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET não configuradas em .env.local — verificação dos formulários não executada (isso não é uma falha; ver docs/GOOGLE_FORMS.md).",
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
  "Lendo a conexão e os formulários mapeados via `supabase db query --linked` (somente leitura)...\n",
);

let connectionOutput;
let formsOutput;
try {
  connectionOutput = runSupabaseQuery(
    "scripts/google-connection-envelope-query.sql",
  );
  formsOutput = runSupabaseQuery("scripts/google-forms-query.sql");
} catch (error) {
  console.error(
    "[FALHA] Não foi possível consultar o Supabase remoto (CLI não autenticado/vinculado?). Rode `npx supabase login` e tente novamente.",
  );
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

let connectionRow;
let formRows;
try {
  connectionRow = JSON.parse(connectionOutput).rows?.[0] ?? null;
  formRows = JSON.parse(formsOutput).rows ?? [];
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

if (formRows.length === 0) {
  console.log(
    "Nenhum formulário de onboarding mapeado ainda para nenhuma organização. Nada para verificar.",
  );
  process.exit(0);
}

console.log(
  `[OK] Conexão encontrada — conta: ${connectionRow.google_account_email}. ${formRows.length} formulário(s) mapeado(s) encontrado(s).`,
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

for (const row of formRows) {
  if (!row.external_form_id || !row.external_drive_file_id) {
    console.error(
      `[FALHA] ${row.approved_title}: sem ID externo de formulário/arquivo registrado.`,
    );
    failures += 1;
    continue;
  }

  try {
    const formUrl = `https://forms.googleapis.com/v1/forms/${row.external_form_id}`;
    const formResponse = await fetch(formUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (formResponse.status === 404) {
      console.log(
        `[AUSENTE] "${row.approved_title}" — formulário não encontrado no Google Forms.`,
      );
      missing += 1;
      continue;
    }

    const formBody = await formResponse.json().catch(() => null);
    if (!formResponse.ok || !formBody) {
      console.error(
        `[FALHA] "${row.approved_title}": GET /v1/forms/${row.external_form_id} devolveu status ${formResponse.status}.`,
      );
      failures += 1;
      continue;
    }

    const driveUrl = new URL(
      `https://www.googleapis.com/drive/v3/files/${row.external_drive_file_id}`,
    );
    driveUrl.searchParams.set(
      "fields",
      "id,name,mimeType,parents,trashed,appProperties",
    );
    const driveResponse = await fetch(driveUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (driveResponse.status === 404) {
      console.log(
        `[AUSENTE] "${row.approved_title}" — arquivo não encontrado no Drive.`,
      );
      missing += 1;
      continue;
    }

    const driveBody = await driveResponse.json().catch(() => null);
    if (!driveResponse.ok || !driveBody) {
      console.error(
        `[FALHA] "${row.approved_title}": GET /files/${row.external_drive_file_id} devolveu status ${driveResponse.status}.`,
      );
      failures += 1;
      continue;
    }

    if (driveBody.trashed === true) {
      console.log(
        `[AUSENTE] "${row.approved_title}" — está na lixeira do Drive.`,
      );
      missing += 1;
      continue;
    }

    const issues = [];
    if (driveBody.mimeType !== "application/vnd.google-apps.form")
      issues.push("tipo diferente de formulário");
    if (driveBody.appProperties?.avQcmFormMarker !== row.application_marker)
      issues.push("marcador não confere");
    if (
      driveBody.name !==
      (row.actual_last_known_drive_file_name ?? row.expected_drive_file_name)
    )
      issues.push("nome do arquivo mudou");
    if (formBody.info?.title !== row.approved_title)
      issues.push("título do formulário mudou");
    if (
      row.destination_folder_external_id &&
      !(driveBody.parents ?? []).includes(row.destination_folder_external_id)
    )
      issues.push("pasta-mãe diferente da esperada");
    if (formBody.publishSettings?.isPublished === true)
      issues.push("formulário está publicado (deveria estar não publicado)");

    if (issues.length === 0) {
      console.log(
        `[OK] "${row.approved_title}" — em sincronia com o Google Forms/Drive real (não publicado).`,
      );
      inSync += 1;
    } else {
      console.log(`[DIFERENÇA] "${row.approved_title}": ${issues.join(", ")}.`);
      drift += 1;
    }
  } catch (error) {
    console.error(
      `[FALHA] "${row.approved_title}": erro de rede ao verificar —`,
      error instanceof Error ? error.message : String(error),
    );
    failures += 1;
  }
}

console.log(
  `\nResumo: ${inSync} em sincronia, ${drift} com diferença, ${missing} ausente(s), ${failures} falha(s) de verificação.`,
);
console.log(
  "Nenhum formulário, resposta, pasta, permissão ou outro recurso do Google foi criado, publicado, movido, renomeado, compartilhado ou apagado por esta verificação. Nenhuma resposta de formulário foi lida.",
);

if (failures > 0) {
  process.exit(1);
}
