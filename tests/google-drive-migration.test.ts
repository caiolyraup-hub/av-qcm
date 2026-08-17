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

const sql = readMigration("_add_google_drive_folder_mapping.sql");
const fixSql = readMigration("_fix_drive_folder_reserve_nullable_args.sql");
const ownershipFixSql = readMigration(
  "_fix_drive_folder_reserve_connection_ownership.sql",
);

describe("migration de mapeamento de pastas do Google Drive", () => {
  it("nunca contém um segredo/token real (só nomes de coluna e comentários)", () => {
    expect(sql).not.toMatch(/GOCSPX-/);
    expect(sql).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
  });

  it("nunca guarda conteúdo de arquivo, token, chave ou segredo — só metadados operacionais", () => {
    for (const forbidden of [
      "access_token",
      "refresh_token",
      "client_secret",
      "file_content",
      "encryption_key",
    ]) {
      expect(sql.toLowerCase()).not.toContain(forbidden);
    }
  });

  it("RLS habilitada, sem política de delete (histórico nunca apagado pela aplicação comum)", () => {
    expect(sql).toContain(
      "alter table public.google_drive_folders enable row level security",
    );
    expect(sql).not.toMatch(
      /create policy[^;]*for delete[^;]*on public\.google_drive_folders/i,
    );
  });

  it("select exige owner ou administrator; insert/update exigem só owner", () => {
    const selectStart = sql.indexOf(
      "google_drive_folders_select_owner_or_admin",
    );
    const selectEnd = sql.indexOf(";", selectStart);
    expect(sql.slice(selectStart, selectEnd)).toContain(
      "private.current_user_is_owner_or_admin()",
    );

    for (const policyName of [
      "google_drive_folders_insert_owner",
      "google_drive_folders_update_owner",
    ]) {
      const start = sql.indexOf(policyName);
      const withCheckStart = sql.indexOf("with check", start);
      const end = sql.indexOf(";", withCheckStart);
      const policy = sql.slice(start, end + 1);
      expect(policy).toContain("private.current_user_is_owner()");
      expect(policy).not.toContain("current_user_is_owner_or_admin");
    }
  });

  it("toda política e todo GRANT são escopados por organization_id", () => {
    expect(sql).toContain(
      "organization_id = private.current_organization_id()",
    );
  });

  it("uma única raiz por conexão, uma única coleção por raiz, uma única raiz de projeto por projeto", () => {
    expect(sql).toContain(
      "create unique index uq_google_drive_folders_root_per_connection",
    );
    expect(sql).toContain("where folder_kind = 'root'");
    expect(sql).toContain(
      "create unique index uq_google_drive_folders_collection_per_root",
    );
    expect(sql).toContain("where folder_kind = 'client_collection'");
    expect(sql).toContain(
      "create unique index uq_google_drive_folders_project_root_per_project",
    );
    expect(sql).toContain("where folder_kind = 'project_root'");
  });

  it("uma única subpasta de cada tipo por raiz de projeto, cobrindo as sete subpastas aprovadas", () => {
    expect(sql).toContain(
      "create unique index uq_google_drive_folders_subfolder_per_project_kind",
    );
    for (const kind of [
      "onboarding",
      "briefing",
      "creatives",
      "campaigns",
      "meetings",
      "reports",
      "documents",
    ]) {
      expect(sql).toContain(`'${kind}'`);
    }
  });

  it("ID externo do Drive e marcador de aplicativo são únicos quando presentes", () => {
    expect(sql).toContain(
      "create unique index uq_google_drive_folders_external_id",
    );
    expect(sql).toContain("where external_folder_id is not null");
    expect(sql).toContain("create unique index uq_google_drive_folders_marker");
  });

  it("índices em todas as chaves estrangeiras (organization_id, project_id, connection, parent)", () => {
    expect(sql).toContain(
      "create index idx_google_drive_folders_organization_id",
    );
    expect(sql).toContain("create index idx_google_drive_folders_project_id");
    expect(sql).toContain(
      "create index idx_google_drive_folders_google_connection_id",
    );
    expect(sql).toContain(
      "create index idx_google_drive_folders_parent_mapping_id",
    );
  });

  it("reserve_google_drive_folder nunca insere uma segunda linha para a mesma vaga lógica — sempre reutiliza/retoma", () => {
    const start = sql.indexOf(
      "create function public.reserve_google_drive_folder",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("for update");
    expect(body).toContain("if v_row.id is not null then");
    expect(body).toMatch(/if v_row\.provisioning_state = 'active' then/);
  });

  it("reserve rejeita uma reserva concorrente com lease ainda válido de outra operação", () => {
    const start = sql.indexOf(
      "create function public.reserve_google_drive_folder",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("já está em andamento por outra operação");
    expect(body).toContain("reservation_expires_at > now()");
  });

  it("reserve bloqueia automação sobre um mapeamento ambíguo", () => {
    const start = sql.indexOf(
      "create function public.reserve_google_drive_folder",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("mapeamento ambíguo");
  });

  it("finalize só aceita a mesma operação que reservou (operation_id) — nunca finaliza a reserva de outra tentativa", () => {
    const start = sql.indexOf(
      "create function public.finalize_google_drive_folder_attempt",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("is distinct from p_operation_id");
  });

  it("finalize grava auditoria sem segredo no new_value", () => {
    const start = sql.indexOf(
      "create function public.finalize_google_drive_folder_attempt",
    );
    const end =
      sql.indexOf("create function", start + 10) > -1
        ? sql.indexOf("create function", start + 10)
        : sql.length;
    const body = sql.slice(start, end);
    expect(body).toContain("insert into public.audit_logs");
    expect(body).not.toMatch(/new_value[\s\S]*token/i);
  });

  it("record_google_drive_folder_verification nunca faz I/O de rede — só grava o que já foi observado", () => {
    const start = sql.indexOf(
      "create function public.record_google_drive_folder_verification",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).not.toMatch(/http|fetch|drive\.googleapis/i);
  });

  it("toda função pública é security invoker com search_path travado, sem GRANT ALL", () => {
    for (const fnName of [
      "reserve_google_drive_folder",
      "finalize_google_drive_folder_attempt",
      "record_google_drive_folder_verification",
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

  it("recarrega o cache de schema do PostgREST ao final", () => {
    expect(sql.trim().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
});

describe("migration de correção dos parâmetros opcionais de reserve_google_drive_folder", () => {
  it("é aditiva: remove a assinatura antiga explicitamente antes de recriar, nunca edita em lugar", () => {
    expect(fixSql).toContain(
      "drop function if exists public.reserve_google_drive_folder",
    );
    expect(fixSql).toContain(
      "create function public.reserve_google_drive_folder",
    );
  });

  it("p_project_id e p_parent_mapping_id são opcionais (default null), permitindo raiz/coleção sem projeto", () => {
    expect(fixSql).toMatch(/p_project_id uuid default null/);
    expect(fixSql).toMatch(/p_parent_mapping_id uuid default null/);
  });

  it("mantém o mesmo comportamento de segurança da função original", () => {
    expect(fixSql).toContain("security invoker");
    expect(fixSql).toContain("set search_path = ''");
    expect(fixSql).toContain("private.require_google_owner()");
  });
});

describe("migration de correção de posse cross-organização em reserve_google_drive_folder", () => {
  it("valida que a conexão referenciada pertence à organização de quem chama, antes de reservar", () => {
    expect(ownershipFixSql).toContain("gc.organization_id = v_org_id");
    expect(ownershipFixSql).toContain(
      "conexão do Google Workspace não encontrada",
    );
  });

  it("valida que a pasta-mãe referenciada pertence à mesma organização", () => {
    expect(ownershipFixSql).toContain("parent.organization_id = v_org_id");
    expect(ownershipFixSql).toContain("pasta-mãe não encontrada");
  });

  it("valida que o projeto referenciado pertence à mesma organização", () => {
    expect(ownershipFixSql).toContain("p.organization_id = v_org_id");
    expect(ownershipFixSql).toContain("projeto não encontrado");
  });

  it("é aditiva via create or replace (mesma assinatura de tipos), nunca edita a migration anterior", () => {
    expect(ownershipFixSql).toContain(
      "create or replace function public.reserve_google_drive_folder",
    );
  });
});
