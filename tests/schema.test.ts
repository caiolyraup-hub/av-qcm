import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROJECT_HEALTH_STATUSES, PROJECT_STAGES } from "@/types/domain";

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

  it("os estágios de projeto do SQL batem exatamente com src/types/domain.ts (PROJECT_STAGES)", () => {
    const match = sql.match(/stage in \(\s*([\s\S]*?)\s*\)\s*\)/);
    expect(match).not.toBeNull();

    const stagesInSql = [...match![1].matchAll(/'([a-z_]+)'/g)].map(
      (m) => m[1],
    );

    expect(new Set(stagesInSql)).toEqual(new Set(PROJECT_STAGES));
    expect(stagesInSql).toHaveLength(PROJECT_STAGES.length);
  });

  it("os níveis de saúde de projeto do SQL batem exatamente com src/types/domain.ts (PROJECT_HEALTH_STATUSES)", () => {
    const match = sql.match(/health in \(([^)]*)\)/);
    expect(match).not.toBeNull();

    const healthInSql = [...match![1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);

    expect(new Set(healthInSql)).toEqual(new Set(PROJECT_HEALTH_STATUSES));
    expect(healthInSql).toHaveLength(PROJECT_HEALTH_STATUSES.length);
  });

  it("garante um único gestor atual por projeto (índice único parcial sobre is_current)", () => {
    expect(sql).toContain("uq_project_assignments_one_current_per_project");
    expect(sql).toContain("on project_assignments (project_id)");
    expect(sql).toContain("where is_current");
  });

  it("torna project_assignments append-only (fechamento permitido, reescrita e exclusão bloqueadas)", () => {
    expect(sql).toContain("trg_project_assignments_append_only");
    expect(sql).toContain("trg_project_assignments_no_delete");
    expect(sql).toContain("project_assignments rows are append-only");
    expect(sql).toContain(
      "project_assignments is append-only: DELETE is not allowed",
    );
  });

  it("impede que um projeto referencie um decisor de outra empresa (FK composta)", () => {
    expect(sql).toContain("decision_makers_id_company_unique");
    expect(sql).toContain("projects_decision_maker_company_fk");
    expect(sql).toContain(
      "foreign key (decision_maker_id, company_id) references decision_makers (id, company_id)",
    );
  });

  it("mantém status e completed_at consistentes em onboarding_records e design_brief_versions", () => {
    expect(sql).toContain("onboarding_records_completed_consistency");
    expect(sql).toContain("design_brief_versions_completed_consistency");
  });

  it("tem índice para consultas de auditoria por período", () => {
    expect(sql).toContain("idx_audit_logs_created_at");
  });
});
