import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static tests for the Day 5, Session 3 project workflow migrations —
 * same string-based strategy as tests/rls-hardening.test.ts: no database
 * connection, reads the actual applied SQL. Real behavior (the RPCs
 * actually enforcing this against Postgres) was validated separately
 * against the real remote project inside a rolled-back transaction
 * (scripts/rls-persona-check.sql, via `npm run verify:rls`) — not
 * repeated here.
 */

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

function readMigration(suffix: string): string {
  const file = readdirSync(MIGRATIONS_DIR).find((f) => f.endsWith(suffix));
  if (!file) {
    throw new Error(
      `Nenhuma migration "*${suffix}" encontrada em ${MIGRATIONS_DIR}`,
    );
  }
  return readFileSync(path.join(MIGRATIONS_DIR, file), "utf-8");
}

const workflowSql = () =>
  readMigration("_create_project_workflow_functions.sql");
const schemaUsageSql = () =>
  readMigration("_grant_private_schema_usage_to_authenticated.sql");
const codeUpdateFixSql = () =>
  readMigration("_fix_prevent_code_update_generic_trigger.sql");
const searchPathFixSql = () =>
  readMigration("_pin_search_path_prevent_code_update.sql");

describe("create_client_project / transfer_project_manager — fronteira transacional", () => {
  const sql = workflowSql();

  it("as duas funções são security invoker, nunca security definer", () => {
    for (const fnName of [
      "create_client_project",
      "transfer_project_manager",
    ]) {
      const start = sql.indexOf(`create function public.${fnName}(`);
      expect(start, `função ${fnName} não encontrada`).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);

      expect(signature).toContain("security invoker");
      expect(signature).not.toContain("security definer");
      expect(signature).toContain("set search_path = ''");
    }
  });

  it("revoga execução de PUBLIC e anon, concede apenas a authenticated", () => {
    expect(sql).toMatch(
      /revoke execute on function public\.create_client_project\([^)]*\) from public/,
    );
    expect(sql).toMatch(
      /revoke execute on function public\.create_client_project\([^)]*\) from anon/,
    );
    expect(sql).toMatch(
      /grant execute on function public\.create_client_project\([^)]*\) to authenticated/,
    );
    expect(sql).toMatch(
      /revoke execute on function public\.transfer_project_manager\([^)]*\) from public/,
    );
    expect(sql).toMatch(
      /revoke execute on function public\.transfer_project_manager\([^)]*\) from anon/,
    );
    expect(sql).toMatch(
      /grant execute on function public\.transfer_project_manager\([^)]*\) to authenticated/,
    );
  });

  it("create_client_project nunca aceita project_code, stage, health ou current_manager_id como parâmetro", () => {
    const start = sql.indexOf("create function public.create_client_project(");
    const end = sql.indexOf(") returns text", start);
    const argsSignature = sql.slice(start, end);

    for (const forbidden of [
      "project_code",
      "p_stage",
      "p_health",
      "current_manager_id",
    ]) {
      expect(argsSignature).not.toContain(forbidden);
    }
  });

  it("create_client_project deriva organização e ator do usuário autenticado, nunca do chamador", () => {
    const start = sql.indexOf("create function public.create_client_project(");
    const end = sql.indexOf(
      "create function public.transfer_project_manager",
      start,
    );
    const body = sql.slice(start, end);

    expect(body).toContain("private.current_app_user_id()");
    expect(body).toContain("private.current_organization_id()");
    expect(body).not.toMatch(/p_organization_id|p_actor_id|p_actor_user_id/);
  });

  it("create_client_project checa autorização (owner/admin ou vendedor) antes de qualquer insert", () => {
    const start = sql.indexOf("create function public.create_client_project(");
    const end = sql.indexOf(
      "create function public.transfer_project_manager",
      start,
    );
    const body = sql.slice(start, end);

    const authCheckIndex = body.indexOf("não autorizado a criar projetos");
    const firstInsertIndex = body.indexOf("insert into public.companies");

    expect(authCheckIndex).toBeGreaterThan(-1);
    expect(firstInsertIndex).toBeGreaterThan(-1);
    expect(authCheckIndex).toBeLessThan(firstInsertIndex);
    expect(body).toContain("private.current_user_is_owner_or_admin()");
    expect(body).toContain("private.current_user_has_role('salesperson')");
  });

  it("create_client_project grava um evento de auditoria com o projeto criado", () => {
    const start = sql.indexOf("create function public.create_client_project(");
    const end = sql.indexOf(
      "create function public.transfer_project_manager",
      start,
    );
    const body = sql.slice(start, end);

    expect(body).toContain("insert into public.audit_logs");
    expect(body).toContain("'project_created'");
  });

  it("transfer_project_manager identifica projeto e gestor por código público, nunca por UUID recebido do chamador", () => {
    const start = sql.indexOf(
      "create function public.transfer_project_manager(",
    );
    const end = sql.indexOf(") returns void", start);
    const argsSignature = sql.slice(start, end);

    expect(argsSignature).toContain("p_project_code text");
    expect(argsSignature).toContain("p_manager_code text");
    expect(argsSignature).not.toMatch(/uuid/);
  });

  it("transfer_project_manager restringe a owner/administrator, mesma regra da RLS de project_assignments", () => {
    const start = sql.indexOf(
      "create function public.transfer_project_manager(",
    );
    const body = sql.slice(start);

    expect(body).toContain("não autorizado a atribuir ou transferir projetos");
    expect(body).toContain("private.current_user_is_owner_or_admin()");
  });

  it("transfer_project_manager rejeita gestor alvo inativo, não-gestor e transferência para o mesmo gestor", () => {
    const start = sql.indexOf(
      "create function public.transfer_project_manager(",
    );
    const body = sql.slice(start);

    expect(body).toContain(
      "o gestor indicado está inativo e não pode receber projetos",
    );
    expect(body).toContain(
      "private.user_has_role_code(v_new_manager_user_id, 'manager')",
    );
    expect(body).toContain("o usuário indicado não tem o papel de gestor");
    expect(body).toContain("o projeto já está atribuído a este gestor");
  });

  it("transfer_project_manager bloqueia as linhas de projeto e atribuição atual (select ... for update)", () => {
    const start = sql.indexOf(
      "create function public.transfer_project_manager(",
    );
    const body = sql.slice(start);

    const projectLockIndex = body.indexOf(
      "from public.projects\n  where project_code = p_project_code\n  for update",
    );
    const assignmentLockIndex = body.indexOf(
      "from public.project_assignments\n  where project_id = v_project_id",
    );

    expect(projectLockIndex).toBeGreaterThan(-1);
    expect(assignmentLockIndex).toBeGreaterThan(-1);
    expect(
      body.slice(assignmentLockIndex, assignmentLockIndex + 200),
    ).toContain("for update");
  });

  it("transfer_project_manager fecha a atribuição anterior por UPDATE (nunca DELETE), preservando o histórico", () => {
    const start = sql.indexOf(
      "create function public.transfer_project_manager(",
    );
    const body = sql.slice(start);

    expect(body).toContain("update public.project_assignments");
    expect(body).toContain("set unassigned_at = now(), is_current = false");
    expect(body).not.toMatch(/delete from public\.project_assignments/);
  });

  it("transfer_project_manager grava evento de auditoria com gestor anterior e novo", () => {
    const start = sql.indexOf(
      "create function public.transfer_project_manager(",
    );
    const body = sql.slice(start);

    expect(body).toContain("insert into public.audit_logs");
    expect(body).toContain("'project_assigned'");
    expect(body).toContain("'project_transferred'");
    expect(body).toContain("previous_value");
    expect(body).toContain("new_value");
  });

  it("pede reload do schema cache do PostgREST ao final", () => {
    expect(sql).toContain("notify pgrst, 'reload schema'");
  });
});

