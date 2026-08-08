import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/types/domain";
import { SENSITIVE_ACTIONS } from "@/lib/permissions/catalog";
import {
  canAccessAdminArea,
  canChangeUserRoles,
  canEnterViewAsMode,
  canReadConversation,
  canUseRosa,
  isProtectedOwnerRoleRemoval,
  isSensitiveAction,
  requiresAuditForConversationAccess,
  startViewAsSession,
} from "@/server/auth/authorize";

describe("proteção do proprietário", () => {
  it("detecta a remoção do papel owner", () => {
    expect(
      isProtectedOwnerRoleRemoval({
        targetCurrentRoles: ["owner", "manager"],
        targetNextRoles: ["manager"],
      }),
    ).toBe(true);
  });

  it("não marca como proteção uma mudança que preserva owner", () => {
    expect(
      isProtectedOwnerRoleRemoval({
        targetCurrentRoles: ["owner"],
        targetNextRoles: ["owner", "administrator"],
      }),
    ).toBe(false);
  });

  it("administrador tem permissão de alterar papéis, mas não pode remover o papel owner de ninguém", () => {
    const administrator: RoleCode[] = ["administrator"];

    expect(
      canChangeUserRoles(administrator, {
        targetCurrentRoles: ["manager"],
        targetNextRoles: ["manager", "salesperson"],
      }),
    ).toBe(true);

    expect(
      canChangeUserRoles(administrator, {
        targetCurrentRoles: ["owner"],
        targetNextRoles: ["administrator"],
      }),
    ).toBe(false);
  });

  it("mesmo o próprio owner não consegue usar esta função para remover o papel owner de alguém", () => {
    const owner: RoleCode[] = ["owner"];

    expect(
      canChangeUserRoles(owner, {
        targetCurrentRoles: ["owner"],
        targetNextRoles: [],
      }),
    ).toBe(false);
  });

  it("um gestor comum não pode alterar papel algum (falta users.roles.manage)", () => {
    expect(
      canChangeUserRoles(["manager"], {
        targetCurrentRoles: ["manager"],
        targetNextRoles: ["manager", "operational"],
      }),
    ).toBe(false);
  });
});

describe("acesso administrativo e Rosa", () => {
  it("Rosa/proprietário pode acessar a área administrativa e o painel da Rosa", () => {
    expect(canAccessAdminArea(["owner"])).toBe(true);
    expect(canUseRosa(["owner"])).toBe(true);
  });

  it("administrador também acessa ambos", () => {
    expect(canAccessAdminArea(["administrator"])).toBe(true);
    expect(canUseRosa(["administrator"])).toBe(true);
  });

  it("gestor, vendedor e operacional não acessam nenhum dos dois", () => {
    for (const roles of [
      ["manager"],
      ["salesperson"],
      ["operational"],
    ] as RoleCode[][]) {
      expect(canAccessAdminArea(roles)).toBe(false);
      expect(canUseRosa(roles)).toBe(false);
    }
  });

  it("nenhum papel isolado sem owner/administrator acessa (negação por padrão)", () => {
    expect(canAccessAdminArea([])).toBe(false);
    expect(canUseRosa([])).toBe(false);
  });
});

describe("conversas corporativas", () => {
  const ownerId = "user-a";
  const otherId = "user-b";

  it("qualquer papel lê a própria conversa", () => {
    for (const roles of [
      ["salesperson"],
      ["manager"],
      ["operational"],
    ] as RoleCode[][]) {
      expect(canReadConversation(roles, ownerId, ownerId)).toBe(true);
    }
  });

  it("só Rosa/proprietário e administrador leem conversa de outra pessoa", () => {
    expect(canReadConversation(["owner"], otherId, ownerId)).toBe(true);
    expect(canReadConversation(["administrator"], otherId, ownerId)).toBe(true);
    expect(canReadConversation(["manager"], otherId, ownerId)).toBe(false);
    expect(canReadConversation(["salesperson"], otherId, ownerId)).toBe(false);
  });

  it("ler a própria conversa nunca exige auditoria; ler a de outro sempre exige", () => {
    expect(requiresAuditForConversationAccess(ownerId, ownerId)).toBe(false);
    expect(requiresAuditForConversationAccess(otherId, ownerId)).toBe(true);
  });
});

describe('modo "ver como usuário" é somente leitura', () => {
  it("owner/administrator podem entrar no modo; os demais não", () => {
    expect(canEnterViewAsMode(["owner"])).toBe(true);
    expect(canEnterViewAsMode(["administrator"])).toBe(true);
    expect(canEnterViewAsMode(["manager"])).toBe(false);
  });

  it("a sessão criada é sempre readOnly: true", () => {
    const session = startViewAsSession(["owner"], "target-user-id");
    expect(session).not.toBeNull();
    expect(session?.readOnly).toBe(true);
    expect(session?.targetUserId).toBe("target-user-id");
  });

  it("retorna null para quem não tem permissão, em vez de uma sessão com escrita", () => {
    expect(startViewAsSession(["manager"], "target-user-id")).toBeNull();
  });
});

describe("ações sensíveis", () => {
  it("cobre a lista mínima exigida pela sessão", () => {
    const required = [
      "transfer_project",
      "change_user_roles",
      "deactivate_user",
      "reactivate_user",
      "archive_project",
      "reactivate_project",
      "change_primary_manager",
      "access_other_user_conversation",
      "change_spending_or_model_limits",
      "approve_exception",
      "change_security_policies",
    ];

    const keys = SENSITIVE_ACTIONS.map((action) => action.key);
    for (const key of required) {
      expect(keys).toContain(key);
    }
  });

  it("isSensitiveAction reconhece uma ação da lista e nega uma inventada", () => {
    expect(isSensitiveAction("transfer_project")).toBe(true);
    expect(isSensitiveAction("apagar_tudo_sem_confirmar")).toBe(false);
  });
});
