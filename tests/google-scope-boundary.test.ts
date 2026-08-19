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
// this session's OAuth/Drive foundation being involved.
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
const driveAdapterText = readFileSync(
  path.join(ROOT, "src/server/google/driveAdapter.ts"),
  "utf-8",
);

/**
 * Regression coverage proving the Google integration stays exactly where
 * Dia 7 left it after each session: Sessão 1 was connection-only;
 * Sessão 2 added folder creation/verification (never file content) —
 * every check below is a real absence/presence check across the actual
 * `src/` tree, not a formatting assertion (AGENTS.md: avoid tests that
 * only assert arbitrary source text when behavior can be tested
 * directly). Sessão 3 legitimately adds real `forms.googleapis.com`
 * calls (form creation/content) and a Drive `PATCH /files/{id}` call
 * scoped to the one file a Form provisions (rename/move/appProperties) —
 * the two checks that would have blocked those are updated below rather
 * than removed outright, and `tests/google-forms-scope-boundary.test.ts`
 * carries the Sessão 3 boundary (no responses, no publish, no watches,
 * no Pub/Sub, no Sheets, etc.) the same way this file carries Sessão 2's.
 */

describe("fronteira de escopo — o que esta sessão implementa (só pastas) e o que continua fora", () => {
  it("cria pastas só com mimeType de pasta — nunca envia conteúdo/mídia de arquivo", () => {
    expect(driveAdapterText).toContain("application/vnd.google-apps.folder");
    expect(driveAdapterText).not.toMatch(/media_body|multipart|uploadType/i);
  });

  it("só src/server/google/driveAdapter.ts chama POST /files (criação real) — nenhum outro arquivo cria recurso no Drive", () => {
    const otherFiles = sourceFiles.filter(
      (file) => !file.endsWith("driveAdapter.ts"),
    );
    const otherSourceText = otherFiles
      .map((file) => readFileSync(file, "utf-8"))
      .join("\n");
    expect(otherSourceText).not.toMatch(
      /method:\s*["']POST["'][\s\S]{0,160}DRIVE_FILES_ENDPOINT/,
    );
  });

  it("nunca faz upload de arquivo (nenhuma chamada ao endpoint upload do Drive)", () => {
    expect(sourceText).not.toMatch(/upload\/drive\/v3/);
  });

  it("nunca gerencia permissões/compartilhamento de arquivo do Drive (Permissions API)", () => {
    expect(sourceText).not.toMatch(/drive\/v3\/files\/[^"'`]*\/permissions/);
    expect(sourceText).not.toMatch(/\bpermissions\.create\b/);
  });

  it("nunca cria em Shared Drive nem altera IAM/billing/organização", () => {
    expect(sourceText).not.toMatch(/shared\s*drive/i);
    expect(driveAdapterText).not.toMatch(/driveId|corpora=drive/);
  });

  it("nunca implementa exclusão, envio para lixeira, renomeação ou movimentação automática de pasta (nenhum PATCH/DELETE ao Drive)", () => {
    expect(driveAdapterText).not.toMatch(/method:\s*["']PATCH["']/);
    expect(driveAdapterText).not.toMatch(/method:\s*["']DELETE["']/);
  });

  it("nunca faz provisionamento em massa para todos os projetos de uma vez", () => {
    expect(sourceText).not.toMatch(/provisionAllProjects|bulkProvision/i);
  });

  it("nunca referencia o Google Picker", () => {
    expect(sourceText).not.toMatch(/google\.picker|picker\.google/i);
  });

  it("chamadas ao Google Forms existem só em src/server/google/formsAdapter.ts (Sessão 3) — nenhum outro arquivo chama forms.googleapis.com diretamente", () => {
    const otherFiles = sourceFiles.filter(
      (file) => !file.endsWith("formsAdapter.ts"),
    );
    const otherSourceText = otherFiles
      .map((file) => readFileSync(file, "utf-8"))
      .join("\n");
    expect(otherSourceText).not.toMatch(/forms\.googleapis\.com/);
  });

  it("nunca ingere, lista ou lê resposta de formulário (forms.responses)", () => {
    expect(sourceText).not.toMatch(/\.responses\.list/);
    expect(sourceText).not.toMatch(/forms\/v1\/forms\/[^"'`\s]*\/responses/);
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

  it("a integração Google Workspace nunca referencia Meet ou Calendar", () => {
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

  it("o fluxo completo de onboarding (Dia 11+) não existe: o código do Google (não os tipos gerados do banco) nunca escreve em onboarding_records, nunca dispara produção, nunca ingere resposta do Form", () => {
    // Verifica ausência de uso real (query Supabase), não a mera menção do
    // nome da tabela em comentário explicando por que os campos internos
    // do contrato de 26 campos ficam de fora do Form (formsStructure.ts).
    expect(googleSourceText).not.toMatch(/from\(\s*["'`]onboarding_records/);
    expect(googleSourceText).not.toMatch(/\.rpc\([^)]*onboarding_records/);
    expect(googleSourceText).not.toMatch(
      /gatilho.*produ[cç][aã]o|producao.*trigger|production.*trigger/i,
    );
    expect(googleSourceText).not.toMatch(
      /\.responses\.list|forms.*ingest|ingest.*forms/i,
    );
  });

  it("os únicos domínios do Google referenciados são os endpoints OAuth/Drive, o link de pasta no navegador e links de documentação", () => {
    const googleHosts = new Set(
      Array.from(
        googleSourceText.matchAll(/https:\/\/([a-z0-9.-]*google[a-z0-9.-]*)/gi),
      ).map((match) => match[1]),
    );
    const allowedHosts = [
      "accounts.google.com",
      "oauth2.googleapis.com",
      "www.googleapis.com",
      // Sessão 3: forms.create/forms.get/forms.batchUpdate — só em formsAdapter.ts (ver checagem dedicada acima).
      "forms.googleapis.com",
      // Link só de exibição no navegador para o proprietário/administrador abrir a pasta real — nunca uma chamada de API.
      "drive.google.com",
      // Citações de documentação oficial em comentários (access date registrada em docs/GOOGLE_DRIVE.md, docs/GOOGLE_FORMS.md), nunca chamadas reais.
      "developers.google.com",
    ];
    for (const host of googleHosts) {
      expect(allowedHosts).toContain(host);
    }
  });

  it("as únicas rotas efetivamente chamadas em www.googleapis.com são about.get e o conjunto de pastas do Drive (files/generateIds/files/files/{id})", () => {
    const apiCalls = Array.from(
      googleSourceText.matchAll(/www\.googleapis\.com([^"'`\s]*)/g),
    )
      .map((match) => match[1])
      // "https://www.googleapis.com/auth/drive.file" é o identificador do escopo OAuth, não uma rota de API chamada por fetch().
      .filter((call) => !call.startsWith("/auth/"));

    const allowedPrefixes = ["/drive/v3/about", "/drive/v3/files"];
    for (const call of apiCalls) {
      expect(allowedPrefixes.some((prefix) => call.startsWith(prefix))).toBe(
        true,
      );
    }
  });
});
