import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("skip link e landmark principal", () => {
  it("AppShell tem o link 'Pular para o conteúdo' apontando para o main", () => {
    const source = read("src/components/app/AppShell.tsx");
    expect(source).toContain("Pular para o conteúdo");
    expect(source).toContain('href="#main-content"');
    expect(source).toContain('id="main-content"');
  });

  it("o main é um alvo estável de foco para o skip link", () => {
    const source = read("src/components/app/AppShell.tsx");
    expect(source).toContain("tabIndex={-1}");
  });
});

describe("navegação mobile acessível", () => {
  it("usa um botão real com aria-expanded e aria-controls", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain("<button");
    expect(source).toContain("aria-expanded={open}");
    expect(source).toContain("aria-controls={panelId}");
  });

  it("fecha com Escape e devolve o foco ao botão que abriu", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain('"Escape"');
    expect(source).toContain("triggerRef.current?.focus()");
  });

  it("trava o foco dentro do painel enquanto está aberto", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain('"Tab"');
    expect(source).toContain("FOCUSABLE_SELECTOR");
  });

  it("bloqueia a rolagem de fundo enquanto o painel está aberto", () => {
    const source = read("src/components/app/MobileNav.tsx");
    expect(source).toContain('document.body.style.overflow = "hidden"');
  });

  it("usa a mesma configuração central de navegação, sem lista duplicada", () => {
    const sidebar = read("src/components/app/Sidebar.tsx");
    const mobileNav = read("src/components/app/MobileNav.tsx");

    expect(sidebar).toContain("navigationByGroup");
    expect(sidebar).toContain("MobileNav groups={groups}");
    expect(mobileNav).not.toContain("APP_NAVIGATION");
    expect(mobileNav).not.toContain("navigationByGroup");
    expect(mobileNav).not.toContain("hasPermission");
    expect(mobileNav).not.toContain("hasAnyPermission");
  });
});

describe("rota ativa exposta a tecnologia assistiva", () => {
  it("NavLink marca aria-current apenas na rota ativa", () => {
    const source = read("src/components/app/NavLink.tsx");
    expect(source).toContain("usePathname");
    expect(source).toContain('aria-current={isActive ? "page" : undefined}');
  });
});

describe("ações futuras desabilitadas têm explicação visível", () => {
  it("o painel da AV associa os botões futuros a um texto visível, não só a um title", () => {
    const source = read("src/components/app/AssistantPanel.tsx");
    expect(source).not.toMatch(/title="Disponível/);
    expect(source).toContain(
      'aria-describedby="assistant-future-actions-note"',
    );
    expect(source).toContain('id="assistant-future-actions-note"');
  });

  it("as áreas operacionais mostram o motivo de cada ação bloqueada como texto, não apenas título", () => {
    const source = read("src/components/app/OperationalRoutePage.tsx");
    expect(source).not.toContain("title={action.disabledReason}");
    expect(source).toContain("aria-describedby={reasonId}");
    expect(source).toContain("{action.disabledReason}");
  });

  it("Hoje e Rosa não dependem só de title para explicar uma ação bloqueada", () => {
    const hoje = read("src/app/app/page.tsx");
    const rosa = read("src/app/app/rosa/page.tsx");

    expect(hoje).not.toMatch(/title="Disponível/);
    expect(rosa).not.toMatch(/title="Disponível/);
    // "Revisar tarefas reais" deixou de ser uma ação desabilitada no Dia 6,
    // Sessão 1 — tarefas reais existem, então o link para /app/producao
    // agora é um link comum, sem motivo de bloqueio a explicar.
    expect(hoje).toContain('href="/app/producao"');
    expect(hoje).not.toContain("revisar-tarefas-note");
    expect(rosa).toContain('aria-describedby="view-as-note"');
  });

  it("o seletor de projeto continua com explicação visível, não só desabilitado", () => {
    const source = read("src/components/app/ProjectSwitcher.tsx");
    expect(source).toContain("disabled");
    expect(source).toMatch(/A seleção será habilitada quando/);
  });
});

describe("foco visível e movimento reduzido", () => {
  it("globals.css define um indicador de foco consistente para elementos interativos", () => {
    const source = read("src/app/globals.css");
    expect(source).toContain(":focus-visible");
    expect(source).toContain("outline");
  });

  it("globals.css respeita prefers-reduced-motion", () => {
    const source = read("src/app/globals.css");
    expect(source).toContain("prefers-reduced-motion: reduce");
  });
});
