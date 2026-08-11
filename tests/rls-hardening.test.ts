import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Testes estáticos do Dia 5, Sessão 2 (endurecimento de autorização) —
 * mesma estratégia de tests/rls.test.ts: leitura de string sobre o SQL
 * das migrations novas, sem conexão com banco. Comportamento real
 * (RLS/triggers de fato bloqueando um papel) foi validado à parte contra
 * o Postgres remoto real, com claims de JWT simuladas dentro de uma
 * transação revertida (scripts/rls-persona-check.sql) — não repetido
 * aqui, que não tem acesso a rede/banco.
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

const moveFunctionsSql = () =>
  readMigration("_move_privileged_functions_to_private_schema.sql");
const codeAllocationSql = () =>
  readMigration("_harden_code_allocation_boundary.sql");
const auditActorSql = () =>
  readMigration("_require_authenticated_actor_on_audit_logs.sql");
const ownerInvariantsSql = () =>
  readMigration("_protect_owner_role_invariants.sql");
const appUsersDirectorySql = () =>
  readMigration("_restrict_app_users_directory_to_role_holders.sql");
const fkIndexesSql = () =>
  readMigration("_add_missing_foreign_key_indexes.sql");

describe("funções privilegiadas movidas para schema não exposto", () => {
  const sql = moveFunctionsSql();

  it("cria o schema private", () => {
    expect(sql).toMatch(/create schema if not exists private/);
  });

  it("não concede privilégio de schema a public/anon/authenticated por padrão", () => {
    expect(sql).toMatch(/revoke all on schema private from public/);
  });

  const MOVED_FUNCTIONS = [
    "current_app_user_id",
    "current_organization_id",
    "current_user_has_role",
    "current_user_is_owner",
    "current_user_is_admin",
    "current_user_is_owner_or_admin",
    "current_user_can_access_project",
    "current_user_can_manage_project",
    "prevent_salesperson_project_field_changes",
  ];

  it.each(MOVED_FUNCTIONS)("move %s de public para private", (fnName) => {
    expect(sql).toMatch(
      new RegExp(
        `alter function public\\.${fnName}\\([^)]*\\) set schema private`,
      ),
    );
  });

  it("mantém search_path fixo vazio nas funções recriadas com referências internas corrigidas", () => {
    const recreated = [
      "current_user_is_owner",
      "current_user_is_admin",
      "current_user_is_owner_or_admin",
      "current_user_can_access_project",
      "current_user_can_manage_project",
      "prevent_salesperson_project_field_changes",
    ];

    for (const fnName of recreated) {
      const start = sql.indexOf(`create or replace function private.${fnName}`);
      expect(
        start,
        `função ${fnName} deveria ser recriada em private`,
      ).toBeGreaterThan(-1);

      const end = sql.indexOf("$$;", start);
      const body = sql.slice(start, end);

      expect(body).toMatch(/set search_path = ''/);
      // Nenhuma chamada interna a outra função auxiliar deve continuar
      // apontando para o schema antigo — essa exata omissão quebrou a
      // migration na primeira tentativa (erro real contra o projeto
      // remoto: "function current_organization_id() does not exist"),
      // corrigido antes de aplicar.
      expect(body).not.toMatch(
        /public\.current_(app_user_id|organization_id|user_is_owner\(\)|user_is_admin\(\)|user_is_owner_or_admin\(\)|user_has_role|user_can_access_project)/,
      );
    }
  });

  it("pede reload do schema cache do PostgREST ao final", () => {
    expect(sql).toContain("notify pgrst, 'reload schema'");
  });
});

