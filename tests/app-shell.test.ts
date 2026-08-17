import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  APP_NAVIGATION,
  NAVIGATION_GROUPS,
  type AppNavigationItem,
} from "@/config/navigation";
import { ASSISTANT_FUTURE_ACTIONS } from "@/config/information-architecture";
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

function routeByLabel(label: string): AppNavigationItem {
  const route = APP_NAVIGATION.find((item) => item.label === label);
  expect(route).toBeDefined();
  return route as AppNavigationItem;
}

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

  it("a navegação está agrupada em Operação, Execução, Gestão e Administração", () => {
    expect(NAVIGATION_GROUPS.map((group) => group.label)).toEqual([
      "Operação",
      "Execução",
      "Gestão",
      "Administração",
    ]);

    expect(routeByLabel("Hoje").group).toBe("operacao");
    expect(routeByLabel("Produção").group).toBe("execucao");
    expect(routeByLabel("Carteira").group).toBe("gestao");
    expect(routeByLabel("Rosa").group).toBe("administracao");
  });

  it("as rotas principais existem", () => {
    for (const [, href] of REQUIRED_AREAS) {
      const routePath =
        href === "/app" ? "src/app/app/page.tsx" : `src/app${href}/page.tsx`;
      expect(existsSync(path.join(ROOT, routePath))).toBe(true);
    }

    expect(existsSync(path.join(ROOT, "src/app/app/admin/page.tsx"))).toBe(
      true,
    );
    expect(
      existsSync(
        path.join(ROOT, "src/app/app/clientes/[projectCode]/page.tsx"),
      ),
    ).toBe(true);
  });

  it("as páginas internas ainda em preparação usam estrutura comum de arquitetura operacional", () => {
    const layout = read("src/app/app/layout.tsx");
    expect(layout).toContain("<AppShell");

    // clientes e carteira saíram desta lista no Dia 5, Sessão 3; producao
    // saiu no Dia 6, Sessão 1 (tarefas reais) — todas passaram a consultar
    // dados reais (queries.ts) em vez do modelo estrutural genérico — ver
    // o teste seguinte para o que substitui esta checagem para essas rotas.
    for (const route of [
      "aprovacoes",
      "relatorios",
      "reunioes",
      "configuracoes",
    ]) {
      expect(read(`src/app/app/${route}/page.tsx`)).toContain(
        "OperationalRoutePage",
      );
    }
  });

  it("clientes, carteira e produção usam os mesmos primitivos de UI compartilhados (PageHeader/Card), não uma estrutura própria", () => {
    for (const route of ["clientes", "carteira", "producao"]) {
      const source = read(`src/app/app/${route}/page.tsx`);
      expect(source).toContain("PageHeader");
      expect(source).toContain("Card");
      expect(source).not.toContain("OperationalRoutePage");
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
    expect(source).toMatch(/A IA real ainda não está\s+conectada/);

    expect(ASSISTANT_FUTURE_ACTIONS).toEqual(
      expect.arrayContaining([
        "Analisar projeto",
        "Preparar relatório",
        "Gerar mensagem de bom dia",
        "Revisar tarefas",
        "Resumir reunião",
        "Ver riscos da carteira",
      ]),
    );
  });

  it("não implementa provedor de IA nem integrações externas no shell", () => {
    const appFiles = collectFiles(path.join(ROOT, "src/app/app"));
    const componentFiles = collectFiles(path.join(ROOT, "src/components/app"));

    // Exceção deliberada e restrita: a partir do Dia 6, Sessões 2/3, o
    // Trello tem uma área dedicada em /app/configuracoes/trello, incluindo
    // subpáginas operacionais de reconciliação; a partir do Dia 7, Sessão 1,
    // o Google Workspace tem a mesma exceção em /app/configuracoes/google.
    // Toda outra página/componente do shell continua proibida de importar
    // qualquer integração externa.
    const trelloAreaPath = path.join(ROOT, "src/app/app/configuracoes/trello");
    const googleAreaPath = path.join(ROOT, "src/app/app/configuracoes/google");

    for (const file of [...appFiles, ...componentFiles]) {
      const source = readFileSync(file, "utf-8");
      expect(source).not.toMatch(/from ["'](openai|@anthropic|ai)["']/);
      expect(source).not.toMatch(/from ["'].*(meta|cremona)/i);
      if (!file.startsWith(trelloAreaPath)) {
        expect(source).not.toMatch(/from ["'].*trello/i);
      }
      if (!file.startsWith(googleAreaPath)) {
        expect(source).not.toMatch(/from ["'].*\/google/i);
      }
      expect(source).not.toContain("signInWithPassword");
    }
  });
});

describe("Rosa no shell", () => {
  it("Rosa aparece como área proprietária e usa autorização", () => {
    const rosa = read("src/app/app/rosa/page.tsx");
    expect(rosa).toContain("canUseRosa");
    expect(rosa).toContain("visão proprietária");
    expect(rosa).toContain("Visão geral da organização");
    expect(rosa).toContain('Modo "ver como usuário"');
  });

  it("Rosa e Administração são entradas condicionadas por permissão", () => {
    const rosa = routeByLabel("Rosa");
    const admin = routeByLabel("Administração");

    expect(rosa.requiredPermissions).toContain("rosa.overview.view");
    expect(rosa.rosaOnly).toBe(true);
    expect(admin.requiredPermissions).toEqual([
      "users.view",
      "roles.matrix.view",
    ]);
    expect(admin.administrationOnly).toBe(true);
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

  it("documentação mantém AV como ChatGPT interno", () => {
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

    expect(docs).toMatch(/ChatGPT interno|interface conversacional central/);
  });
});
