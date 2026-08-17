import { describe, expect, it } from "vitest";
import {
  DRIVE_CLIENT_COLLECTION_FOLDER_NAME,
  DRIVE_ROOT_FOLDER_NAME,
  PROJECT_SUBFOLDER_KINDS,
  PROJECT_SUBFOLDER_NAMES,
  buildProjectFolderPlan,
  buildProjectRootFolderName,
  countFolderPlanNodes,
  flattenFolderPlan,
  normalizeDriveFolderName,
} from "@/server/google/driveStructure";

describe("normalizeDriveFolderName", () => {
  it("colapsa espaços repetidos", () => {
    expect(normalizeDriveFolderName("Empresa   Exemplo")).toBe(
      "Empresa Exemplo",
    );
  });

  it("remove caracteres de controle", () => {
    const nul = String.fromCharCode(0);
    const bell = String.fromCharCode(7);
    const del = String.fromCharCode(127);
    const withControlChars = `Empresa${nul}${bell} Exemplo${del}`;
    expect(normalizeDriveFolderName(withControlChars)).toBe("Empresa Exemplo");
  });

  it("nunca devolve nome vazio", () => {
    expect(normalizeDriveFolderName("   ")).toBe("Sem nome");
    expect(normalizeDriveFolderName("")).toBe("Sem nome");
  });

  it("preserva acentos em português", () => {
    expect(normalizeDriveFolderName("Reuniões e Relatórios")).toBe(
      "Reuniões e Relatórios",
    );
  });

  it("limita o comprimento a um tamanho seguro", () => {
    const huge = "a".repeat(500);
    const result = normalizeDriveFolderName(huge);
    expect(result.length).toBeLessThanOrEqual(200);
  });

  it("nunca insere um UUID interno ou segredo no nome visível", () => {
    // A própria função nunca adiciona nada ao texto original além de normalizar espaços/controle — prova negativa de que não existe injeção de metadado.
    const input = "Nome Público do Projeto";
    expect(normalizeDriveFolderName(input)).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i,
    );
  });
});

describe("buildProjectRootFolderName", () => {
  it('formata como "código — empresa"', () => {
    expect(buildProjectRootFolderName("00001", "Empresa Exemplo")).toBe(
      "00001 — Empresa Exemplo",
    );
  });
});

describe("buildProjectFolderPlan / flattenFolderPlan / countFolderPlanNodes", () => {
  const plan = buildProjectFolderPlan("00001", "Empresa Exemplo");

  it("a raiz é sempre AV QCM", () => {
    expect(plan.kind).toBe("root");
    expect(plan.name).toBe(DRIVE_ROOT_FOLDER_NAME);
  });

  it("a coleção de clientes é o único filho da raiz", () => {
    expect(plan.children).toHaveLength(1);
    expect(plan.children[0].kind).toBe("client_collection");
    expect(plan.children[0].name).toBe(DRIVE_CLIENT_COLLECTION_FOLDER_NAME);
  });

  it("a pasta do projeto tem exatamente as sete subpastas aprovadas, na ordem aprovada", () => {
    const projectRoot = plan.children[0].children[0];
    expect(projectRoot.kind).toBe("project_root");
    expect(projectRoot.name).toBe("00001 — Empresa Exemplo");
    expect(projectRoot.children.map((child) => child.kind)).toEqual(
      PROJECT_SUBFOLDER_KINDS,
    );
    for (const kind of PROJECT_SUBFOLDER_KINDS) {
      const child = projectRoot.children.find((c) => c.kind === kind);
      expect(child?.name).toBe(PROJECT_SUBFOLDER_NAMES[kind]);
    }
  });

  it("flattenFolderPlan devolve a raiz primeiro, sempre pai antes de filho", () => {
    const flat = flattenFolderPlan(plan);
    const indexOf = (kind: string) =>
      flat.findIndex((node) => node.kind === kind);
    expect(indexOf("root")).toBeLessThan(indexOf("client_collection"));
    expect(indexOf("client_collection")).toBeLessThan(indexOf("project_root"));
    for (const kind of PROJECT_SUBFOLDER_KINDS) {
      expect(indexOf("project_root")).toBeLessThan(indexOf(kind));
    }
  });

  it("o total de pastas da árvore aprovada é exatamente 10 (raiz + coleção + projeto + 7 subpastas)", () => {
    expect(countFolderPlanNodes(plan)).toBe(10);
  });
});
