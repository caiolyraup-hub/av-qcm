#!/usr/bin/env node
// Verificação opcional, somente leitura, da conexão real com o Google
// Workspace (Dia 7, Sessão 1). Diferente de verify:trello (que só lê duas
// variáveis de ambiente), o refresh token do Google fica cifrado no banco
// atrás de funções security definer que exigem uma sessão autenticada de
// owner — um script standalone não tem essa sessão. Por isso este script
// lê o envelope cifrado via `supabase db query --linked` (mesma
// autenticação de CLI já exigida por `npm run verify:rls`), decifra só em
// memória Node com GOOGLE_TOKEN_ENCRYPTION_KEY, troca o refresh token por
// um access token temporário e chama duas leituras do Google:
//   POST https://oauth2.googleapis.com/token (grant_type=refresh_token)
//   GET  https://oauth2.googleapis.com/tokeninfo (confirma o escopo real)
//   GET  https://www.googleapis.com/drive/v3/about (about.get — identidade)
//
// Documentação oficial consultada em 2026-08-17 — ver docs/GOOGLE_WORKSPACE.md.
//
// NUNCA cria, atualiza ou apaga pasta, arquivo, formulário, resposta,
// watch ou recurso do Pub/Sub. NUNCA imprime o refresh token, o access
// token, o client secret, a chave de criptografia ou o envelope cifrado.
// Não faz parte de `npm test` (depende de rede, do CLI do Supabase
// autenticado, e de uma conexão real opcional) — rode manualmente com
// `npm run verify:google`.
// Esta verificação de linha de comando é independente do botão
// "Verificar conexão" em /app/configuracoes/google: o botão roda com a
// sessão real do owner e grava o resultado (record_google_verification);
// este script nunca grava nada no banco.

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
    "GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET não configuradas em .env.local — verificação do Google Workspace não executada (isso não é uma falha; ver docs/GOOGLE_WORKSPACE.md).",
  );
  process.exit(0);
}

if (!encryptionKeyRaw) {
  console.log(
    "GOOGLE_TOKEN_ENCRYPTION_KEY não configurada em .env.local — não é possível decifrar uma credencial armazenada, mesmo que exista. Verificação não executada.",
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

console.log(
  "Lendo o envelope cifrado da conexão via `supabase db query --linked` (somente leitura)...\n",
);

let queryOutput;
try {
  queryOutput = execFileSync(
    "npx",
    [
      "supabase",
      "db",
      "query",
      "--linked",
      "--output-format",
      "json",
      "-f",
      "scripts/google-connection-envelope-query.sql",
    ],
    { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] },
  );
} catch (error) {
  console.error(
    "[FALHA] Não foi possível consultar o Supabase remoto (CLI não autenticado/vinculado?). Rode `npx supabase login` e tente novamente.",
  );
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

let parsed;
try {
  parsed = JSON.parse(queryOutput);
} catch {
  console.error(
    "[FALHA] Resposta do `supabase db query` não é um JSON válido.",
  );
  process.exit(1);
}

const row = Array.isArray(parsed.rows) ? parsed.rows[0] : null;

if (!row) {
  console.log(
    "Nenhuma conexão ativa com o Google Workspace foi encontrada para nenhuma organização. Nada para verificar.",
  );
  process.exit(0);
}

console.log(
  `[OK] Conexão encontrada — conta: ${row.google_account_email}, status registrado: ${row.status}.`,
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
  refreshToken = decryptRefreshToken(row);
  console.log(
    "[OK] Envelope cifrado decifrado com sucesso (chave e tag de autenticação válidas).",
  );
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
      `[FALHA] O Google recusou a renovação do token (HTTP ${response.status}, ${body?.error ?? "erro desconhecido"}). A conexão provavelmente precisa ser reautorizada.`,
    );
    process.exit(1);
  }
  accessToken = body.access_token;
  console.log(
    "[OK] Access token temporário obtido (mantido só em memória, nunca gravado).",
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

try {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
  );
  const body = await response.json().catch(() => null);
  const scopes =
    typeof body?.scope === "string"
      ? body.scope.split(" ").filter(Boolean)
      : [];
  const onlyDriveFile =
    scopes.length === 1 &&
    scopes[0] === "https://www.googleapis.com/auth/drive.file";
  if (!response.ok) {
    console.error(`[FALHA] GET /tokeninfo devolveu status ${response.status}.`);
    process.exit(1);
  }
  console.log(
    onlyDriveFile
      ? "[OK] Escopo concedido confirmado: só https://www.googleapis.com/auth/drive.file."
      : `[FALHA] Escopo concedido inesperado: ${scopes.join(", ") || "(nenhum)"}`,
  );
  if (!onlyDriveFile) process.exitCode = 1;
} catch (error) {
  console.error(
    "[FALHA] Erro de rede ao consultar /tokeninfo:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
}

try {
  const url = new URL("https://www.googleapis.com/drive/v3/about");
  url.searchParams.set("fields", "user(emailAddress,displayName)");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.user?.emailAddress) {
    console.error(
      `[FALHA] GET /drive/v3/about devolveu status ${response.status}.`,
    );
    process.exit(1);
  }
  const identityMatches = body.user.emailAddress === row.google_account_email;
  console.log(
    identityMatches
      ? `[OK] Identidade confirmada via Drive about.get: ${body.user.emailAddress} (confere com a conexão registrada).`
      : `[FALHA] Identidade do Drive (${body.user.emailAddress}) diverge da conexão registrada (${row.google_account_email}).`,
  );
  if (!identityMatches) process.exitCode = 1;
} catch (error) {
  console.error(
    "[FALHA] Erro de rede ao consultar o Drive about.get:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
}

if (!process.exitCode) {
  console.log(
    "\nConexão somente leitura confirmada. Nenhuma pasta, arquivo, formulário ou outro recurso do Google foi criado, atualizado ou apagado por esta verificação.",
  );
}
