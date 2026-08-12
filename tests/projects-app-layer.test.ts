import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("camada de aplicação do fluxo de projetos", () => {
  it("/app/clientes usa o módulo real de consulta, não dado fictício", () => {
    const page = read("src/app/app/clientes/page.tsx");
    expect(page).toContain("listAccessibleProjects");
    expect(page).not.toContain("OperationalRoutePage");
  });

  it("/app/clientes/[projectCode] usa o módulo real de consulta, não dado fictício", () => {
    const page = read("src/app/app/clientes/[projectCode]/page.tsx");
    expect(page).toContain("findProjectByCode");
  });

  it("/app/carteira usa o módulo real de consulta, não dado fictício", () => {
    const page = read("src/app/app/carteira/page.tsx");
    expect(page).toContain("listPortfolio");
    expect(page).not.toContain("OperationalRoutePage");
  });

  it("nenhuma dessas três páginas vira Client Component sem necessidade real de interação", () => {
    for (const file of [
      "src/app/app/clientes/page.tsx",
      "src/app/app/clientes/[projectCode]/page.tsx",
      "src/app/app/carteira/page.tsx",
      "src/app/app/clientes/novo/page.tsx",
      "src/app/app/clientes/[projectCode]/atribuir/page.tsx",
    ]) {
      expect(read(file)).not.toContain('"use client"');
    }
  });

  it("estado vazio de /app/clientes não inventa projeto fictício", () => {
    const page = read("src/app/app/clientes/page.tsx");
    expect(page).toMatch(/Nenhum projeto (visível|encontrado)/);
    expect(page).not.toMatch(/Cliente Exemplo|Empresa Modelo|Projeto Piloto/i);
  });

  it("estado vazio de /app/carteira não inventa capacidade validada", () => {
    const page = read("src/app/app/carteira/page.tsx");
    expect(page).toContain("Capacidade ainda não validada em operação");
    expect(page).not.toMatch(/\b\d+%/);
  });
});

describe("server actions de criação/transferência — não espalham FormData bruto", () => {
  const actions = read("src/server/projects/actions.ts");

  it('começa com "use server"', () => {
    expect(actions.trimStart().startsWith('"use server";')).toBe(true);
  });

  it("createProjectAction só lê os quatro campos documentados do formulário", () => {
    const start = actions.indexOf("export async function createProjectAction");
    const end = actions.indexOf("export async function transferProjectAction");
    const body = actions.slice(start, end);

    for (const field of [
      "companyName",
      "companySegment",
      "decisionMakerName",
      "decisionMakerContact",
    ]) {
      expect(body).toContain(`formData.get("${field}")`);
    }

    // Nunca espalha o FormData inteiro num insert/rpc — sempre campo a
    // campo, nomeado explicitamente. O formulário de criação não lê
    // stage/health/current_manager_id em nenhum campo (só o RPC os define).
    expect(body).not.toMatch(/\.\.\.(Object\.fromEntries|formData)/);
    expect(body).not.toMatch(
      /formData\.get\("(stage|health|projectCode|currentManagerId)"\)/,
    );
  });

  it("createProjectAction checa a permissão projects.create antes de qualquer chamada ao RPC", () => {
    const start = actions.indexOf("export async function createProjectAction");
    const end = actions.indexOf("export async function transferProjectAction");
    const body = actions.slice(start, end);

    const permissionCheckIndex = body.indexOf('"projects.create"');
    const rpcCallIndex = body.indexOf('"create_client_project"');

    expect(permissionCheckIndex).toBeGreaterThan(-1);
    expect(rpcCallIndex).toBeGreaterThan(-1);
    expect(permissionCheckIndex).toBeLessThan(rpcCallIndex);
  });

  it("transferProjectAction checa a permissão projects.transfer antes de qualquer chamada ao RPC", () => {
    const start = actions.indexOf(
      "export async function transferProjectAction",
    );
    const body = actions.slice(start);

    const permissionCheckIndex = body.indexOf('"projects.transfer"');
    const rpcCallIndex = body.indexOf('"transfer_project_manager"');

    expect(permissionCheckIndex).toBeGreaterThan(-1);
    expect(rpcCallIndex).toBeGreaterThan(-1);
    expect(permissionCheckIndex).toBeLessThan(rpcCallIndex);
  });

  it("transferProjectAction exige o campo de confirmação explícita antes de chamar o RPC", () => {
    const validation = read("src/lib/projects/validation.ts");
    expect(validation).toContain('input.confirm !== "true"');
  });

  it("nenhum erro de RPC é repassado cru ao usuário — sempre por mapRpcError", () => {
    const start = actions.indexOf("export async function createProjectAction");
    const body = actions.slice(start);

    expect(body).toContain("mapRpcError(");
    // error.message só deve aparecer como argumento de mapRpcError, nunca
    // interpolado direto numa URL de redirect.
    const rawUsages = body.match(/error\??\.message/g) ?? [];
    for (const match of rawUsages) {
      const index = body.indexOf(match);
      const context = body.slice(Math.max(0, index - 20), index);
      expect(context).toContain("mapRpcError(");
    }
    expect(rawUsages.length).toBeGreaterThan(0);
  });

  it("resolve o usuário atual do banco (getCurrentUser), nunca de um valor enviado pelo formulário", () => {
    expect(actions).toContain("getCurrentUser()");
    expect(actions).not.toMatch(/formData\.get\("(userId|actorId|roles)"\)/);
  });
});

describe("nenhuma chave de service role na camada de projetos", () => {
  const files = [
    "src/server/projects/queries.ts",
    "src/server/projects/actions.ts",
    "src/server/projects/errors.ts",
    "src/lib/projects/validation.ts",
    "src/lib/projects/labels.ts",
  ];

  it.each(files)(
    "%s não usa a service role nem o cliente do browser",
    (file) => {
      const source = read(file);
      expect(source.toLowerCase()).not.toContain("service_role");
      expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      expect(source).not.toContain('from "@/lib/supabase/browser"');
    },
  );
});

describe("mapRpcError — nunca repassa texto de erro não reconhecido", () => {
  it("mensagens conhecidas do RPC continuam PT-BR e controladas", async () => {
    const { mapRpcError } = await import("@/server/projects/errors");

    expect(mapRpcError("projeto não encontrado")).toBe(
      "Projeto não encontrado.",
    );
    expect(
      mapRpcError("ERROR:  42501: permission denied for schema private"),
    ).toBe(
      "Não foi possível concluir a operação. Tente novamente ou contate o suporte.",
    );
    expect(mapRpcError(null)).toBe(
      "Não foi possível concluir a operação. Tente novamente ou contate o suporte.",
    );
    expect(mapRpcError(undefined)).not.toMatch(/relation|column|constraint/i);
  });
});
