import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/types/domain";
import { PERMISSIONS, type PermissionKey } from "@/lib/permissions/catalog";
import { permissionsForRoles } from "@/lib/permissions/matrix";
import { hasAllPermissions, hasPermission } from "@/server/auth/permissions";
import {
  canAccessAdminArea,
  canChangeUserRoles,
  canReadConversation,
  canUseRosa,
  isSensitiveAction,
} from "@/server/auth/authorize";
import { isOwner } from "@/server/auth/roles";
import { resolveAccessState } from "@/server/auth/access";
import {
  ADMIN,
  CAIO_OWNER,
  MANAGER,
  MIXED,
  NO_ROLE,
  OPERATIONAL,
  SALESPERSON,
} from "./fixtures/personas";

/**
 * Integrated access-boundary scenarios (Dia 3, Sessão 3) — proves, per
 * persona, that each papel can do what it should and is blocked from
 * what it shouldn't, using the fixtures in `tests/fixtures/personas.ts`.
 * This file composes helpers already unit-tested in isolation
 * (`tests/permissions.test.ts`, `tests/authorize.test.ts`,
 * `tests/roles.test.ts`) into the eight scenario blocks required by the
 * session — it is not a replacement for those files, it is the
 * "cenário completo por persona" view. No Supabase, no database, no
 * network: everything here is pure-function composition, exactly like
 * the files it builds on.
 */

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const ALL_PERMISSION_KEYS = PERMISSIONS.map((permission) => permission.key);

describe("1. Proprietário/Rosa (Caio, gestor 001)", () => {
  it("Caio está previsto como proprietário, gestor 001, com a AV Rosa", () => {
    expect(CAIO_OWNER.email).toBe("caiolyra.up@gmail.com");
    expect(CAIO_OWNER.managerCode).toBe("001");
    expect(CAIO_OWNER.assistantName).toBe("Rosa");
    expect(isOwner(CAIO_OWNER.roles)).toBe(true);
  });

  it("acessa /app (qualquer sessão válida) e a experiência Rosa/administração", () => {
    expect(
      resolveAccessState({ isAuthenticated: true, hasPermission: true }),
    ).toBe("allowed");
    expect(canUseRosa(CAIO_OWNER.roles)).toBe(true);
    expect(canAccessAdminArea(CAIO_OWNER.roles)).toBe(true);
  });

  it("tem permissões globais (todo o catálogo)", () => {
    expect(hasAllPermissions(CAIO_OWNER.roles, ALL_PERMISSION_KEYS)).toBe(true);
  });

  it("pode ver todos os projetos e acessar a visão global da AV", () => {
    expect(hasPermission(CAIO_OWNER.roles, "projects.view.all")).toBe(true);
    expect(hasPermission(CAIO_OWNER.roles, "ai.chat.global_scope")).toBe(true);
  });

  it("pode ler conversas corporativas de qualquer usuário", () => {
    expect(
      canReadConversation(CAIO_OWNER.roles, CAIO_OWNER.email, "outro-user"),
    ).toBe(true);
  });

  it("não perde a proteção contra remoção do próprio papel de proprietário", () => {
    expect(
      canChangeUserRoles(CAIO_OWNER.roles, {
        targetCurrentRoles: ["owner"],
        targetNextRoles: [],
      }),
    ).toBe(false);
  });

  it("ações sensíveis continuam exigindo confirmação, mesmo para o proprietário", () => {
    expect(
      resolveAccessState({
        isAuthenticated: true,
        hasPermission: hasPermission(CAIO_OWNER.roles, "projects.transfer"),
        isSensitive: isSensitiveAction("transfer_project"),
      }),
    ).toBe("requires-confirmation");
  });
});

describe("2. Administrador", () => {
  it("acessa administração e tem permissões delegadas amplas", () => {
    expect(canAccessAdminArea(ADMIN.roles)).toBe(true);
    expect(hasPermission(ADMIN.roles, "users.edit")).toBe(true);
    expect(hasPermission(ADMIN.roles, "projects.transfer")).toBe(true);
  });

  it("não pode remover o papel de proprietário de ninguém", () => {
    expect(
      canChangeUserRoles(ADMIN.roles, {
        targetCurrentRoles: ["owner"],
        targetNextRoles: ["administrator"],
      }),
    ).toBe(false);
  });

  it("isolamento por organização continua responsabilidade da RLS, não da matriz de permissões", () => {
    // A matriz de permissões (src/lib/permissions) nunca recebe nem
    // decide com base em organization_id — isso é deliberado (ver
    // docs/RLS.md seção 9): "administrador não agir fora da organização"
    // é garantido pelas políticas de RLS (current_organization_id()),
    // testadas em tests/rls.test.ts, não por esta camada.
    const rlsDoc = read("docs/RLS.md");
    expect(rlsDoc).toContain("current_organization_id()");
    expect(rlsDoc).toContain(
      "Nunca enxerga ou altera dado de outra organização",
    );
  });
});

