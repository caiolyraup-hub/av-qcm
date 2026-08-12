import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  APP_NAVIGATION,
  NAVIGATION_GROUPS,
  type AppRouteKey,
} from "@/config/navigation";
import {
  CLIENTE_360_SECTIONS,
  ROUTE_INFORMATION,
} from "@/config/information-architecture";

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

const PRIMARY_ROUTE_KEYS: AppRouteKey[] = [
  "hoje",
  "av",
  "clientes",
  "producao",
  "aprovacoes",
  "relatorios",
  "reunioes",
  "carteira",
  "configuracoes",
  "rosa",
  "admin",
];

describe("arquitetura da informação", () => {
  it("mantém todas as rotas internas primárias disponíveis na configuração central", () => {
    expect(APP_NAVIGATION.map((route) => route.key)).toEqual(
      PRIMARY_ROUTE_KEYS,
    );

    for (const route of APP_NAVIGATION) {
      const routeFile =
        route.href === "/app"
          ? "src/app/app/page.tsx"
          : `src/app${route.href}/page.tsx`;
      expect(existsSync(path.join(ROOT, routeFile))).toBe(true);
    }
  });

  it("cada rota tem título, descrição e propósito distintos em PT-BR", () => {
    const titles = new Set(APP_NAVIGATION.map((route) => route.title));
    const descriptions = new Set(
      APP_NAVIGATION.map((route) => route.description),
    );

    expect(titles.size).toBe(APP_NAVIGATION.length);
    expect(descriptions.size).toBe(APP_NAVIGATION.length);

    for (const route of APP_NAVIGATION) {
      expect(route.label).toMatch(/[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/i);
      expect(route.description).not.toMatch(
        /\b(today|clients|reports|meetings|wallet|settings)\b/i,
      );
      expect(route.primaryUser.length).toBeGreaterThan(5);
    }
  });

  it("a navegação é agrupada e centralizada", () => {
    expect(read("src/components/app/Sidebar.tsx")).toContain(
      "navigationByGroup",
    );
    expect(NAVIGATION_GROUPS.map((group) => group.id)).toEqual([
      "operacao",
      "execucao",
      "gestao",
      "administracao",
    ]);
  });

  it("Rosa e Administração continuam dependentes de permissão", () => {
    const rosa = APP_NAVIGATION.find((route) => route.key === "rosa");
    const admin = APP_NAVIGATION.find((route) => route.key === "admin");

    expect(rosa?.requiredPermissions).toContain("rosa.overview.view");
    expect(rosa?.rosaOnly).toBe(true);
    expect(admin?.requiredPermissions).toEqual([
      "users.view",
      "roles.matrix.view",
    ]);
    expect(admin?.administrationOnly).toBe(true);
    expect(read("src/components/app/Sidebar.tsx")).toContain(
      "hasAnyPermission",
    );
  });

  it("rotas restritas permanecem protegidas server-side", () => {
    const rosaPage = read("src/app/app/rosa/page.tsx");
    const adminPage = read("src/app/app/admin/page.tsx");

    expect(rosaPage).toContain("getCurrentUser()");
    expect(rosaPage).toContain("canUseRosa(");
    expect(rosaPage).toContain("AccessDeniedState");
    expect(adminPage).toContain("getCurrentUser()");
    expect(adminPage).toContain("canAccessAdminArea(");
    expect(adminPage).toContain("AccessDeniedState");
  });

  it("/app/av declara explicitamente que IA real está indisponível", () => {
    const avPage = read("src/app/app/av/page.tsx");
    const assistant = read("src/components/app/AssistantPanel.tsx");

    expect(`${avPage}\n${assistant}`).toMatch(
      /IA real (ainda não está conectada|indisponível)/,
    );
    expect(assistant).toContain("nenhum comando é enviado");
  });

  it("não introduz portal de cliente", () => {
    for (const route of ["portal", "cliente", "cadastro-cliente"]) {
      expect(existsSync(path.join(ROOT, "src/app", route))).toBe(false);
    }

    expect(read("docs/SCOPE.md")).toContain("Portal ou login do cliente");
  });

  it("estados vazios não fabricam dados de negócio", () => {
    const source = [
      read("src/config/information-architecture.ts"),
      read("src/app/app/page.tsx"),
      read("src/components/app/ProjectSwitcher.tsx"),
    ].join("\n");

    expect(source).toContain("Nenhum dado real disponível");
    expect(source).toContain("Ainda não há projetos cadastrados");
    expect(source).not.toMatch(/Barbearia Modelo|Salão Exemplo|Clínica Piloto/);
    expect(source).not.toMatch(/\bR\$\s*\d/);
    expect(source).not.toMatch(/\b\d+%/);
  });

  it("capacidade não é apresentada como validada", () => {
    const carteira = ROUTE_INFORMATION.carteira;
    const content = JSON.stringify(carteira);

    expect(content).toContain("Capacidade ainda não validada em operação");
    expect(content).not.toMatch(/25 clientes/);
  });

  it("não adiciona campos de segredo ou credencial à interface", () => {
    const files = collectFiles(path.join(ROOT, "src/app/app")).concat(
      collectFiles(path.join(ROOT, "src/components/app")),
    );

    for (const file of files) {
      const source = readFileSync(file, "utf-8").toLowerCase();
      expect(source).not.toMatch(/name=["'].*(api[_-]?key|token|password)/);
      expect(source).not.toContain("service_role");
      expect(source).not.toContain("supabase_service_role_key");
    }
  });

  it("não promete integração real ou IA funcionando", () => {
    const source = [
      ...collectFiles(path.join(ROOT, "src/app/app")),
      ...collectFiles(path.join(ROOT, "src/components/app")),
      "src/config/information-architecture.ts",
    ]
      .map((file) =>
        file.startsWith(ROOT) ? readFileSync(file, "utf-8") : read(file),
      )
      .join("\n");

    expect(source).not.toMatch(
      /integração ativa|IA conectada|chat funcionando/i,
    );
    expect(source).toMatch(
      /Integrações ainda não configuradas|não estão conectados/,
    );
  });

  it("Cliente 360 consulta o banco real e trata projeto indisponível de forma honesta", () => {
    const page = read("src/app/app/clientes/[projectCode]/page.tsx");

    expect(page).toContain("params: Promise");
    expect(page).toContain("await params");
    expect(page).toContain("findProjectByCode");
    expect(page).toContain("isValidProjectCode");
    expect(page).toContain("notFound()");
    // Formato inválido e projeto não encontrado/fora de escopo devem levar
    // ao mesmo notFound() — nunca a um caminho que distinga os dois casos
    // (enumeração de código não pode vazar existência de outra
    // organização/gestor).
    expect(page.match(/notFound\(\)/g)?.length).toBeGreaterThanOrEqual(2);
    expect(CLIENTE_360_SECTIONS).toContain("Custos de IA");
  });

  it("rota de não encontrado do /app não vaza se o motivo foi inexistência ou falta de permissão", () => {
    const notFoundPage = read("src/app/app/not-found.tsx");

    expect(notFoundPage).not.toMatch(
      /outra organiza[cç][aã]o|sem permiss[aã]o|acesso negado/i,
    );
  });
});
