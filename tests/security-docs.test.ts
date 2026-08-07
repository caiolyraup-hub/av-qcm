import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Testes estáticos de segurança/documentação do Dia 2, Sessão 2 — sem
 * conexão com banco, sem rede. Complementam tests/schema.test.ts.
 */

const SECRET_LIKE_PATTERNS = [
  /password\s*[:=]\s*['"][^'"]+['"]/i,
  /passwd\s*[:=]\s*['"][^'"]+['"]/i,
  /secret\s*[:=]\s*['"][^'"]+['"]/i,
  /api[_-]?key\s*[:=]\s*['"][^'"]+['"]/i,
  /access[_-]?token\s*[:=]\s*['"][^'"]+['"]/i,
  /private[_-]?key/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /sk-[a-zA-Z0-9]{16,}/,
];

describe("supabase/seed.sql não contém segredo óbvio", () => {
  const seedPath = path.resolve(process.cwd(), "supabase/seed.sql");
  const seed = readFileSync(seedPath, "utf-8");

  it.each(
    SECRET_LIKE_PATTERNS.map(
      (pattern) => [pattern.toString(), pattern] as const,
    ),
  )("não contém o padrão suspeito %s", (_label, pattern) => {
    expect(seed).not.toMatch(pattern);
  });

  it("não insere valor em nenhuma coluna de senha/token/segredo (nenhuma dessas colunas existe no seed)", () => {
    expect(seed).not.toMatch(
      /\b(password|token|secret|api_key|credential)s?\s+values?\b/i,
    );
  });
});

describe("documentação de segurança e retenção existe", () => {
  const docs = [
    { path: "docs/THREAT_MODEL.md", minLength: 2000 },
    { path: "docs/RETENTION.md", minLength: 1000 },
  ];

  it.each(docs)(
    "$path existe e tem conteúdo mínimo",
    ({ path: relativePath, minLength }) => {
      const fullPath = path.resolve(process.cwd(), relativePath);

      expect(existsSync(fullPath)).toBe(true);
      expect(readFileSync(fullPath, "utf-8").length).toBeGreaterThan(minLength);
    },
  );

  it("docs/THREAT_MODEL.md documenta as ameaças mínimas exigidas nesta sessão", () => {
    const threatModel = readFileSync(
      path.resolve(process.cwd(), "docs/THREAT_MODEL.md"),
      "utf-8",
    );

    const requiredThreats = [
      "Vazamento entre organizações",
      "Gestor vendo projeto que não é dele",
      "Rosa com poder alto demais sem auditoria",
      "Apagamento indevido de histórico",
      "Alteração indevida de códigos imutáveis",
      "Seed com dado sensível",
      "Webhooks futuros do Cremona",
    ];

    for (const threat of requiredThreats) {
      expect(threatModel).toContain(threat);
    }
  });

  it("docs/RETENTION.md cobre as categorias de dado mínimas exigidas nesta sessão", () => {
    const retention = readFileSync(
      path.resolve(process.cwd(), "docs/RETENTION.md"),
      "utf-8",
    );

    const requiredCategories = [
      "Dados de onboarding",
      "Briefing de design",
      "Planilhas brutas do Meta Ads",
      "Métricas normalizadas",
      "Consolidação trimestral e anual",
      "Conversas corporativas",
      "Logs de auditoria",
      "Arquivos externos no Google Drive",
      "Dados sensíveis e credenciais",
    ];

    for (const category of requiredCategories) {
      expect(retention).toContain(category);
    }
  });
});