describe("3. Vendedor", () => {
  it("pode criar projeto e editar dados comerciais permitidos", () => {
    expect(hasPermission(SALESPERSON.roles, "projects.create")).toBe(true);
    expect(hasPermission(SALESPERSON.roles, "projects.edit.commercial")).toBe(
      true,
    );
  });

  it("não pode transferir projeto, nem alterar saúde ou estágio operacional", () => {
    expect(hasPermission(SALESPERSON.roles, "projects.transfer")).toBe(false);
    expect(hasPermission(SALESPERSON.roles, "projects.edit.health")).toBe(
      false,
    );
    expect(hasPermission(SALESPERSON.roles, "projects.edit.stage")).toBe(false);
  });

  it("não pode acessar Rosa nem a administração global", () => {
    expect(canUseRosa(SALESPERSON.roles)).toBe(false);
    expect(canAccessAdminArea(SALESPERSON.roles)).toBe(false);
  });

  it("conversa com a AV apenas em escopo comercial/onboarding", () => {
    expect(hasPermission(SALESPERSON.roles, "ai.chat.sales_support")).toBe(
      true,
    );
    expect(hasPermission(SALESPERSON.roles, "ai.chat.assigned_projects")).toBe(
      false,
    );
    expect(hasPermission(SALESPERSON.roles, "ai.chat.global_scope")).toBe(
      false,
    );
  });
});

describe("4. Gestor", () => {
  it("pode acessar projetos atribuídos e usar a AV para análise da própria carteira", () => {
    expect(hasPermission(MANAGER.roles, "projects.view.assigned")).toBe(true);
    expect(hasPermission(MANAGER.roles, "ai.chat.assigned_projects")).toBe(
      true,
    );
  });

  it("não vê carteira global — acesso a projeto de outro gestor é barrado pela RLS, não por esta matriz", () => {
    // "gestor não acessa projeto de outro gestor" é uma regra de
    // isolamento por atribuição (project_assignments.is_current),
    // aplicada e testada no banco (docs/RLS.md seção 3,
    // tests/rls.test.ts) — o que a matriz de permissões garante é que
    // o gestor nunca recebe a permissão de visão global que dispensaria
    // esse isolamento.
    expect(hasPermission(MANAGER.roles, "projects.view.all")).toBe(false);
  });

  it("não pode alterar papéis nem apagar auditoria", () => {
    expect(hasPermission(MANAGER.roles, "users.roles.manage")).toBe(false);
    expect(
      canChangeUserRoles(MANAGER.roles, {
        targetCurrentRoles: ["manager"],
        targetNextRoles: ["manager", "operational"],
      }),
    ).toBe(false);

    for (const permission of permissionsForRoles(MANAGER.roles)) {
      expect(permission.toLowerCase().includes("delete")).toBe(false);
    }
  });
});

describe("5. Operacional", () => {
  it("atua apenas no escopo operacional atribuído", () => {
    expect(hasPermission(OPERATIONAL.roles, "onboarding.edit")).toBe(true);
    expect(hasPermission(OPERATIONAL.roles, "projects.view.assigned")).toBe(
      true,
    );
    expect(hasPermission(OPERATIONAL.roles, "ai.chat.operational_tasks")).toBe(
      true,
    );
  });

  it("não tem visão global, não transfere projeto, não altera papéis, não acessa Rosa", () => {
    expect(hasPermission(OPERATIONAL.roles, "projects.view.all")).toBe(false);
    expect(hasPermission(OPERATIONAL.roles, "rosa.overview.view")).toBe(false);
    expect(hasPermission(OPERATIONAL.roles, "projects.transfer")).toBe(false);
    expect(hasPermission(OPERATIONAL.roles, "users.roles.manage")).toBe(false);
    expect(canUseRosa(OPERATIONAL.roles)).toBe(false);
  });

  it("não apaga histórico (nenhuma permissão de delete no seu conjunto)", () => {
    for (const permission of permissionsForRoles(OPERATIONAL.roles)) {
      expect(permission.toLowerCase().includes("delete")).toBe(false);
    }
  });
});

describe("6. Usuário misto (vendedor + gestor)", () => {
  it("soma as permissões permitidas de ambos os papéis", () => {
    const granted = permissionsForRoles(MIXED.roles);
    expect(granted.has("projects.create")).toBe(true); // do vendedor
    expect(granted.has("projects.edit.stage")).toBe(true); // do gestor
  });

  it("continua sem poder remover o proprietário nem apagar auditoria", () => {
    expect(
      canChangeUserRoles(MIXED.roles, {
        targetCurrentRoles: ["owner"],
        targetNextRoles: [],
      }),
    ).toBe(false);

    for (const permission of permissionsForRoles(MIXED.roles)) {
      expect(permission.toLowerCase().includes("delete")).toBe(false);
    }
  });

  it("continua limitado por atribuição quando não tem permissão global", () => {
    expect(hasPermission(MIXED.roles, "projects.view.all")).toBe(false);
    expect(hasPermission(MIXED.roles, "projects.view.assigned")).toBe(true);
  });
});

