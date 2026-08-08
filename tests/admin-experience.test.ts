import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static checks for the Day 3, Session 2 permission matrix and initial
 * admin experience — same strategy as tests/auth.test.ts: read
 * source/docs as text, no Supabase remote, no real login exercised.
 */

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("documentação da matriz de permissões", () => {
  it("docs/PERMISSIONS.md existe e tem conteúdo mínimo", () => {
    const content = read("docs/PERMISSIONS.md");
    expect(content.length).toBeGreaterThan(1500);
  });

  it("docs/PERMISSIONS.md cobre os cinco papéis do sistema", () => {
    const content = read("docs/PERMISSIONS.md");
    for (const role of [
      "Proprietário",
      "Administrador",
      "Vendedor",
      "Gestor",
      "Operacional",
    ]) {
      expect(content).toContain(role);
    }
  });

  it("docs/ADMIN_EXPERIENCE.md existe e documenta a experiência de Rosa e dos demais papéis", () => {
    const content = read("docs/ADMIN_EXPERIENCE.md");
    expect(content.length).toBeGreaterThan(1500);
    for (const role of [
      "Rosa",
      "Vendedor",
      "Gestor",
      "Operacional",
      "Administrador",
    ]) {
      expect(content).toContain(role);
    }
  });

  it("a regra da AV como ChatGPT interno está documentada", () => {
    const permissions = read("docs/PERMISSIONS.md");
    const adminExperience = read("docs/ADMIN_EXPERIENCE.md");
    const product = read("PRODUCT.md");

    const mentionsConversationalCore =
      /chatgpt interno|interface conversacional/i;

    const anyDocMentions = [permissions, adminExperience, product].some((doc) =>
      mentionsConversationalCore.test(doc),
    );

    expect(anyDocMentions).toBe(true);
  });
});

describe("rotas administrativas mínimas", () => {
  it("/app/admin e /app/rosa existem", () => {
    expect(existsSync(path.join(ROOT, "src/app/app/admin/page.tsx"))).toBe(
      true,
    );
    expect(existsSync(path.join(ROOT, "src/app/app/rosa/page.tsx"))).toBe(true);
  });

  it("/app/admin chama getCurrentUser e canAccessAdminArea, e mostra acesso negado", () => {
    const source = read("src/app/app/admin/page.tsx");
    expect(source).toContain("getCurrentUser()");
    expect(source).toContain("canAccessAdminArea(");
    expect(source).toMatch(/Acesso negado/);
  });

  it("/app/rosa chama getCurrentUser e canUseRosa, e mostra acesso negado", () => {
    const source = read("src/app/app/rosa/page.tsx");
    expect(source).toContain("getCurrentUser()");
    expect(source).toContain("canUseRosa(");
    expect(source).toMatch(/Acesso negado/);
  });

  it("ambas as rotas evitam cache indevido de dados de sessão", () => {
    const admin = read("src/app/app/admin/page.tsx");
    const rosa = read("src/app/app/rosa/page.tsx");
    expect(admin).toContain('export const dynamic = "force-dynamic"');
    expect(rosa).toContain('export const dynamic = "force-dynamic"');
  });
});

describe("segurança da camada de permissões", () => {
  const PERMISSION_FILES = [
    "src/types/permissions.ts",
    "src/lib/permissions/catalog.ts",
    "src/lib/permissions/matrix.ts",
    "src/server/auth/permissions.ts",
    "src/server/auth/authorize.ts",
  ];

  it("nenhum arquivo da camada de permissões usa .user_metadata", () => {
    for (const file of PERMISSION_FILES) {
      expect(read(file)).not.toContain(".user_metadata");
    }
  });

  it("nenhum arquivo da camada de permissões menciona service_role", () => {
    for (const file of PERMISSION_FILES) {
      expect(read(file).toLowerCase()).not.toContain("service_role");
    }
  });

  it("as rotas /app/admin e /app/rosa não mencionam service_role", () => {
    expect(read("src/app/app/admin/page.tsx").toLowerCase()).not.toContain(
      "service_role",
    );
    expect(read("src/app/app/rosa/page.tsx").toLowerCase()).not.toContain(
      "service_role",
    );
  });
});
