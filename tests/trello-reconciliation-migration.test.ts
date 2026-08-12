import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT, "supabase/migrations");

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

function readMigration(suffix: string): string {
  const file = readdirSync(MIGRATIONS_DIR).find((name) =>
    name.endsWith(suffix),
  );
  if (!file) throw new Error(`Migration não encontrada: ${suffix}`);
  return readFileSync(path.join(MIGRATIONS_DIR, file), "utf-8");
}

const sql = readMigration("_add_trello_reconciliation_and_retry_state.sql");
const rls = read("scripts/rls-persona-check.sql");

describe("migration de reconciliação Trello", () => {
  it("é aditiva: não edita/apaga tabelas nem migrations antigas", () => {
    expect(sql).toContain("alter table task_trello_outbox");
    expect(sql).toContain("alter table task_trello_links");
    expect(sql).not.toMatch(/\bdrop table\b/i);
    expect(sql).not.toMatch(/\btruncate\b/i);
    expect(sql).not.toMatch(/\bdelete from\b/i);
  });

  it("não concede nada a anon e nunca usa GRANT ALL", () => {
    expect(sql).not.toMatch(/grant\s+all/i);
    expect(sql).not.toMatch(/grant\s+(select|insert|update|delete|usage)/i);
    expect(sql).toContain("revoke execute on function");
    expect(sql).toContain("from anon");
  });

  it("RPCs públicas continuam security invoker, search_path travado e owner/admin-only", () => {
    for (const fnName of [
      "claim_trello_outbox_batch",
      "finalize_trello_outbox_item",
      "force_claim_trello_outbox_item",
      "record_task_reconciliation_check",
      "repair_task_trello_link_mapping",
    ]) {
      const start = sql.indexOf(`function public.${fnName}`);
      expect(start, `${fnName} não encontrada`).toBeGreaterThan(-1);
      const end = sql.indexOf("as $$", start);
      const signature = sql.slice(start, end);
      expect(signature).toContain("security invoker");
      expect(signature).toContain("set search_path = ''");

      const bodyEnd = sql.indexOf("end;\n$$;", start);
      const body = sql.slice(start, bodyEnd);
      expect(body).toContain("private.require_trello_owner_or_admin()");
    }
  });

  it("claim coalesce por tarefa e respeita lease/backoff", () => {
    expect(sql).toContain("next_eligible_retry_at");
    expect(sql).toContain("selected_tasks as");
    expect(sql).toContain("group by eligible.task_id");
    expect(sql).toContain("active.status = 'processing'");
    expect(sql).toContain("active.claim_expires_at >= now()");
    expect(sql).toContain("for update of tto skip locked");
  });

  it("finalize só finaliza o item reivindicado pelo próprio actor", () => {
    const start = sql.indexOf("function public.finalize_trello_outbox_item");
    const body = sql.slice(start, sql.indexOf("comment on function", start));
    expect(body).toContain(
      "where id = p_outbox_id and claimed_by = v_actor_id",
    );
    expect(body).toContain("p_next_eligible_retry_at is not null");
    expect(body).toContain("claimed_by = null");
    expect(body).toContain("claimed_at = null");
  });

  it("metadados de reconciliação e retry não armazenam payload bruto nem credencial", () => {
    expect(sql.toLowerCase()).not.toMatch(
      /authorization_header|raw_response|response_body|api_key|token text|secret/,
    );
    expect(sql).toContain("last_reconciliation_status");
    expect(sql).toContain("last_reconciled_at");
  });

  it("reparo de mapeamento é auditado e não decide ambiguidade automaticamente", () => {
    expect(sql).toContain("trello_card_mapping_repaired");
    expect(sql).toContain("old_external_card_id");
    expect(sql).toContain("new_external_card_id");
    expect(sql).toContain("Nunca escolhe automaticamente");
  });
});

describe("RLS persona script cobre as novas fronteiras Trello", () => {
  it("já cobre owner/admin-only, cross-org e rollback de fixtures Trello", () => {
    expect(rls).toContain(
      "manager A NÃO consegue reservar quadro do Trello mesmo para o próprio projeto",
    );
    expect(rls).toContain(
      "owner da org 2 NÃO consegue reservar card para tarefa da org 1",
    );
    expect(rls).toContain(
      "owner de outra organização NÃO consegue fazer UPDATE direto em task_trello_links de outra org",
    );
    expect(read("scripts/rls-persona-check-post.sql")).toContain(
      "leftover_task_trello_links",
    );
  });

  it("cobre as novas RPCs de reconciliação, reparo e retry manual", () => {
    expect(rls).toContain("record_task_reconciliation_check");
    expect(rls).toContain("repair_task_trello_link_mapping");
    expect(rls).toContain("force_claim_trello_outbox_item");
    expect(rls).toContain(
      "owner de outra organização NÃO consegue forjar metadado de reconciliação por UPDATE direto",
    );
    expect(rls).toContain(
      "claim_trello_outbox_batch NÃO reivindica item ainda aguardando backoff",
    );
  });
});

describe("ausência deliberada de webhook real", () => {
  it("não há rota pública de webhook nem registro automático", () => {
    const files = [
      "src/server/trello/adapter.ts",
      "src/server/trello/actions.ts",
      "src/server/trello/provisioning.ts",
      "src/server/trello/reconciliation.ts",
    ].map(read);
    const joined = files.join("\n");

    expect(joined).not.toMatch(/createWebhook|POST \/webhooks|callbackURL/i);
    expect(joined).not.toContain("X-Trello-Webhook");
    expect(joined).not.toContain("TRELLO_APPLICATION_SECRET");
  });
});