describe("alocação de código de gestor/projeto fora do DEFAULT da coluna", () => {
  const sql = codeAllocationSql();

  it("move next_manager_code/next_project_code para private", () => {
    expect(sql).toMatch(
      /alter function public\.next_manager_code\(\) set schema private/,
    );
    expect(sql).toMatch(
      /alter function public\.next_project_code\(\) set schema private/,
    );
  });

  it("remove o DEFAULT baseado em função das colunas de código", () => {
    expect(sql).toContain(
      "alter table manager_profiles alter column manager_code drop default",
    );
    expect(sql).toContain(
      "alter table projects alter column project_code drop default",
    );
  });

  it("cria um trigger BEFORE INSERT de alocação de código para cada tabela", () => {
    expect(sql).toContain("create trigger trg_manager_profiles_assign_code");
    expect(sql).toMatch(/before insert on manager_profiles/);
    expect(sql).toContain("create trigger trg_projects_assign_code");
    expect(sql).toMatch(/before insert on projects/);
  });

  it("os triggers de alocação de código são security invoker, não security definer", () => {
    for (const fnName of ["assign_manager_code", "assign_project_code"]) {
      const start = sql.indexOf(`create function private.${fnName}`);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);

      // A primeira versão usava `security definer`, o que fazia
      // current_user virar o dono da função (postgres) dentro do corpo,
      // tornando o teste de bypass sempre verdadeiro para qualquer
      // chamador — bug real, pego pelo teste de persona contra o banco
      // remoto antes de aplicar. Nunca deve voltar a ser security
      // definer sem revisar esse raciocínio de novo.
      expect(signature).not.toMatch(/security definer/);
    }
  });

  it("rejeita um manager_code/project_code informado explicitamente no insert", () => {
    expect(sql).toMatch(
      /NEW\.manager_code is not null then\s*\n\s*raise exception/,
    );
    expect(sql).toMatch(
      /NEW\.project_code is not null then\s*\n\s*raise exception/,
    );
  });

  it("verifica autorização antes de chamar next_manager_code/next_project_code (nunca depois)", () => {
    for (const [fnName, nextFn] of [
      ["assign_manager_code", "next_manager_code"],
      ["assign_project_code", "next_project_code"],
    ]) {
      const start = sql.indexOf(`create function private.${fnName}`);
      const end = sql.indexOf(`create trigger`, start);
      const body = sql.slice(start, end);

      const authCheckIndex = body.indexOf("raise exception 'não autorizado");
      const nextCallIndex = body.indexOf(`private.${nextFn}()`);

      expect(authCheckIndex).toBeGreaterThan(-1);
      expect(nextCallIndex).toBeGreaterThan(-1);
      expect(authCheckIndex).toBeLessThan(nextCallIndex);
    }
  });

  it("permite bypass apenas para papéis com rolbypassrls (postgres/service_role), nunca por nome fixo", () => {
    expect(sql).toMatch(
      /pg_catalog\.pg_roles where rolname = current_user and rolbypassrls/,
    );
    expect(sql).not.toMatch(/current_user = 'postgres'/);
    expect(sql).not.toMatch(/current_user = 'service_role'/);
  });
});

describe("audit_logs exige ator autenticado real, nunca nulo", () => {
  const sql = auditActorSql();

  const start = sql.indexOf("create policy audit_logs_insert_scoped");
  const end = sql.indexOf(";", sql.indexOf("with check", start));
  const policyBody = sql.slice(start, end);

  it("recria a policy de insert sem a alternativa de ator nulo", () => {
    expect(sql).toContain("drop policy audit_logs_insert_scoped on audit_logs");
    expect(policyBody).not.toMatch(/actor_user_id is null/);
  });

  it("exige actor_user_id igual à identidade autenticada atual", () => {
    expect(policyBody).toMatch(
      /actor_user_id = private\.current_app_user_id\(\)/,
    );
    expect(policyBody).toMatch(
      /organization_id = private\.current_organization_id\(\)/,
    );
  });
});

