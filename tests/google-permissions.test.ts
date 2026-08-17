import { describe, expect, it } from "vitest";
import { hasPermission } from "@/server/auth/permissions";
import type { RoleCode } from "@/types/domain";

/**
 * App-level permission matrix coverage for the Google Workspace domain
 * (Dia 7, Sessão 1). This layer decides what the UI offers — the real
 * barrier is RLS (`supabase/migrations/20260817142759_..._connection.sql`,
 * covered in `tests/google-migration.test.ts`, plus the remote persona
 * checks in `scripts/rls-persona-check.sql`). Both layers are tested
 * separately on purpose (docs/RLS.md, docs/THREAT_MODEL.md T-17).
 */

describe("permissões google.view / google.manage", () => {
  it("owner tem ambas: ver e gerenciar", () => {
    expect(hasPermission(["owner"], "google.view")).toBe(true);
    expect(hasPermission(["owner"], "google.manage")).toBe(true);
  });

  it("administrator só vê — não gerencia (decisão explícita de Caio, diferente do Trello)", () => {
    expect(hasPermission(["administrator"], "google.view")).toBe(true);
    expect(hasPermission(["administrator"], "google.manage")).toBe(false);
  });

  it("vendedor não tem nenhuma das duas", () => {
    expect(hasPermission(["salesperson"], "google.view")).toBe(false);
    expect(hasPermission(["salesperson"], "google.manage")).toBe(false);
  });

  it("gestor não tem nenhuma das duas", () => {
    expect(hasPermission(["manager"], "google.view")).toBe(false);
    expect(hasPermission(["manager"], "google.manage")).toBe(false);
  });

  it("operacional não tem nenhuma das duas", () => {
    expect(hasPermission(["operational"], "google.view")).toBe(false);
    expect(hasPermission(["operational"], "google.manage")).toBe(false);
  });

  it("usuário sem papel algum (lista vazia) não tem nenhuma das duas", () => {
    expect(hasPermission([], "google.view")).toBe(false);
    expect(hasPermission([], "google.manage")).toBe(false);
  });

  it("um papel desconhecido/corrompido nunca recebe google.manage por acidente", () => {
    const corrupted = ["nao-e-um-papel-real"] as unknown as RoleCode[];
    expect(hasPermission(corrupted, "google.manage")).toBe(false);
    expect(hasPermission(corrupted, "google.view")).toBe(false);
  });

  it("acumular vendedor + gestor ainda não concede google.manage (união nunca abre o que nenhum papel individual concede)", () => {
    expect(hasPermission(["salesperson", "manager"], "google.manage")).toBe(
      false,
    );
  });

  it("owner acumulado com qualquer outro papel continua com google.manage", () => {
    expect(
      hasPermission(["owner", "administrator", "manager"], "google.manage"),
    ).toBe(true);
  });
});
