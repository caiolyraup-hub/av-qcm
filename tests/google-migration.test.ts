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

const sql = readMigration("_add_google_workspace_connection.sql");
const wrapperSql = readMigration(
  "_add_google_connection_credentials_public_wrapper.sql",
);

describe("migration da conexão Google Workspace", () => {
  it("nunca contém um segredo/token/chave real (só nomes de coluna e comentários)", () => {
    expect(sql).not.toMatch(/GOCSPX-/);
    expect(sql).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
    expect(sql).not.toMatch(/1\/\/0[0-9A-Za-z_-]{20,}/);
  });

  it("armazena o refresh token só cifrado (ciphertext/iv/auth_tag em colunas separadas), nunca em texto puro", () => {
    expect(sql).toContain("encrypted_refresh_token text not null");
    expect(sql).toContain("iv text not null");
    expect(sql).toContain("auth_tag text not null");
    expect(sql).toContain("key_version integer not null");
    expect(sql).not.toMatch(/(?<!encrypted_)refresh_token\s+text/);
  });

  it("a tabela de credenciais fica em private, sem GRANT nenhum para authenticated/anon", () => {
    expect(sql).toContain("create table private.google_connection_credentials");
    expect(sql).toContain(
      "revoke all on table private.google_connection_credentials from public, anon, authenticated",
    );
  });

  it("RLS habilitada em ambas as tabelas", () => {
    expect(sql).toContain(
      "alter table public.google_connections enable row level security",
    );
    expect(sql).toContain(
      "alter table private.google_connection_credentials enable row level security",
    );
  });

  it("política de select exige owner OU administrator, sempre escopada por organização", () => {
    const selectPolicyStart = sql.indexOf(
      "google_connections_select_owner_or_admin",
    );
    const selectPolicyEnd = sql.indexOf(";", selectPolicyStart);
    const policy = sql.slice(selectPolicyStart, selectPolicyEnd);
    expect(policy).toContain("private.current_organization_id()");
    expect(policy).toContain("private.current_user_is_owner_or_admin()");
  });

  it("políticas de insert/update exigem só owner (mais estrito que select) — decisão explícita de Caio", () => {
    for (const policyName of [
      "google_connections_insert_owner",
      "google_connections_update_owner",
    ]) {
      const start = sql.indexOf(policyName);
      const end = sql.indexOf(
        ";",
        sql.indexOf("with check", start) > -1
          ? sql.indexOf("with check", start)
          : start + 400,
      );
      const policy = sql.slice(start, end + 1);
      expect(policy).toContain("private.current_user_is_owner()");
      expect(policy).not.toContain("current_user_is_owner_or_admin");
    }
  });

  it("nenhuma política de delete existe para google_connections (histórico nunca apagado pela aplicação comum)", () => {
    expect(sql).not.toMatch(
      /create policy[^;]*for delete[^;]*on public\.google_connections/i,
    );
  });

  it("uma única conexão ativa (não desconectada) por organização, via índice único parcial", () => {
    expect(sql).toContain(
      "create unique index uq_google_connections_active_per_org",
    );
    expect(sql).toContain("where status <> 'disconnected'");
  });

  it("private.require_google_owner só aceita owner, nunca administrator (diferente do Trello)", () => {
    const start = sql.indexOf("create function private.require_google_owner");
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("private.current_user_is_owner()");
    expect(body).not.toContain("current_user_is_owner_or_admin");
  });

  it("toda função pública chamável é security invoker, com search_path travado", () => {
    for (const fnName of [
      "upsert_google_connection",
      "record_google_verification",
      "disconnect_google_connection",
    ]) {
      const start = sql.indexOf(`create function public.${fnName}`);
      expect(start, `${fnName} não encontrada`).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);
      expect(signature).toContain("security invoker");
      expect(signature).toContain("set search_path = ''");
    }
  });

  it("as três funções privilegiadas do envelope são security definer (só elas tocam a tabela private)", () => {
    for (const fnName of [
      "upsert_google_credential_envelope",
      "get_google_credential_envelope",
      "clear_google_credential_envelope",
    ]) {
      const start = sql.indexOf(`create function private.${fnName}`);
      expect(start, `${fnName} não encontrada`).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);
      expect(signature).toContain("security definer");
      expect(signature).toContain("set search_path = ''");
    }
  });

  it("cada função privilegiada do envelope revalida owner + organização por conta própria (nunca confia no chamador)", () => {
    for (const fnName of [
      "upsert_google_credential_envelope",
      "get_google_credential_envelope",
      "clear_google_credential_envelope",
    ]) {
      const start = sql.indexOf(`create function private.${fnName}`);
      const end = sql.indexOf("$$;", start);
      const body = sql.slice(start, end);
      expect(body).toContain("private.current_user_is_owner()");
      expect(body).toContain("private.current_organization_id()");
    }
  });

  it("EXECUTE revogado de public/anon e concedido só a authenticated em todas as funções novas", () => {
    const revokedFromAnonCount = (
      sql.match(/revoke execute on function[^;]*from anon/g) ?? []
    ).length;
    const grantedToAuthenticatedCount = (
      sql.match(/grant execute on function[^;]*to authenticated/g) ?? []
    ).length;
    expect(revokedFromAnonCount).toBeGreaterThanOrEqual(6);
    expect(grantedToAuthenticatedCount).toBeGreaterThanOrEqual(6);
    expect(sql).not.toMatch(/grant\s+execute[^;]*to\s+anon/i);
    expect(sql).not.toMatch(/grant\s+execute[^;]*to\s+public/i);
  });

  it("nunca usa GRANT ALL em nenhuma tabela ou função", () => {
    expect(sql).not.toMatch(/grant\s+all/i);
  });

  it("cada RPC de mutação grava um evento em audit_logs na mesma transação, sem segredo no new_value", () => {
    for (const fnName of [
      "upsert_google_connection",
      "disconnect_google_connection",
      "record_google_verification",
    ]) {
      const start = sql.indexOf(`create function public.${fnName}`);
      const end =
        sql.indexOf(`create function`, start + 10) > -1
          ? sql.indexOf(`create function`, start + 10)
          : sql.length;
      const body = sql.slice(start, end);
      expect(body).toContain("insert into public.audit_logs");
      expect(body).not.toMatch(/new_value[\s\S]*refresh_token/i);
      expect(body).not.toMatch(/new_value[\s\S]*encrypted/i);
    }
  });

  it("reautorizar atualiza a mesma linha lógica em vez de criar uma segunda conexão ativa", () => {
    const start = sql.indexOf(
      "create function public.upsert_google_connection",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("v_is_first_connection");
    expect(body).toMatch(/update public\.google_connections/);
    expect(body).not.toMatch(
      /insert into public\.google_connections[\s\S]*insert into public\.google_connections/,
    );
  });

  it("desconectar limpa o envelope cifrado mas preserva a linha de metadados (nunca DELETE em google_connections)", () => {
    const start = sql.indexOf(
      "create function public.disconnect_google_connection",
    );
    const end = sql.indexOf("$$;", start);
    const body = sql.slice(start, end);
    expect(body).toContain("status = 'disconnected'");
    expect(body).toContain("private.clear_google_credential_envelope");
    expect(body).not.toMatch(/delete from public\.google_connections/);
  });

  it("recarrega o cache de schema do PostgREST ao final", () => {
    expect(sql.trim().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
});

describe("migration do wrapper público de credenciais", () => {
  it("é um wrapper fino security invoker que só repassa para a função privilegiada", () => {
    expect(wrapperSql).toContain(
      "create function public.get_google_connection_credentials",
    );
    expect(wrapperSql).toContain("security invoker");
    expect(wrapperSql).toContain("set search_path = ''");
    expect(wrapperSql).toContain("private.get_google_credential_envelope");
  });

  it("EXECUTE revogado de public/anon, concedido só a authenticated", () => {
    expect(wrapperSql).toContain("from public");
    expect(wrapperSql).toContain("from anon");
    expect(wrapperSql).toContain("to authenticated");
  });

  it("nunca decifra nada em SQL — só repassa o envelope ainda cifrado", () => {
    expect(wrapperSql).not.toMatch(/decrypt|pgp_sym_decrypt|decipher/i);
  });
});
