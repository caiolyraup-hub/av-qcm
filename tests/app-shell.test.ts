import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_NAVIGATION } from "@/config/navigation";
import { STATUS_LABELS } from "@/components/app/StatusBadge";
import type { StatusKind } from "@/types/ui";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

function collectFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = path.join(dir, entry);
    return statSync(fullPath).isDirectory()
      ? collectFiles(fullPath)
      : [fullPath];
  });
}

const REQUIRED_AREAS = [
  ["Hoje", "/app"],
  ["AV", "/app/av"],
  ["Clientes", "/app/clientes"],
  ["Produção", "/app/producao"],
  ["Aprovações", "/app/aprovacoes"],
  ["Relatórios", "/app/relatorios"],
  ["Reuniões", "/app/reunioes"],
  ["Carteira", "/app/carteira"],
  ["Configurações", "/app/configuracoes"],
  ["Rosa", "/app/rosa"],
] as const;

describe("shell interno da aplicação", () => {
  it("tem AppShell, Sidebar, Topbar e layout comum em /app", () => {
    for (const file of [
      "src/components/app/AppShell.tsx",
      "src/components/app/Sidebar.tsx",
      "src/components/app/Topbar.tsx",
      "src/app/app/layout.tsx",
    ]) {
      expect(existsSync(path.join(ROOT, file))).toBe(true);
    }

    const layout = read("src/app/app/layout.tsx");
    expect(layout).toContain("AppShell");
    expect(layout).toContain("getCurrentUser()");
    expect(layout).toContain('redirect("/login?next=/app")');
    expect(layout).toContain('export const dynamic = "force-dynamic"');
  });

  it("a navegação contém todas as áreas obrigatórias", () => {
    for (const [label, href] of REQUIRED_AREAS) {
      expect(APP_NAVIGATION).toContainEqual(
        expect.objectContaining({ label, href }),
      );
    }
  });

  it("as rotas principais existem", () => {
    for (const [, href] of REQUIRED_AREAS) {
      const routePath =
        href === "/app" ? "src/app/app/page.tsx" : `src/app${href}/page.tsx`;
      expect(existsSync(path.join(ROOT, routePath))).toBe(true);
    }
  });

  it("as páginas internas usam o shell ou a estrutura comum de placeholder", () => {
    const layout = read("src/app/app/layout.tsx");
    expect(layout).toContain("<AppShell");

    for (const route of [
      "clientes",
      "producao",
      "aprovacoes",
      "relatorios",
      "reunioes",
      "carteira",
      "configuracoes",
    ]) {
      expect(read(`src/app/app/${route}/page.tsx`)).toContain(
        "PlaceholderPage",
      );
    }
  });
});

describe("AV como centro da operação", () => {
  it("a página /app e a página /app/av mostram o painel da AV", () => {
    expect(read("src/app/app/page.tsx")).toContain("AssistantPanel");
    expect(read("src/app/app/av/page.tsx")).toContain("AssistantPanel");
  });

  it("o painel da AV tem seletor de projeto, campo desabilitado e ações futuras", () => {
    const source = read("src/components/app/AssistantPanel.tsx");
    expect(source).toContain("ProjectSwitcher");
    expect(source).toContain("textarea");
    expect(source).toContain("disabled");
    expect(source).toContain("A conversa real será implementada");

    const data = read("src/lib/demo/shell-data.ts");
    for (const action of [
      "Analisar projeto",
      "Gerar mensagem de bom dia",
      "Ver pendências do cliente",
      "Preparar relatório",
      "Sugerir próximos passos",
    ]) {
      expect(data).toContain(action);
    }
  });

  it("não implementa provedor de IA nem integrações externas no shell", () => {
    const appFiles = collectFiles(path.join(ROOT, "src/app/app"));
    const componentFiles = collectFiles(path.join(ROOT, "src/components/app"));

    for (const file of [...appFiles, ...componentFiles]) {
      const source = readFileSync(file, "utf-8");
      expect(source).not.toMatch(/from ["'](openai|@anthropic|ai)["']/);
      expect(source).not.toMatch(/from ["'].*(trello|google|meta|cremona)/i);
      expect(source).not.toContain("signInWithPassword");
    }
  });
});

describe("Rosa no shell", () => {
  it("Rosa aparece como área proprietária e usa autorização", () => {
    const rosa = read("src/app/app/rosa/page.tsx");
    expect(rosa).toContain("canUseRosa");
    expect(rosa).toContain("visão proprietária");
    expect(rosa).toContain("Acesso global");
    expect(rosa).toContain('modo "ver como usuário"');
  });

  it("a navegação inclui Rosa, sem criar portal de cliente", () => {
    expect(APP_NAVIGATION.some((item) => item.label === "Rosa")).toBe(true);
    expect(existsSync(path.join(ROOT, "src/app/portal"))).toBe(false);
    expect(existsSync(path.join(ROOT, "src/app/cliente"))).toBe(false);
    expect(existsSync(path.join(ROOT, "src/app/clientes"))).toBe(false);
    expect(read("PRODUCT.md")).toContain("Clientes da QCM não têm");
  });
});

describe("estados visuais", () => {
  it("componentes de vazio, carregando, erro e acesso negado existem", () => {
    const source = read("src/components/app/StateBlock.tsx");
    for (const symbol of [
      "EmptyState",
      "LoadingState",
      "ErrorState",
      "AccessDeniedState",
    ]) {
      expect(source).toContain(symbol);
    }
  });

  it("todos os labels de status obrigatórios são consistentes", () => {
    const expected: Record<StatusKind, string> = {
      normal: "Normal",
      attention: "Atenção",
      risk: "Risco",
      critical: "Crítico",
      blocked: "Bloqueado",
      empty: "Vazio",
      loading: "Carregando",
      error: "Erro",
      denied: "Acesso negado",
      healthy: "Saudável",
    };

    expect(STATUS_LABELS).toEqual(expected);
  });
});

describe("segurança e documentação do shell", () => {
  it("interface interna não usa service role", () => {
    for (const file of [
      ...collectFiles(path.join(ROOT, "src/app/app")),
      ...collectFiles(path.join(ROOT, "src/components/app")),
    ]) {
      expect(readFileSync(file, "utf-8").toLowerCase()).not.toContain(
        "service_role",
      );
    }
  });

  it("documentação foi atualizada para Dia 4 Sessão 1 e mantém AV como ChatGPT interno", () => {
    const docs = [
      read("README.md"),
      read("PRODUCT.md"),
      read("ARCHITECTURE.md"),
      read("TASKS.md"),
      read("TESTING.md"),
      read("RUNBOOK.md"),
      read("PROMPT_LOG.md"),
      read("docs/TRACEABILITY.md"),
      read("docs/ADMIN_EXPERIENCE.md"),
    ].join("\n");

    expect(docs).toContain("Dia 4, Sessão 1");
    expect(docs).toMatch(/ChatGPT interno|interface conversacional central/);
  });
});
