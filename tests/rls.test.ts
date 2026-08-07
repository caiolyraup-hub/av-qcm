import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Testes estáticos de RLS — sem conexão com banco (mesma estratégia de
 * tests/schema.test.ts). Servem para pegar um erro grave de política
 * (tabela sem RLS, policy `using (true)` numa tabela sensível, liberação
 * para `anon`), não para validar comportamento real de autorização —
 * isso só é possível contra um Postgres de verdade (Dia 3+).
 */

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

function readRlsMigration(): string {
  const migrationFile = readdirSync(MIGRATIONS_DIR).find((file) =>
    file.endsWith("_rls_isolation.sql"),
  );

  if (!migrationFile) {
    throw new Error(
      `Nenhuma migration "*_rls_isolation.sql" encontrada em ${MIGRATIONS_DIR}`,
    );
  }

  return readFileSync(path.join(MIGRATIONS_DIR, migrationFile), "utf-8");
}

const RLS_TABLES = [
  "organizations",
  "app_users",
  "user_roles",
  "manager_profiles",
  "companies",
  "decision_makers",
  "projects",
  "project_assignments",
  "onboarding_records",
  "design_brief_versions",
  "audit_logs",
];

// `roles` also gets RLS enabled in this migration, but it is the one
// documented exception allowed to use `using (true)` (a static,
// non-sensitive, organization-agnostic catalog) — kept out of
// RLS_TABLES so the "no using(true)" and per-table scoping assertions
// below apply only to the tables the session actually asked to isolate.
const ALL_RLS_ENABLED_TABLES = [...RLS_TABLES, "roles"];

/** Slices the migration text from one table's RLS section to the next. */
function getTableSection(sql: string, tableName: string): string {
  const start = sql.indexOf(
    `alter table ${tableName} enable row level security`,
  );
  if (start === -1) {
    throw new Error(
      `"alter table ${tableName} enable row level security" não encontrado`,
    );
  }

  const nextStarts = ALL_RLS_ENABLED_TABLES.filter(
    (other) => other !== tableName,
  )
    .map((other) =>
      sql.indexOf(`alter table ${other} enable row level security`, start + 1),
    )
    .filter((index) => index !== -1);

  const end = nextStarts.length > 0 ? Math.min(...nextStarts) : sql.length;

  return sql.slice(start, end);
}

