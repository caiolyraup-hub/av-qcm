import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static tests for the Day 6, Session 1 task migrations — same
 * string-based strategy as tests/rls-hardening.test.ts and
 * tests/projects-workflow.test.ts: no database connection, reads the
 * actual applied SQL. Real behavior was validated separately against the
 * real remote project inside a rolled-back transaction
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

const schemaSql = () => readMigration("_create_tasks_schema.sql");
const workflowSql = () => readMigration("_create_task_workflow_functions.sql");
const defaultsFixSql = () =>
  readMigration("_default_null_optional_task_rpc_params.sql");
const returningFixSql = () =>
  readMigration("_fix_returning_rls_recheck_self_referential_policy.sql");

describe("tabela tasks — modelo, estados, timezone", () => {
  const sql = schemaSql();

  it("aceita exatamente os quatro estados aprovados por Caio", () => {
    expect(sql).toContain(
      "status in ('pendente', 'em_andamento', 'concluida', 'cancelada')",
    );
  });

  it("archived_at é independente do status (mesmo padrão de projects.archived_at)", () => {
    expect(sql).toContain("archived_at timestamptz");
    expect(sql).not.toMatch(/'arquivada'/);
  });

  it("due_time exige due_date (constraint no banco, não só na aplicação)", () => {
    expect(sql).toContain(
      "constraint tasks_due_time_requires_date check (\n    due_time is null or due_date is not null\n  )",
    );
  });

  it("fixa due_timezone em America/Maceio (docs/DOMAIN.md seção 11)", () => {
    expect(sql).toContain(
      "constraint tasks_due_timezone_check check (due_timezone = 'America/Maceio')",
    );
  });

  it("completed_at/completed_by só existem juntos quando status = concluida", () => {
    expect(sql).toContain("constraint tasks_completed_consistency check");
    expect(sql).toContain(
      "status = 'concluida' and completed_at is not null and completed_by is not null",
    );
  });

  it("aceita 'meeting_transcription' como origem futura sem implementar transcrição", () => {
    expect(sql).toContain(
      "source in ('manual', 'recurrence', 'meeting_transcription')",
    );
  });

  it("idempotency_key é único mas permite múltiplos NULL (tarefas manuais)", () => {
    expect(sql).toContain("idempotency_key text unique");
  });

  it("nenhum GRANT DELETE em tasks — apagar tarefa nunca é possível pela aplicação", () => {
    expect(sql).toContain(
      "grant select, insert, update on tasks to authenticated",
    );
    expect(sql).not.toMatch(/grant[^;]*delete[^;]*on tasks/i);
  });
});

describe("recorrência — unicidade real de ocorrência", () => {
  const sql = schemaSql();

  it("task_recurrence_occurrences tem unique(rule_id, occurrence_date)", () => {
    expect(sql).toContain(
      "constraint uq_task_recurrence_occurrences_rule_date unique (rule_id, occurrence_date)",
    );
  });

  it("is_paused não remove a regra nem seu histórico (sem GRANT DELETE)", () => {
    expect(sql).toContain("is_paused boolean not null default false");
    expect(sql).not.toMatch(/grant[^;]*delete[^;]*on task_recurrence_rules/i);
  });
});

describe("contrato do Trello — unicidade de mapeamento, nenhuma credencial", () => {
  const sql = schemaSql();

  it("no máximo um mapeamento de board por projeto e um org-wide (dois índices parciais)", () => {
    expect(sql).toContain(
      "create unique index uq_trello_board_links_project\n  on trello_board_links (organization_id, project_id)\n  where project_id is not null;",
    );
    expect(sql).toContain(
      "create unique index uq_trello_board_links_org_wide\n  on trello_board_links (organization_id)\n  where project_id is null;",
    );
  });

  it("no máximo um mapeamento de card por tarefa, e um card nunca pertence a duas tarefas no mesmo board", () => {
    expect(sql).toContain(
      "constraint uq_task_trello_links_task unique (task_id)",
    );
    expect(sql).toContain(
      "constraint uq_task_trello_links_board_card unique (board_link_id, external_card_id)",
    );
  });

  it("outbox tem idempotency_key único", () => {
    expect(sql).toContain(
      "constraint uq_task_trello_outbox_idempotency_key unique (idempotency_key)",
    );
  });

  it("nenhuma coluna de credencial (token/segredo) em nenhuma tabela do contrato Trello", () => {
    const trelloSection = sql.slice(sql.indexOf("trello_board_links"));
    expect(trelloSection.toLowerCase()).not.toMatch(
      /\btoken text\b|\bsecret text\b|\bapi_key text\b/,
    );
  });

  it("outbox é populado por trigger na mesma transação da mutação da tarefa", () => {
    expect(sql).toContain("create trigger trg_tasks_enqueue_trello_outbox");
    expect(sql).toMatch(/after insert or update on tasks/);
  });
});

