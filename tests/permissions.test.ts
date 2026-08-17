import { describe, expect, it } from "vitest";
import { ROLE_CODES, type RoleCode } from "@/types/domain";
import { PERMISSIONS, type PermissionKey } from "@/lib/permissions/catalog";
import {
  ROLE_PERMISSIONS,
  permissionsForRoles,
} from "@/lib/permissions/matrix";
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from "@/server/auth/permissions";

/**
 * Direct unit tests for the permission matrix — no database, no
 * Supabase, no network. Mirrors the "sem depender de Supabase remoto"
 * strategy already used by tests/roles.test.ts.
 */

describe("catálogo de permissões", () => {
  it("toda chave de permissão é única", () => {
    const keys = PERMISSIONS.map((permission) => permission.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("não existe permissão de apagar auditoria ou histórico de atribuição", () => {
    const keys = PERMISSIONS.map((permission) => permission.key.toLowerCase());

    for (const key of keys) {
      const looksLikeAuditOrHistoryDelete =
        (key.includes("audit") || key.includes("assignment")) &&
        key.includes("delete");
      expect(looksLikeAuditOrHistoryDelete).toBe(false);
    }
  });
});

describe("não existe papel de cliente", () => {
  it("ROLE_CODES não inclui client/cliente/customer", () => {
    const forbidden = ["client", "cliente", "customer"];
    for (const role of ROLE_CODES) {
      expect(forbidden).not.toContain(role);
    }
  });

  it("ROLE_PERMISSIONS só tem entradas para os cinco papéis do sistema", () => {
    const matrixRoles = Object.keys(ROLE_PERMISSIONS).sort();
    expect(matrixRoles).toEqual([...ROLE_CODES].sort());
  });
});

describe("proprietário tem permissões globais", () => {
  it("owner tem todas as permissões do catálogo", () => {
    const allKeys = PERMISSIONS.map((permission) => permission.key).sort();
    const ownerKeys = [...permissionsForRoles(["owner"])].sort();
    expect(ownerKeys).toEqual(allKeys);
  });
});

describe("administrador tem administração delegada", () => {
  it("administrator tem o mesmo conjunto de permissões que owner, exceto a exceção deliberada do Dia 7 Sessão 1", () => {
    const ownerKeys = [...permissionsForRoles(["owner"])].sort();
    const adminKeys = [...permissionsForRoles(["administrator"])].sort();
    // google.manage (Dia 7, Sessão 1) é a primeira exceção deliberada a
    // "administrador tem tudo que owner tem": Caio decidiu que só o
    // proprietário gerencia a conexão Google Workspace (conectar/
    // reautorizar/verificar/desconectar) — administrador mantém
    // google.view. Ver src/lib/permissions/matrix.ts e
    // private.require_google_owner() no banco.
    expect(ownerKeys).toContain("google.manage");
    expect(adminKeys).not.toContain("google.manage");
    expect(adminKeys).toEqual(
      ownerKeys.filter((key) => key !== "google.manage"),
    );
  });

  // A proteção real contra "administrador remove poder do proprietário"
  // não é uma diferença de permissão bruta — é a regra dedicada
  // canChangeUserRoles/isProtectedOwnerRoleRemoval, testada em
  // tests/authorize.test.ts.
});

describe("vendedor", () => {
  const salesperson: RoleCode[] = ["salesperson"];

  it("pode criar/editar dados comerciais permitidos", () => {
    expect(hasPermission(salesperson, "projects.create")).toBe(true);
    expect(hasPermission(salesperson, "projects.edit.commercial")).toBe(true);
    expect(hasPermission(salesperson, "projects.view.draft")).toBe(true);
  });

  it("não pode transferir projeto nem alterar saúde/estágio operacional", () => {
    expect(hasPermission(salesperson, "projects.transfer")).toBe(false);
    expect(hasPermission(salesperson, "projects.edit.stage")).toBe(false);
    expect(hasPermission(salesperson, "projects.edit.health")).toBe(false);
    expect(hasPermission(salesperson, "projects.archive")).toBe(false);
    expect(hasPermission(salesperson, "projects.reactivate")).toBe(false);
  });

  it("não tem nenhuma permissão de usuários, papéis ou Rosa", () => {
    const granted = permissionsForRoles(salesperson);
    for (const permission of granted) {
      expect(permission.startsWith("users.")).toBe(false);
      expect(permission.startsWith("roles.")).toBe(false);
      expect(permission.startsWith("rosa.")).toBe(false);
    }
  });

  it("cria e conclui apenas suas próprias tarefas (Dia 6, Sessão 1)", () => {
    expect(hasPermission(salesperson, "tasks.view.own")).toBe(true);
    expect(hasPermission(salesperson, "tasks.create")).toBe(true);
    expect(hasPermission(salesperson, "tasks.complete")).toBe(true);
  });

  it("não tem escopo de projeto, edição, arquivamento ou recorrência de tarefa", () => {
    expect(hasPermission(salesperson, "tasks.view.assigned")).toBe(false);
    expect(hasPermission(salesperson, "tasks.view.all")).toBe(false);
    expect(hasPermission(salesperson, "tasks.edit")).toBe(false);
    expect(hasPermission(salesperson, "tasks.archive")).toBe(false);
    expect(hasPermission(salesperson, "tasks.recurrence.manage")).toBe(false);
  });
});

describe("gestor", () => {
  const manager: RoleCode[] = ["manager"];

  it("pode atuar em projetos atribuídos", () => {
    expect(hasPermission(manager, "projects.view.assigned")).toBe(true);
    expect(hasPermission(manager, "projects.edit.stage")).toBe(true);
    expect(hasPermission(manager, "projects.edit.health")).toBe(true);
    expect(hasPermission(manager, "onboarding.edit")).toBe(true);
  });

  it("não tem permissão global por padrão", () => {
    expect(hasPermission(manager, "projects.view.all")).toBe(false);
    expect(hasPermission(manager, "rosa.overview.view")).toBe(false);
    expect(hasPermission(manager, "users.roles.manage")).toBe(false);
    expect(hasPermission(manager, "projects.transfer")).toBe(false);
  });

  it("gerencia tarefas e recorrências no próprio escopo de projeto (Dia 6, Sessão 1)", () => {
    expect(hasPermission(manager, "tasks.view.own")).toBe(true);
    expect(hasPermission(manager, "tasks.view.assigned")).toBe(true);
    expect(hasPermission(manager, "tasks.create")).toBe(true);
    expect(hasPermission(manager, "tasks.edit")).toBe(true);
    expect(hasPermission(manager, "tasks.complete")).toBe(true);
    expect(hasPermission(manager, "tasks.archive")).toBe(true);
    expect(hasPermission(manager, "tasks.recurrence.manage")).toBe(true);
  });

  it("não tem visão de tarefas de toda a organização", () => {
    expect(hasPermission(manager, "tasks.view.all")).toBe(false);
  });
});

describe("operacional", () => {
  const operational: RoleCode[] = ["operational"];

  it("só tem permissões operacionais limitadas", () => {
    expect(hasPermission(operational, "onboarding.edit")).toBe(true);
    expect(hasPermission(operational, "design_brief.edit")).toBe(true);
    expect(hasPermission(operational, "projects.view.assigned")).toBe(true);

    expect(hasPermission(operational, "projects.edit.stage")).toBe(false);
    expect(hasPermission(operational, "projects.edit.health")).toBe(false);
    expect(hasPermission(operational, "projects.edit.commercial")).toBe(false);
    expect(hasPermission(operational, "projects.create")).toBe(false);
    expect(hasPermission(operational, "audit.view")).toBe(false);
  });

  it("tem estritamente menos permissões que o gestor", () => {
    const operationalCount = permissionsForRoles(operational).size;
    const managerCount = permissionsForRoles(["manager"]).size;
    expect(operationalCount).toBeLessThan(managerCount);
  });

  it("vê e conclui tarefas do próprio escopo, mas não edita nem arquiva (Dia 6, Sessão 1)", () => {
    expect(hasPermission(operational, "tasks.view.own")).toBe(true);
    expect(hasPermission(operational, "tasks.view.assigned")).toBe(true);
    expect(hasPermission(operational, "tasks.create")).toBe(true);
    expect(hasPermission(operational, "tasks.complete")).toBe(true);

    expect(hasPermission(operational, "tasks.edit")).toBe(false);
    expect(hasPermission(operational, "tasks.archive")).toBe(false);
    expect(hasPermission(operational, "tasks.recurrence.manage")).toBe(false);
    expect(hasPermission(operational, "tasks.view.all")).toBe(false);
  });
});

describe("acumulação de papéis", () => {
  it("usuário com múltiplos papéis recebe a união das permissões permitidas", () => {
    const combined = permissionsForRoles(["salesperson", "manager"]);
    expect(combined.has("projects.create")).toBe(true); // do vendedor
    expect(combined.has("projects.edit.stage")).toBe(true); // do gestor
  });

  it("acumular vendedor + gestor não concede alterar o proprietário nem apagar auditoria", () => {
    const combined = permissionsForRoles(["salesperson", "manager"]);
    expect(combined.has("users.roles.manage")).toBe(false);
    for (const permission of combined) {
      expect(permission.toLowerCase().includes("delete")).toBe(false);
    }
  });
});

describe("permissões inexistentes são negadas por padrão", () => {
  it("hasPermission nega uma chave que nenhum papel concede", () => {
    // "roles.permissions.manage" só é concedida a owner/administrator.
    expect(hasPermission(["manager"], "roles.permissions.manage")).toBe(false);
    expect(hasPermission([], "roles.permissions.manage")).toBe(false);
  });

  it("hasAnyPermission/hasAllPermissions negam por padrão sem papel algum", () => {
    const anyPermission: PermissionKey = "conversations.use";
    expect(hasAnyPermission([], [anyPermission])).toBe(false);
    expect(hasAllPermissions([], [anyPermission])).toBe(false);
  });

  it("um papel desconhecido/corrompido não recebe nenhuma permissão de tarefa (Dia 6, Sessão 1)", () => {
    const unknownRole = ["client"] as unknown as RoleCode[];
    const granted = permissionsForRoles(unknownRole);
    for (const permission of granted) {
      expect(permission.startsWith("tasks.")).toBe(false);
    }
    expect(hasPermission(unknownRole, "tasks.view.own")).toBe(false);
  });
});

describe("hasAnyPermission / hasAllPermissions", () => {
  it("hasAnyPermission é true se pelo menos uma permissão for concedida", () => {
    expect(
      hasAnyPermission(
        ["salesperson"],
        ["projects.transfer", "projects.create"],
      ),
    ).toBe(true);
  });

  it("hasAllPermissions exige todas as permissões", () => {
    expect(
      hasAllPermissions(
        ["manager"],
        ["projects.edit.stage", "projects.transfer"],
      ),
    ).toBe(false);
    expect(
      hasAllPermissions(
        ["manager"],
        ["projects.edit.stage", "projects.edit.health"],
      ),
    ).toBe(true);
  });
});