describe("7. Usuário sem papel", () => {
  it("é negado por padrão em qualquer domínio de permissão", () => {
    const samplePermissions: PermissionKey[] = [
      "conversations.use",
      "projects.view.assigned",
      "onboarding.edit",
      "audit.view",
      "ai.chat.own_scope",
    ];

    for (const permission of samplePermissions) {
      expect(hasPermission(NO_ROLE.roles, permission)).toBe(false);
    }
  });

  it("sem administração, sem Rosa, sem permissão de projeto", () => {
    expect(canAccessAdminArea(NO_ROLE.roles)).toBe(false);
    expect(canUseRosa(NO_ROLE.roles)).toBe(false);
    expect(hasPermission(NO_ROLE.roles, "projects.create")).toBe(false);
    expect(hasPermission(NO_ROLE.roles, "projects.view.assigned")).toBe(false);
  });
});

describe("8. Não autenticado", () => {
  it("resolve para requires-login, nunca para allowed/denied", () => {
    expect(
      resolveAccessState({ isAuthenticated: false, hasPermission: false }),
    ).toBe("requires-login");
    // Mesmo que hasPermission viesse true por engano de outro código, a
    // ausência de sessão é sempre checada primeiro.
    expect(
      resolveAccessState({ isAuthenticated: false, hasPermission: true }),
    ).toBe("requires-login");
  });

  it("/login continua acessível e não existe cadastro público", () => {
    expect(existsSync(path.join(ROOT, "src/app/login/page.tsx"))).toBe(true);

    for (const route of ["signup", "cadastro", "registro", "register"]) {
      expect(existsSync(path.join(ROOT, "src/app", route))).toBe(false);
    }
  });
});

describe("Papel desconhecido/corrompido é ignorado, não derruba a aplicação", () => {
  it("permissionsForRoles nunca lança exceção para um valor fora dos cinco papéis conhecidos", () => {
    const corrupted = "editor" as RoleCode;

    expect(() => permissionsForRoles([corrupted])).not.toThrow();
    expect(permissionsForRoles([corrupted]).size).toBe(0);
  });

  it("hasPermission nega por padrão mesmo combinando um papel corrompido com um papel válido", () => {
    const corrupted = "editor" as RoleCode;

    expect(
      hasPermission([corrupted, "manager"], "projects.view.assigned"),
    ).toBe(true);
    expect(hasPermission([corrupted], "projects.view.assigned")).toBe(false);
  });
});

describe("AV como ChatGPT interno — escopo de conversa por papel", () => {
  it("existe uma permissão equivalente a `ai.assistant.chat` (escopo básico) para qualquer papel", () => {
    expect(ALL_PERMISSION_KEYS).toContain("ai.chat.own_scope");
  });

  it("cada papel tem seu escopo de conversa definido e nenhum extrapola o que a matriz permite", () => {
    const scopeByPersona: [RoleCode[], PermissionKey, boolean][] = [
      [CAIO_OWNER.roles, "ai.chat.global_scope", true],
      [ADMIN.roles, "ai.chat.global_scope", true],
      [SALESPERSON.roles, "ai.chat.sales_support", true],
      [SALESPERSON.roles, "ai.chat.global_scope", false],
      [MANAGER.roles, "ai.chat.assigned_projects", true],
      [MANAGER.roles, "ai.chat.global_scope", false],
      [OPERATIONAL.roles, "ai.chat.operational_tasks", true],
      [OPERATIONAL.roles, "ai.chat.global_scope", false],
      [NO_ROLE.roles, "ai.chat.own_scope", false],
    ];

    for (const [roles, permission, expected] of scopeByPersona) {
      expect(hasPermission(roles, permission)).toBe(expected);
    }
  });
});

describe("Rotas mínimas não dependem de segredo para renderizar", () => {
  const ROUTE_FILES = [
    "src/app/app/page.tsx",
    "src/app/app/admin/page.tsx",
    "src/app/app/rosa/page.tsx",
  ];

  it("nenhuma rota interna referencia uma variável de ambiente que não seja pública", () => {
    for (const file of ROUTE_FILES) {
      const source = read(file);
      expect(source).not.toMatch(/process\.env\.(?!NEXT_PUBLIC_)/);
    }
  });
});

describe("RLS e matriz de permissões continuam documentadas como camadas distintas", () => {
  it("docs/RLS.md documenta RLS como barreira de banco e referencia a matriz de permissões", () => {
    const rlsDoc = read("docs/RLS.md");
    expect(rlsDoc).toMatch(
      /RLS continua sendo a única barreira\s+que realmente impede um acesso indevido no banco/,
    );
    expect(rlsDoc).toContain("docs/PERMISSIONS.md");
  });

  it("docs/PERMISSIONS.md documenta a matriz como barreira de experiência/ações, não de banco", () => {
    const permissionsDoc = read("docs/PERMISSIONS.md");
    expect(permissionsDoc).toContain("a aplicação nunca é a única barreira de");
  });
});