describe("invariantes de proprietário aplicadas no banco", () => {
  const sql = ownerInvariantsSql();

  it("cria os dois triggers de proteção do papel owner", () => {
    expect(sql).toContain("create trigger trg_user_roles_protect_owner");
    expect(sql).toMatch(/before insert or delete on user_roles/);
    expect(sql).toContain("create trigger trg_app_users_protect_sole_owner");
    expect(sql).toMatch(/before update on app_users/);
  });

  it("os triggers de guarda são security invoker (mesmo raciocínio da alocação de código)", () => {
    for (const fnName of [
      "guard_owner_role_change",
      "guard_sole_owner_lockout",
    ]) {
      const start = sql.indexOf(`create function private.${fnName}`);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);

      expect(signature).not.toMatch(/security definer/);
    }
  });

  it("só quem já é owner pode conceder/remover o papel owner", () => {
    expect(sql).toMatch(/not private\.current_user_is_owner\(\) then/);
    expect(sql).toContain(
      "somente um proprietário pode conceder ou remover o papel owner",
    );
  });

  it("impede que a organização fique com zero proprietários ativos, por duas vias", () => {
    expect(sql).toContain("private.count_active_owners");
    expect(sql).toContain(
      "a organização não pode ficar sem nenhum proprietário",
    );
    expect(sql).toContain(
      "o único proprietário da organização não pode ser desativado nem ter a identidade de autenticação alterada",
    );
  });

  it("não hardcoda um e-mail, UUID ou role admin — só o código 'owner' do catálogo de papéis", () => {
    expect(sql).not.toMatch(/caiolyra/i);
    expect(sql).not.toMatch(/@qcm/i);
    expect(sql).not.toMatch(
      /'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'/i,
    );
  });

  it("audita mudança de papel owner por um caminho interno estreito, não um endpoint genérico de evento de sistema", () => {
    expect(sql).toContain("create trigger trg_user_roles_log_owner_change");
    expect(sql).toMatch(/after insert or delete on user_roles/);
    expect(sql).toMatch(/v_role_code is distinct from 'owner' then/);
  });
});

describe("diretório de app_users restrito a quem tem papel reconhecido", () => {
  const sql = appUsersDirectorySql();

  it("recria a policy de select same-org", () => {
    expect(sql).toContain("drop policy app_users_select_same_org on app_users");
    expect(sql).toContain("create policy app_users_select_same_org");
  });

  it("sempre permite autoleitura, independente de papel", () => {
    const start = sql.indexOf("create policy app_users_select_same_org");
    const end = sql.indexOf(");", start);
    const policy = sql.slice(start, end);

    expect(policy).toMatch(/id = private\.current_app_user_id\(\)/);
  });

  it("restante do diretório exige pelo menos um papel reconhecido, negando por padrão um papel desconhecido", () => {
    expect(sql).toContain("private.current_user_has_any_recognized_role");

    const start = sql.indexOf(
      "create function private.current_user_has_any_recognized_role",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);

    for (const role of [
      "owner",
      "administrator",
      "salesperson",
      "manager",
      "operational",
    ]) {
      expect(body).toContain(`'${role}'`);
    }
  });

  it("o helper de papel reconhecido é security definer para não recursar via user_roles/app_users", () => {
    const start = sql.indexOf(
      "create function private.current_user_has_any_recognized_role",
    );
    const end = sql.indexOf("as $$", start);
    const signature = sql.slice(start, end);

    expect(signature).toMatch(/security definer/);
  });
});

describe("índices de chave estrangeira ausentes", () => {
  const sql = fkIndexesSql();

  const EXPECTED_INDEXES = [
    "idx_audit_logs_related_user_id",
    "idx_onboarding_records_confirmed_by",
    "idx_project_assignments_assigned_by",
    "idx_projects_company_id",
    "idx_projects_decision_maker_id_company_id",
  ];

  it.each(EXPECTED_INDEXES)("cria o índice %s", (indexName) => {
    expect(sql).toContain(`create index ${indexName}`);
  });

  it("não cria um índice redundante isolado para decision_maker_id (coberto pelo prefixo do índice composto)", () => {
    expect(sql).not.toContain(
      "create index idx_projects_decision_maker_id on projects (decision_maker_id)",
    );
  });

  it("o índice composto cobre decision_maker_id como coluna mais à esquerda", () => {
    expect(sql).toContain(
      "create index idx_projects_decision_maker_id_company_id on projects (decision_maker_id, company_id)",
    );
  });
});

describe("nenhum segredo nas migrations novas do Dia 5, Sessão 2", () => {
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
    moveFunctionsSql(),
    codeAllocationSql(),
    auditActorSql(),
    ownerInvariantsSql(),
    appUsersDirectorySql(),
    fkIndexesSql(),
  ].join("\n");

  it.each(SECRET_LIKE_PATTERNS.map((p) => [p.toString(), p] as const))(
    "não contém o padrão suspeito %s",
    (_label, pattern) => {
      expect(allSql).not.toMatch(pattern);
    },
  );
});