describe("USAGE no schema private concedido a authenticated (bug real corrigido nesta sessão)", () => {
  const sql = schemaUsageSql();

  it("concede USAGE apenas a authenticated, nunca a public/anon", () => {
    expect(sql).toContain("grant usage on schema private to authenticated");
    expect(sql).not.toMatch(/grant usage on schema private to (public|anon)/);
  });
});

describe("prevent_code_update — bug real de campo genérico em trigger compartilhado, corrigido nesta sessão", () => {
  it("separa a checagem por tabela em blocos IF aninhados, não numa única expressão AND", () => {
    const sql = codeUpdateFixSql();
    // Só o corpo da função recriada — o cabeçalho da migration cita o
    // padrão com bug como documentação do que foi corrigido, então a
    // asserção de "não contém mais" precisa olhar só para o código real.
    const body = sql.slice(
      sql.indexOf("create or replace function prevent_code_update()"),
    );

    expect(body).toContain("if TG_TABLE_NAME = 'manager_profiles' then");
    expect(body).toContain("if TG_TABLE_NAME = 'projects' then");
    // A versão com bug combinava tudo numa condição só — não deve voltar
    // ao *código*, mesmo que o comentário acima a cite como histórico.
    expect(body).not.toMatch(
      /TG_TABLE_NAME = 'manager_profiles' and NEW\.manager_code/,
    );
  });

  it("preserva o OID da função (create or replace, não drop/create)", () => {
    const sql = codeUpdateFixSql();
    expect(sql).toContain("create or replace function prevent_code_update()");
  });

  it("a versão final também fixa search_path (migration seguinte)", () => {
    const sql = searchPathFixSql();
    expect(sql).toContain("create or replace function prevent_code_update()");
    expect(sql).toContain("set search_path = ''");
  });
});

describe("nenhum segredo nas migrations novas do Dia 5, Sessão 3", () => {
  const SECRET_LIKE_PATTERNS = [
    /password\s*[:=]\s*['"][^'"]+['"]/i,
    /secret\s*[:=]\s*['"][^'"]+['"]/i,
    /api[_-]?key\s*[:=]\s*['"][^'"]+['"]/i,
    /access[_-]?token\s*[:=]\s*['"][^'"]+['"]/i,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /sk-[a-zA-Z0-9]{16,}/,
    /eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/, // formato de JWT
  ];

  const allSql = [
    workflowSql(),
    schemaUsageSql(),
    codeUpdateFixSql(),
    searchPathFixSql(),
  ].join("\n");

  it.each(SECRET_LIKE_PATTERNS.map((p) => [p.toString(), p] as const))(
    "não contém o padrão suspeito %s",
    (_label, pattern) => {
      expect(allSql).not.toMatch(pattern);
    },
  );
});
