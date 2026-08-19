import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT, "supabase/migrations");

function readMigration(suffix: string): string {
  const file = readdirSync(MIGRATIONS_DIR).find((name) =>
    name.endsWith(suffix),
  );
  if (!file) throw new Error(`Migration não encontrada: ${suffix}`);
  return readFileSync(path.join(MIGRATIONS_DIR, file), "utf-8");
}

const sql = readMigration("_add_google_forms_onboarding.sql");

describe("migration de mapeamento de Google Forms de onboarding", () => {
  it("nunca contém um segredo/token real (só nomes de coluna e comentários)", () => {
    expect(sql).not.toMatch(/GOCSPX-/);
    expect(sql).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
  });

  it("nunca guarda resposta, e-mail de respondente, token, chave ou segredo — só metadados operacionais", () => {
    for (const forbidden of [
      "access_token",
      "refresh_token",
      "client_secret",
      "encryption_key",
      "respondent_email",
      "response_data",
    ]) {
      expect(sql.toLowerCase()).not.toContain(forbidden);
    }
  });

  it("RLS habilitada nas duas tabelas, sem política de delete", () => {
    for (const table of ["google_forms", "google_form_items"]) {
      expect(sql).toContain(
        `alter table public.${table} enable row level security`,
      );
      expect(sql).not.toMatch(
        new RegExp(
          `create policy[^;]*for delete[^;]*on public\\.${table}`,
          "i",
        ),
      );
    }
  });

  it("select exige owner ou administrator; insert/update exigem só owner, nas duas tabelas", () => {
    for (const table of ["google_forms", "google_form_items"]) {
      const selectStart = sql.indexOf(`${table}_select_owner_or_admin`);
      const selectEnd = sql.indexOf(";", selectStart);
      expect(sql.slice(selectStart, selectEnd)).toContain(
        "private.current_user_is_owner_or_admin()",
      );

      for (const suffix of ["insert_owner", "update_owner"]) {
        const start = sql.indexOf(`${table}_${suffix}`);
        const withCheckStart = sql.indexOf("with check", start);
        const end = sql.indexOf(";", withCheckStart);
        const policy = sql.slice(start, end + 1);
        expect(policy).toContain("private.current_user_is_owner()");
        expect(policy).not.toContain("current_user_is_owner_or_admin");
      }
    }
  });

  it("toda política é escopada por organization_id", () => {
    const matches =
      sql.match(/organization_id = private\.current_organization_id\(\)/g) ??
      [];
    expect(matches.length).toBeGreaterThanOrEqual(6);
  });

  it("no máximo um formulário de onboarding por projeto (índice único não parcial)", () => {
    expect(sql).toContain(
      "create unique index uq_google_forms_project_kind on public.google_forms (project_id, form_kind)",
    );
  });

  it("external_form_id, external_drive_file_id, marcador e operation_id são únicos", () => {
    expect(sql).toContain(
      "create unique index uq_google_forms_external_form_id",
    );
    expect(sql).toContain("where external_form_id is not null");
    expect(sql).toContain(
      "create unique index uq_google_forms_external_drive_file_id",
    );
    expect(sql).toContain("where external_drive_file_id is not null");
    expect(sql).toContain("create unique index uq_google_forms_marker");
    expect(sql).toContain("create unique index uq_google_forms_operation_id");
    expect(sql).toContain("where operation_id is not null");
  });

  it("item do template é único por formulário (chave interna, nunca o título visível)", () => {
    expect(sql).toContain(
      "constraint google_form_items_unique_key_per_form unique (google_form_mapping_id, item_key)",
    );
  });

  it("índices em todas as chaves estrangeiras relevantes", () => {
    for (const index of [
      "idx_google_forms_organization_id",
      "idx_google_forms_project_id",
      "idx_google_forms_google_connection_id",
      "idx_google_forms_destination_folder_mapping_id",
      "idx_google_form_items_organization_id",
      "idx_google_form_items_google_form_mapping_id",
    ]) {
      expect(sql).toContain(`create index ${index}`);
    }
  });

  it("reserve_google_form nunca insere uma segunda linha para o mesmo projeto — sempre reutiliza/retoma", () => {
    const start = sql.indexOf("create function public.reserve_google_form");
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("for update");
    expect(body).toContain("if v_row.id is not null then");
    expect(body).toMatch(
      /if v_row\.provisioning_state = 'active_unpublished' then/,
    );
  });

  it("reserve valida que conexão, projeto e pasta de destino pertencem à organização de quem chama (correção de cross-org do Drive aplicada desde o início)", () => {
    const start = sql.indexOf("create function public.reserve_google_form");
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("gc.organization_id = v_org_id");
    expect(body).toContain("p.organization_id = v_org_id");
    expect(body).toContain("f.organization_id = v_org_id");
  });

  it("reserve exige que a pasta de destino seja kind=onboarding e já esteja active", () => {
    const start = sql.indexOf("create function public.reserve_google_form");
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("f.folder_kind = 'onboarding'");
    expect(body).toContain("f.provisioning_state = 'active'");
  });

  it("reserve rejeita uma reserva concorrente com lease ainda válido de outra operação", () => {
    const start = sql.indexOf("create function public.reserve_google_form");
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("já está em andamento por outra operação");
    expect(body).toContain("reservation_expires_at > now()");
  });

  it("reserve bloqueia automação sobre um mapeamento ambíguo ou com diferença detectada", () => {
    const start = sql.indexOf("create function public.reserve_google_form");
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("'ambiguous', 'drifted'");
  });

  it("transition_google_form_state só aceita a mesma operação que reservou (operation_id)", () => {
    const start = sql.indexOf(
      "create function public.transition_google_form_state",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("is distinct from p_operation_id");
  });

  it("transition grava auditoria só em transição terminal, sem segredo no new_value", () => {
    const start = sql.indexOf(
      "create function public.transition_google_form_state",
    );
    const end =
      sql.indexOf("create function", start + 10) > -1
        ? sql.indexOf("create function", start + 10)
        : sql.length;
    const body = sql.slice(start, end);
    expect(body).toContain("insert into public.audit_logs");
    expect(body).not.toMatch(/new_value[\s\S]*token/i);
  });

  it("record_google_form_verification nunca faz I/O de rede — só grava o que já foi observado", () => {
    const start = sql.indexOf(
      "create function public.record_google_form_verification",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).not.toMatch(/http|fetch|googleapis/i);
  });

  it("upsert_google_form_item_mapping nunca identifica um item só pelo título — usa upsert por (form, item_key)", () => {
    const start = sql.indexOf(
      "create function public.upsert_google_form_item_mapping",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("on conflict (google_form_mapping_id, item_key)");
  });

  it("toda função pública é security invoker com search_path travado, sem GRANT ALL, sem GRANT a anon", () => {
    for (const fnName of [
      "reserve_google_form",
      "transition_google_form_state",
      "record_google_form_verification",
      "upsert_google_form_item_mapping",
    ]) {
      const start = sql.indexOf(`create function public.${fnName}`);
      expect(start, `${fnName} não encontrada`).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);
      expect(signature).toContain("security invoker");
      expect(signature).toContain("set search_path = ''");
    }
    expect(sql).not.toMatch(/grant\s+all/i);
    expect(sql).not.toMatch(/grant[^;]*to\s+anon/i);
  });

  it("toda função de gestão exige private.require_google_owner() (owner-only, mesmo modelo do Drive)", () => {
    for (const fnName of [
      "reserve_google_form",
      "transition_google_form_state",
      "record_google_form_verification",
      "upsert_google_form_item_mapping",
    ]) {
      const start = sql.indexOf(`create function public.${fnName}`);
      const end = sql.indexOf("$$;", start);
      const body = sql.slice(start, end);
      expect(body).toContain("private.require_google_owner()");
    }
  });

  it("recarrega o cache de schema do PostgREST ao final", () => {
    expect(sql.trim().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
});
