#!/usr/bin/env node
// Verificação explícita contra o projeto Supabase remoto real (Dia 5,
// Sessão 1). Não faz parte de `npm run test` de propósito — os testes
// locais nunca devem depender de um serviço remoto disponível
// (AGENTS.md/TESTING.md). Rode manualmente com `npm run verify:remote`
// depois de configurar `.env.local` (ver docs/SUPABASE_REMOTE.md).
//
// O que este script confirma, contra o serviço real:
//   1. Um cliente com apenas a chave publicável (sem sessão) recebe um erro
//      de permissão de verdade ao tentar ler uma tabela operacional — não
//      uma lista vazia filtrada por RLS (as duas coisas parecem
//      semelhantes na superfície, mas só a primeira prova que a camada de
//      grants do Data API está funcionando).
//   2. Não existe cadastro público habilitado (signup rejeitado).
//   3. Login anônimo está desabilitado.
//
// Nunca usa nem precisa da service role key. Nunca modifica dado nenhum.
// Falha alto e claro (exit code != 0) se a configuração estiver ausente ou
// se qualquer verificação de segurança passar quando não deveria.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  console.error(
    "Configuração remota ausente: defina NEXT_PUBLIC_SUPABASE_URL e " +
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em .env.local antes de rodar " +
      "esta verificação (ver docs/SUPABASE_REMOTE.md). Nenhuma verificação " +
      "foi executada.",
  );
  process.exit(1);
}

let failures = 0;

function report(label, ok, detail) {
  const prefix = ok ? "[OK]" : "[FALHOU]";
  console.log(`${prefix} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

async function checkAnonCannotReadOperationalData() {
  const response = await fetch(`${url}/rest/v1/projects?select=id&limit=1`, {
    headers: { apikey: publishableKey },
  });
  const body = await response.json().catch(() => null);
  // 42501 = Postgres "permission denied" — prova que a camada de grants do
  // Data API bloqueou antes mesmo de RLS ser consultada. Uma lista vazia
  // (200 OK, []) NÃO seria a mesma coisa: significaria RLS filtrando, não
  // ausência de permissão — ver docs/SUPABASE_REMOTE.md.
  const deniedByGrant = response.status === 401 && body?.code === "42501";
  report(
    "Cliente anônimo não lê public.projects",
    deniedByGrant,
    `HTTP ${response.status}, code=${body?.code ?? "?"}`,
  );
}

async function checkAnonCannotReadGoogleConnections() {
  // Dia 7, Sessão 1: mesma prova que checkAnonCannotReadOperationalData —
  // um cliente só com a chave publicável deve receber erro de permissão
  // real (42501), nunca uma lista vazia filtrada por RLS.
  const response = await fetch(
    `${url}/rest/v1/google_connections?select=id&limit=1`,
    {
      headers: { apikey: publishableKey },
    },
  );
  const body = await response.json().catch(() => null);
  const deniedByGrant = response.status === 401 && body?.code === "42501";
  report(
    "Cliente anônimo não lê public.google_connections",
    deniedByGrant,
    `HTTP ${response.status}, code=${body?.code ?? "?"}`,
  );
}

async function checkAnonCannotReadDriveFolderMappings() {
  // Dia 7, Sessão 2: mesma prova que checkAnonCannotReadGoogleConnections,
  // agora para os mapeamentos de pasta do Drive.
  const response = await fetch(
    `${url}/rest/v1/google_drive_folders?select=id&limit=1`,
    {
      headers: { apikey: publishableKey },
    },
  );
  const body = await response.json().catch(() => null);
  const deniedByGrant = response.status === 401 && body?.code === "42501";
  report(
    "Cliente anônimo não lê public.google_drive_folders",
    deniedByGrant,
    `HTTP ${response.status}, code=${body?.code ?? "?"}`,
  );
}

async function checkNoPublicSignup() {
  const response = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `verify-remote-probe-${Date.now()}@qcm.test`,
      password: "ProbeSenhaNaoUsada123!",
    }),
  });
  const body = await response.json().catch(() => null);
  const rejected =
    response.status === 422 && body?.error_code === "signup_disabled";
  report(
    "Cadastro público está desabilitado",
    rejected,
    `HTTP ${response.status}, error_code=${body?.error_code ?? "?"}`,
  );
}

async function checkNoAnonymousSignIn() {
  const response = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const body = await response.json().catch(() => null);
  const rejected =
    response.status === 422 &&
    body?.error_code === "anonymous_provider_disabled";
  report(
    "Login anônimo está desabilitado",
    rejected,
    `HTTP ${response.status}, error_code=${body?.error_code ?? "?"}`,
  );
}

console.log(`Verificando projeto Supabase remoto: ${url}\n`);

await checkAnonCannotReadOperationalData();
await checkAnonCannotReadGoogleConnections();
await checkAnonCannotReadDriveFolderMappings();
await checkNoPublicSignup();
await checkNoAnonymousSignIn();

console.log();
if (failures > 0) {
  console.error(
    `${failures} verificação(ões) falharam — não assuma que o ambiente remoto está seguro.`,
  );
  process.exit(1);
}

console.log("Todas as verificações remotas passaram.");
