import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GOOGLE_DRIVE_FILE_SCOPE,
  GOOGLE_REQUIRED_SCOPES,
} from "@/server/google/config";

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

const sourceText = collectFiles(path.join(ROOT, "src"), [".ts", ".tsx"])
  .map((file) => readFileSync(file, "utf-8"))
  .join("\n");

/**
 * Session requirement: preserve the exact existing OAuth scope
 * (`drive.file`) for Forms too — official Google Forms API docs confirm
 * `forms.create`/`forms.batchUpdate`/`forms.get` all accept `drive.file`
 * as one of their valid scopes (docs/GOOGLE_FORMS.md, access date
 * recorded there). This session never adds `forms.body`,
 * `forms.body.readonly`, `forms.responses.readonly`, incremental
 * authorization, or any broader Drive scope — proven here by real
 * absence across the whole `src/` tree, not just the Forms files.
 */

describe("escopo OAuth do Forms — permanece exatamente drive.file", () => {
  it("o único escopo obrigatório continua sendo drive.file — Sessão 3 não adiciona nenhum escopo novo", () => {
    expect(GOOGLE_REQUIRED_SCOPES).toEqual([GOOGLE_DRIVE_FILE_SCOPE]);
    expect(GOOGLE_REQUIRED_SCOPES).toHaveLength(1);
  });

  it("nunca referencia forms.body ou forms.body.readonly em nenhum lugar do código", () => {
    expect(sourceText).not.toMatch(/forms\.body(\.readonly)?/);
  });

  it("nunca referencia forms.responses.readonly", () => {
    expect(sourceText).not.toMatch(/forms\.responses\.readonly/);
  });

  it("o código-fonte (fora dos testes) nunca declara o escopo amplo do Drive (bare 'drive' ou 'drive.readonly')", () => {
    // Verificação direta em src/ apenas — os próprios testes usam o escopo
    // amplo como valor de entrada só para provar que checkGrantedScopes o
    // rejeita (tests/google-scopes.test.ts), o que é esperado e seguro.
    expect(sourceText).not.toMatch(
      /https:\/\/www\.googleapis\.com\/auth\/drive["'`]/,
    );
    expect(sourceText).not.toMatch(
      /https:\/\/www\.googleapis\.com\/auth\/drive\.readonly/,
    );
  });

  it("nunca implementa autorização incremental (nenhuma segunda chamada de authorize com escopo adicional)", () => {
    expect(sourceText).not.toMatch(/include_granted_scopes/);
    expect(sourceText).not.toMatch(/incremental.*author/i);
  });

  it("a validação de escopo concedido (checkGrantedScopes) nunca é enfraquecida ou contornada pelo código de Forms", () => {
    const formsFiles = [
      "src/server/google/formsAdapter.ts",
      "src/server/google/formsProvisioning.ts",
      "src/server/google/formsActions.ts",
    ];
    for (const relativePath of formsFiles) {
      const content = readFileSync(path.join(ROOT, relativePath), "utf-8");
      expect(content).not.toMatch(/checkGrantedScopes/);
    }
  });
});