describe("migration de RLS e isolamento", () => {
  const sql = readRlsMigration();

  it("existe uma migration dedicada a RLS/isolamento", () => {
    expect(sql.length).toBeGreaterThan(0);
  });

  it.each(RLS_TABLES)("habilita row level security em %s", (table) => {
    expect(sql).toContain(`alter table ${table} enable row level security`);
  });

  it.each(RLS_TABLES)("%s tem pelo menos uma policy explícita", (table) => {
    const section = getTableSection(sql, table);
    const policyCount = (section.match(/create policy/g) ?? []).length;

    expect(policyCount).toBeGreaterThan(0);
  });

  const AUTH_FUNCTIONS = [
    "current_app_user_id",
    "current_organization_id",
    "current_user_has_role",
    "current_user_is_owner",
    "current_user_is_admin",
    "current_user_is_owner_or_admin",
    "current_user_can_access_project",
    "current_user_can_manage_project",
  ];

  it.each(AUTH_FUNCTIONS)(
    "define a função auxiliar de autorização %s()",
    (fnName) => {
      expect(sql).toContain(`create function ${fnName}(`);
    },
  );

  it("funções auxiliares usam security definer com search_path fixo (evita recursão de RLS e sequestro de search_path)", () => {
    for (const fnName of AUTH_FUNCTIONS) {
      const fnStart = sql.indexOf(`create function ${fnName}(`);
      const fnEnd = sql.indexOf("$$;", fnStart);
      const fnBody = sql.slice(fnStart, fnEnd);

      expect(fnBody).toContain("security definer");
      expect(fnBody).toMatch(/set search_path = (''|public, pg_temp)/);
    }
  });

  it.each(RLS_TABLES)("%s não tem policy ampla `using (true)`", (table) => {
    const section = getTableSection(sql, table);

    expect(section).not.toMatch(/using \(true\)/);
  });

  it.each(RLS_TABLES)("%s não libera acesso para o papel `anon`", (table) => {
    const section = getTableSection(sql, table);

    expect(section).not.toMatch(/to anon\b/);
  });

  it("toda policy criada é escopada `to authenticated`", () => {
    const policyBlocks = sql.split(/create policy/).slice(1);

    for (const block of policyBlocks) {
      const upToSemicolon = block.slice(0, block.indexOf(";") + 1);
      expect(upToSemicolon).toContain("to authenticated");
    }
  });

  it("audit_logs não tem policy comum de update ou delete (append-only por trigger desde o Dia 2 Sessão 1)", () => {
    const section = getTableSection(sql, "audit_logs");

    expect(section).not.toMatch(/create policy[^;]*for update/);
    expect(section).not.toMatch(/create policy[^;]*for delete/);
    expect(sql).toContain("trg_audit_logs_no_update");
    expect(sql).toContain("trg_audit_logs_no_delete");
  });

  it("project_assignments não tem policy comum de delete (append-only por trigger desde o Dia 2 Sessão 2)", () => {
    const section = getTableSection(sql, "project_assignments");

    expect(section).not.toMatch(/create policy[^;]*for delete/);
    expect(sql).toContain("trg_project_assignments_no_delete");
  });

  it("acesso a projetos é decidido por atribuição atual ou papel administrativo, nunca por auto-declaração", () => {
    const fnStart = sql.indexOf(
      "create function current_user_can_access_project(",
    );
    const fnEnd = sql.indexOf("$$;", fnStart);
    const fnBody = sql.slice(fnStart, fnEnd);

    expect(fnBody).toContain("current_user_is_owner_or_admin()");
    expect(fnBody).toContain("project_assignments");
    expect(fnBody).toContain("is_current");
    expect(fnBody).toContain("current_organization_id()");
  });

  it("restringe vendedor de alterar estágio, saúde ou gestor responsável do projeto", () => {
    expect(sql).toContain("trg_projects_restrict_salesperson_fields");
    expect(sql).toContain("prevent_salesperson_project_field_changes");
    expect(sql).toContain("NEW.stage is distinct from OLD.stage");
    expect(sql).toContain(
      "NEW.current_manager_id is distinct from OLD.current_manager_id",
    );
  });

  it("prepara o vínculo futuro com auth.uid() do Supabase, sem implementar login real", () => {
    expect(sql).toContain(
      "alter table app_users add column auth_user_id uuid unique",
    );
    expect(sql).toContain("auth.uid()");
    expect(sql).not.toMatch(/references auth\.users/);
  });
});

describe("documentação de RLS e isolamento", () => {
  it("docs/RLS.md existe e tem conteúdo mínimo", () => {
    const rlsDocPath = path.resolve(process.cwd(), "docs/RLS.md");
    const content = readFileSync(rlsDocPath, "utf-8");

    expect(content.length).toBeGreaterThan(1500);
  });

  it("docs/RLS.md cobre cada papel do sistema", () => {
    const content = readFileSync(
      path.resolve(process.cwd(), "docs/RLS.md"),
      "utf-8",
    );

    const roles = [
      "Proprietário",
      "Administrador",
      "Gestor",
      "Vendedor",
      "Operacional",
    ];

    for (const role of roles) {
      expect(content).toContain(role);
    }
  });

  it("docs/THREAT_MODEL.md referencia a mitigação por RLS desta sessão", () => {
    const content = readFileSync(
      path.resolve(process.cwd(), "docs/THREAT_MODEL.md"),
      "utf-8",
    );

    expect(content).toContain("Sessão 3");
    expect(content).toMatch(/mitigado por pol[ií]tica/);
  });
});