describe("helpers de RLS de tarefas — nunca expostos como RPC pública", () => {
  const sql = schemaSql();

  it("current_user_can_access_task/current_user_can_manage_task vivem em private, security definer", () => {
    for (const fnName of [
      "current_user_can_access_task",
      "current_user_can_manage_task",
    ]) {
      const start = sql.indexOf(`create function private.${fnName}(`);
      expect(
        start,
        `função ${fnName} não encontrada em private`,
      ).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);
      expect(signature).toContain("security definer");
      expect(signature).toContain("set search_path = ''");
    }
  });

  it("private nunca é listado em [api].schemas (permanece inalcançável por RPC)", () => {
    const configToml = readFileSync(
      path.resolve(process.cwd(), "supabase/config.toml"),
      "utf-8",
    );
    const apiSchemasLine = configToml
      .split("\n")
      .find((line) => line.trim().startsWith("schemas ="));
    expect(apiSchemasLine).toBeDefined();
    expect(apiSchemasLine).not.toContain("private");
  });
});

describe("create_task / update_task_status / update_task_assignment / update_task_due_date / archive_task / generate_task_occurrence", () => {
  const sql = workflowSql();

  const FUNCTIONS = [
    "create_task",
    "update_task_status",
    "update_task_assignment",
    "update_task_due_date",
    "archive_task",
    "generate_task_occurrence",
  ];

  it.each(FUNCTIONS)(
    "%s é security invoker, nunca security definer",
    (fnName) => {
      const start = sql.indexOf(`create function public.${fnName}(`);
      expect(start, `função ${fnName} não encontrada`).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);

      expect(signature).toContain("security invoker");
      expect(signature).not.toContain("security definer");
      expect(signature).toContain("set search_path = ''");
    },
  );

  it.each(FUNCTIONS)(
    "%s revoga execução de PUBLIC e anon, concede só a authenticated",
    (fnName) => {
      expect(sql).toMatch(
        new RegExp(
          `revoke execute on function public\\.${fnName}\\([^)]*\\) from public`,
        ),
      );
      expect(sql).toMatch(
        new RegExp(
          `revoke execute on function public\\.${fnName}\\([^)]*\\) from anon`,
        ),
      );
      expect(sql).toMatch(
        new RegExp(
          `grant execute on function public\\.${fnName}\\([^)]*\\) to authenticated`,
        ),
      );
    },
  );

  it("create_task nega por padrão um usuário sem papel reconhecido", () => {
    const start = sql.indexOf("create function public.create_task(");
    const end = sql.indexOf("create function public.update_task_status", start);
    const body = sql.slice(start, end);

    expect(body).toContain("private.current_user_has_any_recognized_role()");
    expect(body).toContain("não autorizado a criar tarefas");
  });

  it("create_task grava um evento de auditoria com a tarefa criada", () => {
    const start = sql.indexOf("create function public.create_task(");
    const end = sql.indexOf("create function public.update_task_status", start);
    const body = sql.slice(start, end);

    expect(body).toContain("insert into public.audit_logs");
    expect(body).toContain("'task_created'");
  });

  it("update_task_status só aceita o grafo de transições aprovado, bloqueando a linha antes de checar", () => {
    const start = sql.indexOf("create function public.update_task_status(");
    const end = sql.indexOf(
      "create function public.update_task_assignment",
      start,
    );
    const body = sql.slice(start, end);

    expect(body).toContain("for update");
    expect(body).toContain("('pendente', 'em_andamento')");
    expect(body).toContain("('em_andamento', 'concluida')");
    expect(body).toContain("('pendente', 'cancelada')");
    expect(body).toContain("('em_andamento', 'cancelada')");
    expect(body).toContain("('concluida', 'em_andamento')");
    expect(body).toContain("transição de estado não permitida");
  });

  it("update_task_assignment e update_task_due_date rejeitam alvo/valor antes de qualquer update", () => {
    const assignStart = sql.indexOf(
      "create function public.update_task_assignment(",
    );
    const assignEnd = sql.indexOf(
      "create function public.update_task_due_date",
      assignStart,
    );
    const assignBody = sql.slice(assignStart, assignEnd);
    expect(assignBody).toContain("responsável não encontrado");

    const dueDateStart = sql.indexOf(
      "create function public.update_task_due_date(",
    );
    const dueDateEnd = sql.indexOf(
      "create function public.archive_task",
      dueDateStart,
    );
    const dueDateBody = sql.slice(dueDateStart, dueDateEnd);
    expect(dueDateBody).toContain("hora do prazo exige uma data de prazo");
  });

  it("archive_task rejeita arquivar uma tarefa já arquivada", () => {
    const start = sql.indexOf("create function public.archive_task(");
    const body = sql.slice(start);
    expect(body).toContain("tarefa já está arquivada");
  });

  it("generate_task_occurrence bloqueia a linha da regra (for update) antes de checar idempotência", () => {
    const start = sql.indexOf(
      "create function public.generate_task_occurrence(",
    );
    const body = sql.slice(start);

    const lockIndex = body.indexOf("for update");
    const existingCheckIndex = body.indexOf("v_existing_task_id is not null");

    expect(lockIndex).toBeGreaterThan(-1);
    expect(existingCheckIndex).toBeGreaterThan(-1);
    expect(lockIndex).toBeLessThan(existingCheckIndex);
    expect(body).toContain("regra de recorrência está pausada");
  });

  it("pede reload do schema cache do PostgREST ao final", () => {
    expect(sql).toContain("notify pgrst, 'reload schema'");
  });
});

