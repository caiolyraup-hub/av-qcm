import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static checks for the Day 3, Session 1 authentication foundation — no
 * Supabase remote, no real login exercised. Same strategy already used by
 * tests/schema.test.ts and tests/rls.test.ts: read source/SQL/docs as
 * text and assert the expected shape is present, rather than executing
 * against a real Postgres/Supabase project (which does not exist yet).
 */

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("clientes Supabase", () => {
  it("existem os três clientes (browser, server, proxy)", () => {
    expect(existsSync(path.join(ROOT, "src/lib/supabase/browser.ts"))).toBe(
      true,
    );
    expect(existsSync(path.join(ROOT, "src/lib/supabase/server.ts"))).toBe(
      true,
    );
    expect(existsSync(path.join(ROOT, "src/lib/supabase/proxy.ts"))).toBe(true);
  });

  it("usa @supabase/ssr, nunca um pacote antigo de auth-helpers", () => {
    const browser = read("src/lib/supabase/browser.ts");
    const server = read("src/lib/supabase/server.ts");
    const proxy = read("src/lib/supabase/proxy.ts");

    for (const source of [browser, server, proxy]) {
      expect(source).not.toMatch(/@supabase\/auth-helpers/);
    }

    expect(browser).toContain("@supabase/ssr");
    expect(server).toContain("@supabase/ssr");
    expect(proxy).toContain("@supabase/ssr");
  });

  it("o cliente de servidor usa o padrão getAll/setAll de cookies", () => {
    const server = read("src/lib/supabase/server.ts");

    expect(server).toContain("getAll()");
    expect(server).toContain("setAll(");
  });

  it("nenhum cliente importa a service role", () => {
    const browser = read("src/lib/supabase/browser.ts");
    const server = read("src/lib/supabase/server.ts");
    const proxy = read("src/lib/supabase/proxy.ts");

    for (const source of [browser, server, proxy]) {
      expect(source.toLowerCase()).not.toContain("service_role");
    }
  });
});

