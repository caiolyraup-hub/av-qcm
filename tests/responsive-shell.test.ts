import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("shell responsivo", () => {
  it("a barra lateral completa só aparece a partir do breakpoint lg", () => {
    const source = read("src/components/app/Sidebar.tsx");
    expect(source).toMatch(/<aside className="hidden border-r[^"]*lg:block/);
  });

  it("a barra lateral fixa do desktop rola internamente, para o botão Sair nunca ficar inalcançável — regressão do Dia 5, Sessão 1", () => {
    // Achado real desta sessão: com quatro grupos de navegação (~10 itens),
    // a barra lateral `lg:fixed` sem `overflow-y-auto` podia empurrar o
    // botão "Sair" para fora da altura visível da janela, sem nenhuma forma
    // de rolar até ele — só apareceu testando com uma conta real, em uma
    // janela real (ver docs/SUPABASE_REMOTE.md).
    const source = read("src/components/app/Sidebar.tsx");

    expect(source).toContain("overflow-y-auto");
    expect(source).toContain("lg:h-screen");
    expect(source).toMatch(/action="\/logout"[\s\S]*Sair/);
  });

  it("a navegação mobile só aparece abaixo do breakpoint lg", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain("lg:hidden");
  });

  it("o alvo de toque do menu mobile respeita o tamanho mínimo recomendado", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain("min-h-11 min-w-11");
  });

  it("o drawer mobile tem largura limitada e não ocupa a tela inteira", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain("w-72 max-w-[85vw]");
  });

  it("o conteúdo principal usa largura fluida com limite máximo, sem largura fixa em pixels", () => {
    const source = read("src/components/app/AppShell.tsx");
    expect(source).toContain("w-full max-w-7xl");
    expect(source).not.toMatch(/w-\[\d+px\]/);
  });

  it("as grades de áreas operacionais reorganizam por breakpoint (uma coluna no mobile)", () => {
    const source = read("src/components/app/OperationalRoutePage.tsx");
    expect(source).toContain('className="grid gap-4 lg:grid-cols-2"');
  });

  it("o painel da AV reorganiza colunas a partir do breakpoint md", () => {
    const source = read("src/components/app/AssistantPanel.tsx");
    expect(source).toContain('className="grid gap-3 md:grid-cols-2"');
  });

  it("o topo do usuário empilha em telas estreitas e vira linha a partir do md", () => {
    const source = read("src/components/app/Topbar.tsx");
    expect(source).toContain("flex-col gap-3 md:flex-row");
  });
});
