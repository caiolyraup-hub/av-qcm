import { describe, expect, it } from "vitest";
import {
  canAccessRosaAdmin,
  hasRole,
  isAdministrator,
  isOwner,
  isOwnerOrAdministrator,
} from "@/server/auth/roles";

/**
 * Direct unit tests for the pure role-decision functions — no database,
 * no Supabase, no network. These are what `getCurrentUser()` calls after
 * loading roles from `user_roles`/`roles`; they must never look at
 * Supabase `user_metadata`.
 */

describe("hasRole", () => {
  it("reconhece um papel presente na lista", () => {
    expect(hasRole(["manager"], "manager")).toBe(true);
  });

  it("nega um papel ausente", () => {
    expect(hasRole(["salesperson"], "manager")).toBe(false);
  });

  it("nega em uma lista vazia (usuário autenticado sem papel algum)", () => {
    expect(hasRole([], "owner")).toBe(false);
  });
});

describe("isOwner / isAdministrator", () => {
  it("isOwner é true apenas com o papel owner", () => {
    expect(isOwner(["owner"])).toBe(true);
    expect(isOwner(["administrator"])).toBe(false);
  });

  it("isAdministrator é true apenas com o papel administrator", () => {
    expect(isAdministrator(["administrator"])).toBe(true);
    expect(isAdministrator(["owner"])).toBe(false);
  });
});

describe("isOwnerOrAdministrator / canAccessRosaAdmin", () => {
  it("é true para owner", () => {
    expect(isOwnerOrAdministrator(["owner"])).toBe(true);
    expect(canAccessRosaAdmin(["owner"])).toBe(true);
  });

  it("é true para administrator", () => {
    expect(isOwnerOrAdministrator(["administrator"])).toBe(true);
    expect(canAccessRosaAdmin(["administrator"])).toBe(true);
  });

  it("é true quando os papéis são acumulados (owner + manager, caso de Caio)", () => {
    expect(canAccessRosaAdmin(["owner", "administrator", "manager"])).toBe(
      true,
    );
  });

  it("é false para gestor/vendedor/operacional sem owner nem administrator", () => {
    expect(isOwnerOrAdministrator(["manager"])).toBe(false);
    expect(isOwnerOrAdministrator(["salesperson"])).toBe(false);
    expect(isOwnerOrAdministrator(["operational"])).toBe(false);
    expect(canAccessRosaAdmin(["manager", "operational"])).toBe(false);
  });

  it("é false para nenhum papel", () => {
    expect(canAccessRosaAdmin([])).toBe(false);
  });
});
