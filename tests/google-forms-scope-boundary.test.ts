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
const formsAdapterText = readFileSync(
  path.join(ROOT, "src/server/google/formsAdapter.ts"),
  "utf-8",
);
const formsProvisioningText = readFileSync(
  path.join(ROOT, "src/server/google/formsProvisioning.ts"),
  "utf-8",
);

/**
 * Regression coverage proving Dia 7 Sessão 3 stays exactly where the
 * session brief drew the line: exactly one unpublished onboarding Form
 * per project, schema + provisioning + drift detection — never response
 * collection, publication, sharing, linked Sheets, watches, Pub/Sub,
 * webhooks, or any resource type beyond the one Form this session
 * creates. Every check is a real absence/presence check across the
 * actual `src/` tree, not a formatting assertion.
 */

describe("fronteira de escopo — o que esta sessão implementa (fundação de Forms) e o que continua fora", () => {
  it("nunca coleta, lista, lê ou ingere resposta de formulário", () => {
    expect(sourceText).not.toMatch(/\.responses\.list/);
    expect(sourceText).not.toMatch(/forms\/v1\/forms\/[^"'`\s]*\/responses/);
    expect(sourceText).not.toMatch(/response_data|respondent_email/i);
  });

  it("nunca publica, despublica ou altera configuração de resposta do formulário", () => {
    expect(sourceText).not.toMatch(/setPublishSettings/);
    expect(sourceText).not.toMatch(/isAcceptingResponses\s*:\s*true/);
    expect(formsAdapterText).not.toMatch(/:setPublishSettings/);
  });

  it("forms.create sempre usa unpublished=true", () => {
    expect(formsAdapterText).toContain("unpublished=true");
  });

  it("nunca implementa quiz (nenhum campo de settings.quizSettings/isQuiz)", () => {
    expect(sourceText).not.toMatch(/quizSettings|isQuiz|grantedPoints/i);
  });

  it("nunca coleta e-mail do respondente", () => {
    expect(sourceText).not.toMatch(/collectEmail|emailCollectionType/i);
  });

  it("nunca implementa pergunta de upload de arquivo", () => {
    expect(sourceText).not.toMatch(/fileUploadQuestion/i);
  });

  it("nunca altera permissão de responder (responder restrictions) do formulário", () => {
    expect(sourceText).not.toMatch(
      /responderUri.*update|restrictToRespondents/i,
    );
  });

  it("nunca implementa recibo de resposta (response receipts)", () => {
    expect(sourceText).not.toMatch(/responseReceipt/i);
  });

  it("nunca permite edição de resposta pelo respondente", () => {
    expect(sourceText).not.toMatch(/allowResponseEdits/i);
  });

  it("nunca cria ou vincula uma Planilha Google ao formulário", () => {
    expect(sourceText).not.toMatch(
      /linkedSheetId|destinationSpreadsheetId|sheets\.googleapis\.com/i,
    );
  });

  it("nunca compartilha o arquivo do formulário nem chama a Permissions API do Drive", () => {
    expect(sourceText).not.toMatch(/drive\/v3\/files\/[^"'`]*\/permissions/);
    expect(sourceText).not.toMatch(/\bpermissions\.create\b/);
  });

  it("nunca usa Shared Drive para o arquivo do formulário", () => {
    expect(formsAdapterText).not.toMatch(/driveId|corpora=drive/);
  });

  it("nunca implementa watch do Forms nem infraestrutura Pub/Sub", () => {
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

  it("nunca cria Google Docs, Sheets ou Slides", () => {
    expect(sourceText).not.toMatch(
      /docs\.googleapis\.com|sheets\.googleapis\.com|slides\.googleapis\.com/,
    );
    expect(sourceText).not.toMatch(
      /application\/vnd\.google-apps\.(document|spreadsheet|presentation)/,
    );
  });

  it("nunca faz upload de arquivo/mídia para o Drive", () => {
    expect(sourceText).not.toMatch(/upload\/drive\/v3/);
  });

  it("nunca referencia Google Meet, Calendar ou Apps Script", () => {
    expect(sourceText).not.toMatch(
      /calendar\.googleapis\.com|meet\.googleapis\.com|script\.googleapis\.com/i,
    );
  });

  it("nunca instala service account nem usa domain-wide delegation", () => {
    expect(sourceText).not.toMatch(/service[_-]?account/i);
    expect(sourceText).not.toMatch(/domain-wide delegation/i);
  });

  it("nenhum worker, cron ou sincronização em segundo plano para Forms existe", () => {
    const cronOrWorkerFiles = collectFiles(path.join(ROOT, "src"), [
      ".ts",
    ]).filter((file) => /worker|cron/i.test(file));
    expect(cronOrWorkerFiles).toEqual([]);
  });

  it("nenhuma chamada de IA/LLM processa resposta de formulário nesta sessão", () => {
    const formsAreaText = [
      formsAdapterText,
      formsProvisioningText,
      readFileSync(path.join(ROOT, "src/server/google/formsDrift.ts"), "utf-8"),
      readFileSync(
        path.join(ROOT, "src/server/google/formsActions.ts"),
        "utf-8",
      ),
    ].join("\n");
    expect(formsAreaText).not.toMatch(/anthropic|openai/i);
  });

  it("provisiona no máximo um recurso real por chamada de provisionOnboardingForm — nunca cria mais de um Form", () => {
    const createCalls = formsProvisioningText.match(/createForm\(/g) ?? [];
    expect(createCalls.length).toBe(1);
  });

  it("nunca cria mais de uma pasta ou reusa a lógica de provisionamento de pastas — só posiciona o Form já existente na pasta já ativa", () => {
    expect(formsProvisioningText).not.toMatch(/createDriveFolder\(/);
    expect(formsProvisioningText).not.toMatch(/reserve_google_drive_folder/);
  });

  it("o portal de cliente não existe — nenhuma rota pública/sem autenticação serve o formulário ou seus dados", () => {
    const publicFormRoutes = collectFiles(path.join(ROOT, "src/app"), [
      ".tsx",
      ".ts",
    ]).filter((file) => /portal|cliente.*formulario|public.*form/i.test(file));
    expect(publicFormRoutes).toEqual([]);
  });
});
