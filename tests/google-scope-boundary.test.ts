import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function collectFiles(dir: string, extensions: string[]): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      files.push(fullPath);
    }
  }
  return files;
}

const sourceFiles = collectFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
const sourceText = sourceFiles
  .map((file) => readFileSync(file, "utf-8"))
  .join("\n");

// Scoped to only the files this session actually owns — broader route
// descriptions elsewhere in the shell (e.g. Reuniões mentioning a future
// Google Meet integration, Dia 10) legitimately reference "Google" without
// this session's OAuth foundation being involved.
const googleAreaFiles = [
  ...collectFiles(path.join(ROOT, "src/server/google"), [".ts"]),
  ...collectFiles(path.join(ROOT, "src/app/api/google"), [".ts"]),
  ...collectFiles(path.join(ROOT, "src/app/app/configuracoes/google"), [
    ".tsx",
  ]),
  path.join(ROOT, "src/types/google.ts"),
];
const googleSourceText = googleAreaFiles
  .map((file) => readFileSync(file, "utf-8"))
  .join("\n");

/**
 * Regression coverage proving Dia 7, Sessão 1 stays a connection
 * foundation only — none of the later Drive/Forms operational session
 * work exists yet. Every check below is a real absence check across the
 * actual `src/` tree, not a formatting assertion (AGENTS.md: avoid tests
 * that only assert arbitrary source text when behavior can be tested
 * directly — these check for the literal absence of capability, which is
 * exactly what "out of scope" means here).
 */

describe("fronteira de escopo — o que esta sessão NÃO implementa", () => {
  it("nunca chama o endpoint de criação de arquivo/pasta do Drive (files.create/POST /drive/v3/files)", () => {
    expect(sourceText).not.toMatch(/drive\/v3\/files["'`]/);
    expect(sourceText).not.toMatch(
      /method:\s*["']POST["'][\s\S]{0,120}drive\/v3\/files/,
    );
  });

  it("nunca faz upload de arquivo (nenhuma chamada ao endpoint upload do Drive)", () => {
    expect(sourceText).not.toMatch(/upload\/drive\/v3/);
  });

  it("nunca gerencia permissões/compartilhamento de arquivo do Drive", () => {
    expect(sourceText).not.toMatch(/drive\/v3\/files\/[^"'`]*\/permissions/);
  });

  it("nunca referencia o Google Picker", () => {
    expect(sourceText).not.toMatch(/google\.picker|picker\.google/i);
  });

  it("nunca chama a API do Google Forms (forms.googleapis.com)", () => {
    expect(sourceText).not.toMatch(/forms\.googleapis\.com/);
  });

  it("nunca cria formulário, pergunta ou ingere resposta de formulário", () => {
    expect(sourceText).not.toMatch(/forms\/v1\/forms/);
    expect(sourceText).not.toMatch(/\.responses\.list/);
  });

  it("nunca implementa watch do Forms nem Pub/Sub", () => {
    expect(sourceText).not.toMatch(/watches\.create|watches\.renew/);
    expect(sourceText).not.toMatch(/pubsub|Pub\/Sub|@google-cloud\/pubsub/i);
  });

  it("nunca implementa endpoint de webhook para notificação push do Google", () => {
    const routeFiles = collectFiles(path.join(ROOT, "src/app/api"), [".ts"]);
    const webhookRoute = routeFiles.find((file) =>
      /google.*webhook|webhook.*google/i.test(file),
    );
    expect(webhookRoute).toBeUndefined();
  });

  it("a fundação do Google Workspace desta sessão nunca referencia Meet ou Calendar", () => {
    expect(googleSourceText).not.toMatch(
      /calendar\.googleapis\.com|meet\.googleapis\.com/i,
    );
    expect(googleSourceText).not.toMatch(/calendar|meet\b/i);
  });

  it("nunca instala um service account nem usa domain-wide delegation", () => {
    expect(sourceText).not.toMatch(/service[_-]?account/i);
    expect(sourceText).not.toMatch(/domain-wide delegation/i);
  });

  it("nenhum worker, cron ou sincronização em segundo plano para Google existe", () => {
    const cronOrWorkerFiles = collectFiles(path.join(ROOT, "src"), [
      ".ts",
    ]).filter((file) => /worker|cron/i.test(file));
    expect(cronOrWorkerFiles).toEqual([]);
  });

  it("o fluxo de onboarding completo (Dia 11+) não existe nesta sessão", () => {
    expect(sourceText).not.toMatch(/onboarding.*google|google.*onboarding/i);
  });

  it("os únicos domínios do Google referenciados são os endpoints OAuth/about.get e links de documentação", () => {
    const googleHosts = new Set(
      Array.from(
        googleSourceText.matchAll(/https:\/\/([a-z0-9.-]*google[a-z0-9.-]*)/gi),
      ).map((match) => match[1]),
    );
    const allowedHosts = [
      "accounts.google.com",
      "oauth2.googleapis.com",
      "www.googleapis.com",
      // Citações de documentação oficial em comentários (access date registrada em docs/GOOGLE_WORKSPACE.md), nunca chamadas reais.
      "developers.google.com",
    ];
    for (const host of googleHosts) {
      expect(allowedHosts).toContain(host);
    }
  });

  it("a única rota efetivamente chamada em www.googleapis.com é drive/v3/about (about.get) — escopos OAuth não contam como chamada", () => {
    const apiCalls = Array.from(
      googleSourceText.matchAll(/www\.googleapis\.com([^"'`\s]*)/g),
    )
      .map((match) => match[1])
      // "https://www.googleapis.com/auth/drive.file" é o identificador do
      // escopo OAuth exigido, não uma rota de API chamada por fetch().
      .filter((call) => !call.startsWith("/auth/"));
    for (const call of apiCalls) {
      expect(call.startsWith("/drive/v3/about")).toBe(true);
    }
  });
});