describe("proxy (Next.js 16) protege rotas internas", () => {
  it("existe src/proxy.ts e não existe middleware.ts", () => {
    expect(existsSync(path.join(ROOT, "src/proxy.ts"))).toBe(true);
    expect(existsSync(path.join(ROOT, "src/middleware.ts"))).toBe(false);
    expect(existsSync(path.join(ROOT, "middleware.ts"))).toBe(false);
  });

  it("exporta a função proxy (não middleware) e um config.matcher", () => {
    const source = read("src/proxy.ts");

    expect(source).toMatch(/export function proxy\(/);
    expect(source).toContain("export const config");
    expect(source).toContain("matcher");
  });

  it("a lógica de atualização de sessão redireciona rota protegida sem sessão para /login", () => {
    const source = read("src/lib/supabase/proxy.ts");

    expect(source).toContain('PROTECTED_PREFIXES = ["/app"]');
    expect(source).toContain("/login");
    expect(source).toContain("NextResponse.redirect");
  });

  it("não faz autorização por papel no proxy nem depende de service role", () => {
    const source = read("src/lib/supabase/proxy.ts");

    expect(source.toLowerCase()).not.toContain("service_role");
  });
});

describe(".env.example", () => {
  it("existe e documenta as variáveis do Supabase sem valor real", () => {
    const source = read(".env.example");

    expect(source).toContain("NEXT_PUBLIC_SUPABASE_URL=");
    expect(source).toContain("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=");
    expect(source).toContain("SUPABASE_SERVICE_ROLE_KEY=");
  });

  it("nenhuma variável tem valor preenchido (só nome e comentário)", () => {
    const source = read(".env.example");
    const assignmentLines = source
      .split("\n")
      .filter((line) => /^[A-Z0-9_]+=/.test(line));

    for (const line of assignmentLines) {
      const [, value] = line.split("=");
      // APP_ENV/APP_URL são valores de exemplo não sensíveis, documentados
      // desde o Dia 1 — as demais linhas de configuração devem ficar vazias.
      if (line.startsWith("APP_ENV") || line.startsWith("APP_URL")) {
        continue;
      }
      expect(value.trim()).toBe("");
    }
  });
});

describe("nenhum código de frontend expõe a service role", () => {
  it("nenhum arquivo em src/app ou src/components contém `service_role`", () => {
    function collectFiles(dir: string): string[] {
      return readdirSync(dir).flatMap((entry) => {
        const fullPath = path.join(dir, entry);
        return statSync(fullPath).isDirectory()
          ? collectFiles(fullPath)
          : [fullPath];
      });
    }

    const dirs = ["src/app", "src/components"].map((dir) =>
      path.join(ROOT, dir),
    );
    const files = dirs.flatMap((dir) =>
      existsSync(dir) ? collectFiles(dir) : [],
    );

    for (const file of files) {
      const content = readFileSync(file, "utf-8");
      expect(content.toLowerCase()).not.toContain("service_role");
    }
  });
});

describe("helpers de papel não usam user_metadata", () => {
  it("current-user.ts e roles.ts nunca acessam .user_metadata para autorizar", () => {
    // A string "user_metadata" pode aparecer em comentário explicando a
    // regra (ver current-user.ts) — o que não pode existir é o acesso à
    // propriedade em si (`.user_metadata`), que seria editável pelo
    // próprio usuário final.
    const currentUser = read("src/server/auth/current-user.ts");
    const roles = read("src/server/auth/roles.ts");

    expect(currentUser).not.toContain(".user_metadata");
    expect(roles).not.toContain(".user_metadata");
  });

  it("os papéis vêm de user_roles/roles, tabelas internas da AV", () => {
    const currentUser = read("src/server/auth/current-user.ts");

    expect(currentUser).toContain('.from("user_roles")');
    expect(currentUser).toContain("roles(code)");
  });

  it("current_user.ts nunca confia em auth.getSession() para autorizar (usa getClaims)", () => {
    const currentUser = read("src/server/auth/current-user.ts");

    expect(currentUser).toContain("getClaims()");
    expect(currentUser).not.toContain("getSession()");
  });

  it('trata roles(code) e manager_profiles(manager_code) como embed "belongs to" (objeto), não array — regressão do Dia 5, Sessão 1', () => {
    // Contra o Supabase real, `user_roles.select(\"roles(code)\")` e
    // `app_users.select(\"manager_profiles(manager_code)\")` devolvem um
    // objeto único (relação para-um), não uma lista — cada user_roles
    // aponta para exatamente um roles via role_id, e manager_profiles.user_id
    // é `unique`. A primeira versão deste arquivo assumia array nos dois
    // casos e quebrou com "row.roles.map is not a function" no primeiro
    // login real desta sessão (só um teste estático nunca pegaria isso —
    // ver docs/SUPABASE_REMOTE.md).
    const currentUser = read("src/server/auth/current-user.ts");

    expect(currentUser).not.toMatch(/\.flatMap\(\(row\)/);
    expect(currentUser).not.toMatch(/roles:\s*\{\s*code:\s*string\s*\}\[\]/);
    expect(currentUser).not.toMatch(
      /manager_profiles:\s*\{\s*manager_code:\s*string\s*\}\[\]/,
    );
    expect(currentUser).toContain("row.roles?.code");
    expect(currentUser).toContain("appUser.manager_profiles?.manager_code");
  });

  it("os três clientes Supabase usam o tipo Database gerado do schema real", () => {
    const browser = read("src/lib/supabase/browser.ts");
    const server = read("src/lib/supabase/server.ts");
    const proxy = read("src/lib/supabase/proxy.ts");

    for (const source of [browser, server, proxy]) {
      expect(source).toContain(
        'import type { Database } from "@/types/database"',
      );
    }
    expect(browser).toContain("createBrowserClient<Database>");
    expect(server).toContain("createServerClient<Database>");
    expect(proxy).toContain("createServerClient<Database>");
  });

  it("src/types/database.ts existe e é gerado do schema real, nunca escrito à mão", () => {
    const database = read("src/types/database.ts");

    expect(database).toContain("export type Database");
    // Confirma que reflete o schema físico real (não um placeholder) —
    // presença de uma tabela central e de sua Row.
    expect(database).toContain("app_users:");
    expect(database).toContain("manager_profiles:");
  });
});

describe("preparação para auth_user_id", () => {
  it("app_users.auth_user_id já existe e é usado para resolver o usuário atual", () => {
    const rlsMigration = read(
      "supabase/migrations/20260807000002_rls_isolation.sql",
    );
    const currentUser = read("src/server/auth/current-user.ts");

    expect(rlsMigration).toContain(
      "alter table app_users add column auth_user_id uuid unique",
    );
    expect(currentUser).toContain('.eq("auth_user_id", authUserId)');
  });
});

describe("Caio como gestor 001 e Rosa como sua AV", () => {
  it("o seed insere Caio Lyra e o primeiro manager_profiles (código 001)", () => {
    const seed = read("supabase/seed.sql");

    expect(seed).toContain("'Caio Lyra'");
    expect(seed).toContain("'caiolyra.up@gmail.com'");
    expect(seed).toMatch(/insert into manager_profiles/);
  });

  it("o seed define assistant_name = Rosa para Caio", () => {
    const seed = read("supabase/seed.sql");

    expect(seed).toContain("assistant_name");
    expect(seed).toContain("'Rosa'");
  });

  it("a migration Dia 3 adiciona assistant_name em app_users", () => {
    const migration = read(
      "supabase/migrations/20260808000001_auth_users_rosa.sql",
    );

    expect(migration).toContain(
      "alter table app_users add column assistant_name text",
    );
  });

  it("Caio acumula os papéis owner, administrator e manager no seed", () => {
    const seed = read("supabase/seed.sql");

    expect(seed).toMatch(/'owner', 'administrator', 'manager'/);
  });
});

describe("login interno sem cadastro público", () => {
  it("a página de login existe e não linka para uma rota de cadastro", () => {
    const loginPage = read("src/app/login/page.tsx");

    expect(loginPage.toLowerCase()).not.toMatch(
      /href=["']\/(sign-?up|cadastro|registro)/,
    );
    expect(loginPage).toContain("Não há cadastro público");
  });

  it("não existe nenhuma rota de cadastro (/signup, /cadastro, /registro)", () => {
    for (const route of ["signup", "cadastro", "registro", "register"]) {
      expect(existsSync(path.join(ROOT, "src/app", route))).toBe(false);
    }
  });

  it("o login usa e-mail e senha via Supabase Auth (signInWithPassword)", () => {
    const actions = read("src/app/login/actions.ts");

    expect(actions).toContain("signInWithPassword");
  });
});

describe("rotas mínimas de autenticação existem", () => {
  it("/login, /auth/callback, /logout e /app existem", () => {
    expect(existsSync(path.join(ROOT, "src/app/login/page.tsx"))).toBe(true);
    expect(existsSync(path.join(ROOT, "src/app/auth/callback/route.ts"))).toBe(
      true,
    );
    expect(existsSync(path.join(ROOT, "src/app/logout/route.ts"))).toBe(true);
    expect(existsSync(path.join(ROOT, "src/app/app/page.tsx"))).toBe(true);
  });

  it("/app exige usuário atual e redireciona para /login quando ausente", () => {
    const appPage = read("src/app/app/page.tsx");

    expect(appPage).toContain("getCurrentUser()");
    expect(appPage).toMatch(/redirect\(["']\/login/);
  });

  it("/app evita cache indevido de dados de sessão", () => {
    const appPage = read("src/app/app/page.tsx");

    expect(appPage).toContain('export const dynamic = "force-dynamic"');
  });
});

describe("documentação de setup de autenticação", () => {
  it("RUNBOOK.md documenta como criar o usuário real de Caio no Supabase", () => {
    const runbook = read("RUNBOOK.md");

    expect(runbook).toContain("auth_user_id");
    expect(runbook.toLowerCase()).toContain("supabase auth");
  });

  it("docs/RLS.md explica como o Auth passa a alimentar as políticas", () => {
    const rlsDoc = read("docs/RLS.md");

    expect(rlsDoc).toContain("auth_user_id");
  });
});
