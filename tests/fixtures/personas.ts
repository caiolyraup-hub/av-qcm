import type { RoleCode } from "@/types/domain";

/**
 * Test personas for the Day 3, Session 3 access-boundary scenarios — no
 * real data, no Supabase, no network. Mirrors the shape of `CurrentUser`
 * (`src/server/auth/current-user.ts`) just enough for permission/
 * authorization tests: email, roles, manager code and assistant name.
 * E-mails follow the `*@qcm.test` convention requested for this session
 * (`.test` is the IANA-reserved TLD for exactly this purpose — never
 * resolvable, never a real account).
 */
export interface TestPersona {
  key: string;
  label: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
  managerCode: string | null;
  assistantName: string | null;
}

/** Caio Lyra: proprietário, gestor `001`, com Rosa como assistente virtual. */
export const CAIO_OWNER: TestPersona = {
  key: "caio-owner",
  label: "Caio Lyra — Proprietário/Rosa",
  email: "caiolyra.up@gmail.com",
  fullName: "Caio Lyra",
  roles: ["owner", "administrator", "manager"],
  managerCode: "001",
  assistantName: "Rosa",
};

export const ADMIN: TestPersona = {
  key: "administrator",
  label: "Administrador fictício",
  email: "admin@qcm.test",
  fullName: "Administradora de Teste",
  roles: ["administrator"],
  managerCode: null,
  assistantName: null,
};

export const SALESPERSON: TestPersona = {
  key: "salesperson",
  label: "Vendedor fictício",
  email: "vendedor@qcm.test",
  fullName: "Vendedora de Teste",
  roles: ["salesperson"],
  managerCode: null,
  assistantName: null,
};

export const MANAGER: TestPersona = {
  key: "manager",
  label: "Gestor fictício",
  email: "gestor@qcm.test",
  fullName: "Gestor de Teste",
  roles: ["manager"],
  managerCode: "002",
  assistantName: null,
};

export const OPERATIONAL: TestPersona = {
  key: "operational",
  label: "Operacional fictício",
  email: "operacional@qcm.test",
  fullName: "Operacional de Teste",
  roles: ["operational"],
  managerCode: null,
  assistantName: null,
};

/** Acumula vendedor + gestor — deve somar permissões sem abrir travas sensíveis. */
export const MIXED: TestPersona = {
  key: "mixed",
  label: "Usuário misto (vendedor + gestor)",
  email: "misto@qcm.test",
  fullName: "Usuário Misto de Teste",
  roles: ["salesperson", "manager"],
  managerCode: "003",
  assistantName: null,
};

/** Autenticado (existe na base), mas sem nenhum papel atribuído ainda. */
export const NO_ROLE: TestPersona = {
  key: "no-role",
  label: "Usuário autenticado sem papel",
  email: "sempapel@qcm.test",
  fullName: "Usuário Sem Papel",
  roles: [],
  managerCode: null,
  assistantName: null,
};

/**
 * Não é uma `TestPersona` — não autenticado significa que não há sessão
 * nem papéis a considerar (`getCurrentUser()` retorna `null`). Mantido
 * como marcador explícito para os testes citarem a intenção, em vez de
 * um `null` solto.
 */
export const UNAUTHENTICATED = null;

export const ALL_TEST_PERSONAS: TestPersona[] = [
  CAIO_OWNER,
  ADMIN,
  SALESPERSON,
  MANAGER,
  OPERATIONAL,
  MIXED,
  NO_ROLE,
];