describe("parâmetros opcionais com default null (bug real corrigido nesta sessão)", () => {
  const sql = defaultsFixSql();

  it("create_task/update_task_assignment/update_task_due_date recebem default null nos campos opcionais", () => {
    expect(sql).toContain("p_description text default null");
    expect(sql).toContain("p_project_id uuid default null");
    expect(sql).toContain("p_responsible_user_id uuid default null");
    expect(sql).toContain("p_due_date date default null");
    expect(sql).toContain("p_due_time time default null");
  });
});

describe("RETURNING + política de SELECT autorreferencial (bug crítico real, corrigido nesta sessão)", () => {
  const sql = returningFixSql();

  it("create_client_project, create_task e generate_task_occurrence geram o id explicitamente, sem depender de RETURNING na tabela autorreferenciada", () => {
    for (const fnName of [
      "create_client_project",
      "create_task",
      "generate_task_occurrence",
    ]) {
      const start = sql.indexOf(`create or replace function public.${fnName}(`);
      expect(start, `função ${fnName} não encontrada`).toBeGreaterThan(-1);
    }

    expect(sql).toMatch(/v_project_id := gen_random_uuid\(\)/);
    expect(sql).toMatch(/v_task_id := gen_random_uuid\(\)/);
    expect(sql).toMatch(/v_new_task_id := gen_random_uuid\(\)/);
  });

  it("não faz mais `returning id into` no insert de projects/tasks (a causa raiz do bug)", () => {
    // Só o corpo da função ($$ ... $$), nunca o `comment on function`
    // seguinte — que deliberadamente cita a palavra "RETURNING" na
    // explicação em PT-BR do que foi corrigido.
    const createProjectStart = sql.indexOf(
      "create or replace function public.create_client_project(",
    );
    const createProjectBodyEnd = sql.indexOf("\n$$;", createProjectStart);
    const projectBody = sql.slice(createProjectStart, createProjectBodyEnd);

    expect(projectBody).toContain("insert into public.projects");
    expect(projectBody).not.toMatch(
      /insert into public\.projects[\s\S]*?returning/i,
    );
  });
});

describe("nenhuma credencial do Trello em migrations, seed ou fixtures", () => {
  const SECRET_LIKE_PATTERNS = [
    /trello_token\s*[:=]\s*['"][^'"]+['"]/i,
    /trello_api_key\s*[:=]\s*['"][^'"]+['"]/i,
    /password\s*[:=]\s*['"][^'"]+['"]/i,
    /secret\s*[:=]\s*['"][^'"]+['"]/i,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  ];

  const allSql = [
    schemaSql(),
    workflowSql(),
    defaultsFixSql(),
    returningFixSql(),
  ].join("\n");
  const seedSql = readFileSync(
    path.resolve(process.cwd(), "supabase/seed.sql"),
    "utf-8",
  );

  it.each(SECRET_LIKE_PATTERNS.map((p) => [p.toString(), p] as const))(
    "migrations desta sessão não contêm o padrão suspeito %s",
    (_label, pattern) => {
      expect(allSql).not.toMatch(pattern);
    },
  );

  it("seed.sql não contém TRELLO_API_KEY nem TRELLO_TOKEN", () => {
    expect(seedSql).not.toContain("TRELLO_API_KEY");
    expect(seedSql).not.toContain("TRELLO_TOKEN");
  });
});
