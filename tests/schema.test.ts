import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Testes de string sobre o SQL da migration — sem conexão com banco (ver
 * TESTING.md). Servem para pegar um erro grave de schema (tabela ausente,
 * coluna de isolamento/auditoria esquecida), não para validar SQL
 * completo; isso fica para quando houver um Postgres real para testar
 * contra (Dia 2 futuro/CI de integração).
 */

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

function readCoreSchemaMigration(): string {
  const migrationFile = readdirSync(MIGRATIONS_DIR).find((file) =>
    file.endsWith("_core_schema.sql"),
  );

  if (!migrationFile) {
    throw new Error(
      `Nenhuma migration "*_core_schema.sql" encontrada em ${MIGRATIONS_DIR}`,
    );
  }

  return readFileSync(path.join(MIGRATIONS_DIR, migrationFile), "utf-8");
}

const REQUIRED_TABLES = [
  "organizations",
  "app_users",
  "roles",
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

describe("migration do schema central", () => {
  const sql = readCoreSchemaMigration();

  it.each(REQUIRED_TABLES)("cria a tabela obrigatória %s", (tableName) => {
    expect(sql).toMatch(new RegExp(`create table ${tableName} \\(`));
  });

  it("usa gen_random_uuid() para as chaves primárias", () => {
    expect(sql).toContain("gen_random_uuid()");
  });

  it("declara organization_id nas tabelas sensíveis, preparando isolamento por organização", () => {
    const organizationScopedTables = [
      "app_users",
      "manager_profiles",
      "companies",
      "projects",
      "audit_logs",
    ];

    for (const table of organizationScopedTables) {
      const tableBlock = sql.slice(sql.indexOf(`create table ${table} (`));
      const nextTableBoundary = tableBlock.indexOf(");");
      const columns = tableBlock.slice(0, nextTableBoundary);

      expect(columns).toContain(
        "organization_id uuid not null references organizations (id)",
      );
    }
  });

  it("gera manager_code com 3 dígitos e project_code com 5 dígitos, com formato validado por constraint", () => {
    expect(sql).toContain(
      "manager_code text not null unique default next_manager_code()",
    );
    expect(sql).toContain(
      "project_code text not null unique default next_project_code()",
    );
    expect(sql).toContain("manager_code ~ '^[0-9]{3}$'");
    expect(sql).toContain("project_code ~ '^[0-9]{5}$'");
  });

  it("impede a reatribuição do código de gestor/projeto via trigger de imutabilidade", () => {
    expect(sql).toContain("trg_manager_profiles_immutable_code");
    expect(sql).toContain("trg_projects_immutable_code");
    expect(sql).toContain("is immutable and cannot be changed after creation");
  });

  it("separa estágio operacional e saúde do projeto em duas colunas distintas", () => {
    expect(sql).toContain("stage text not null default 'draft'");
    expect(sql).toContain("health text not null default 'healthy'");
  });

  it("cobre os onze estágios operacionais mínimos exigidos", () => {
    const stages = [
      "draft",
      "onboarding",
      "production",
      "approval",
      "launch_window",
      "ramp_up",
      "delivery",
      "scale",
      "paused",
      "closed",
      "archived",
    ];

    for (const stage of stages) {
      expect(sql).toContain(`'${stage}'`);
    }
  });

  it("cobre os quatro níveis mínimos de saúde do projeto", () => {
    expect(sql).toContain(
      "health in ('healthy', 'attention', 'risk', 'critical')",
    );
  });

  it("registra os campos mínimos de auditoria (ator, tipo, objeto, correlação, resultado)", () => {
    const auditFields = [
      "actor_user_id",
      "actor_assistant",
      "action_type",
      "target_table",
      "target_id",
      "related_project_id",
      "related_user_id",
      "previous_value",
      "new_value",
      "result",
      "correlation_id",
      "justification",
    ];

    const auditTableBlock = sql.slice(sql.indexOf("create table audit_logs ("));

    for (const field of auditFields) {
      expect(auditTableBlock).toContain(field);
    }
  });

  it("torna o log de auditoria append-only (sem UPDATE/DELETE)", () => {
    expect(sql).toContain("trg_audit_logs_no_update");
    expect(sql).toContain("trg_audit_logs_no_delete");
    expect(sql).toContain("append-only");
  });

  it("mantém histórico de atribuição/transferência como tabela apensável, não campo sobrescrito", () => {
    const assignmentsBlock = sql.slice(
      sql.indexOf("create table project_assignments ("),
    );
    const nextTableBoundary = assignmentsBlock.indexOf(");");
    const columns = assignmentsBlock.slice(0, nextTableBoundary);

    expect(columns).toContain(
      "project_id uuid not null references projects (id)",
    );
    expect(columns).toContain(
      "manager_id uuid not null references manager_profiles (id)",
    );
    expect(columns).toContain("unassigned_at timestamptz");
  });
});
