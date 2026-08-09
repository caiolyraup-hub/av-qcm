import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_NAVIGATION } from "@/config/navigation";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("landmarks e semântica de navegação", () => {
  it("a navegação principal (desktop) tem nome acessível e usa listas reais", () => {
    const source = read("src/components/app/Sidebar.tsx");
    expect(source).toContain('<nav aria-label="Navegação principal"');
    expect(source).toContain("<ul");
    expect(source).toContain("<li key={group.id}>");
  });

  it("a navegação mobile (menu) também tem nome acessível e usa listas reais", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain('aria-label="Navegação principal (menu)"');
    expect(source).toContain("<ul");
  });

  it("o main é a única landmark de conteúdo principal do shell", () => {
    const source = read("src/components/app/AppShell.tsx");
    const mainMatches = source.match(/<main/g) ?? [];
    expect(mainMatches).toHaveLength(1);
  });

  it("o drawer mobile é exposto como diálogo modal com nome acessível", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain('role="dialog"');
    expect(source).toContain('aria-modal="true"');
    expect(source).toContain("aria-labelledby={headingId}");
  });

  it("ícones decorativos são escondidos de tecnologia assistiva", () => {
    const sidebar = read("src/components/app/Sidebar.tsx");
    const mobileNav = read("src/components/app/MobileNav.tsx");
    expect(sidebar).toContain('aria-hidden="true"');
    expect(mobileNav).toContain('aria-hidden="true"');
  });

  it("Rosa e Administração continuam dependentes de permissão na navegação central", () => {
    const rosa = APP_NAVIGATION.find((route) => route.key === "rosa");
    const admin = APP_NAVIGATION.find((route) => route.key === "admin");

    expect(rosa?.requiredPermissions).toContain("rosa.overview.view");
    expect(admin?.requiredPermissions).toContain("users.view");
  });

  it("rotas restritas continuam protegidas server-side, sem virar Client Component", () => {
    const rosaPage = read("src/app/app/rosa/page.tsx");
    const adminPage = read("src/app/app/admin/page.tsx");

    expect(rosaPage).toContain("canUseRosa(");
    expect(adminPage).toContain("canAccessAdminArea(");
    expect(rosaPage).not.toContain('"use client"');
    expect(adminPage).not.toContain('"use client"');
  });

  it("o drawer mobile não reimplementa checagem de permissão no cliente", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).not.toContain("hasPermission");
    expect(source).not.toContain("hasAnyPermission");
  });

  it("apenas os componentes que precisam de interação no navegador são Client Components", () => {
    for (const file of [
      "src/components/app/NavLink.tsx",
      "src/components/app/MobileNav.tsx",
    ]) {
      expect(read(file)).toContain('"use client"');
    }

    for (const file of [
      "src/components/app/AppShell.tsx",
      "src/components/app/Sidebar.tsx",
      "src/components/app/Topbar.tsx",
      "src/components/app/OperationalRoutePage.tsx",
    ]) {
      expect(read(file)).not.toContain('"use client"');
    }
  });
});
