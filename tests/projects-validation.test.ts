import { describe, expect, it } from "vitest";
import {
  isValidManagerCode,
  isValidProjectCode,
  validateProjectCreationInput,
  validateProjectTransferInput,
} from "@/lib/projects/validation";

describe("validação de criação de projeto (pura, sem banco)", () => {
  it("aceita o mínimo válido: nome de empresa e nome de decisor", () => {
    const result = validateProjectCreationInput({
      companyName: "Empresa Real Ltda",
      companySegment: null,
      decisionMakerName: "Fulano de Tal",
      decisionMakerContact: null,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.companyName).toBe("Empresa Real Ltda");
      expect(result.data.companySegment).toBeNull();
      expect(result.data.decisionMakerName).toBe("Fulano de Tal");
      expect(result.data.decisionMakerContact).toBeNull();
    }
  });

  it("rejeita nome de empresa em branco", () => {
    const result = validateProjectCreationInput({
      companyName: "   ",
      companySegment: null,
      decisionMakerName: "Fulano de Tal",
      decisionMakerContact: null,
    });

    expect(result.ok).toBe(false);
  });

  it("rejeita nome de decisor em branco", () => {
    const result = validateProjectCreationInput({
      companyName: "Empresa Real Ltda",
      companySegment: null,
      decisionMakerName: "",
      decisionMakerContact: null,
    });

    expect(result.ok).toBe(false);
  });

  it("normaliza espaços em volta do texto", () => {
    const result = validateProjectCreationInput({
      companyName: "  Empresa Real Ltda  ",
      companySegment: "  Varejo  ",
      decisionMakerName: "  Fulano de Tal  ",
      decisionMakerContact: null,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.companyName).toBe("Empresa Real Ltda");
      expect(result.data.companySegment).toBe("Varejo");
      expect(result.data.decisionMakerName).toBe("Fulano de Tal");
    }
  });

  it("rejeita nome de empresa acima do tamanho máximo", () => {
    const result = validateProjectCreationInput({
      companyName: "a".repeat(201),
      companySegment: null,
      decisionMakerName: "Fulano de Tal",
      decisionMakerContact: null,
    });

    expect(result.ok).toBe(false);
  });

  it("não valida um formato de contato específico (nenhuma regra documentada para isso)", () => {
    // decision_makers.contact_info é texto livre no schema (DATA_MODEL.md) —
    // esta validação não deve inventar uma exigência de e-mail/telefone que
    // o banco não documenta.
    const result = validateProjectCreationInput({
      companyName: "Empresa Real Ltda",
      companySegment: null,
      decisionMakerName: "Fulano de Tal",
      decisionMakerContact: "fale com a recepção, ramal 42",
    });

    expect(result.ok).toBe(true);
  });

  it("aceita apenas os quatro campos documentados — não existe um quinto campo aceito", () => {
    const input = {
      companyName: "Empresa Real Ltda",
      companySegment: null,
      decisionMakerName: "Fulano de Tal",
      decisionMakerContact: null,
    };

    const result = validateProjectCreationInput(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Object.keys(result.data).sort()).toEqual(
        [
          "companyName",
          "companySegment",
          "decisionMakerContact",
          "decisionMakerName",
        ].sort(),
      );
    }
  });
});

describe("códigos públicos: formato", () => {
  it("aceita exatamente 5 dígitos como project_code", () => {
    expect(isValidProjectCode("00001")).toBe(true);
    expect(isValidProjectCode("99999")).toBe(true);
  });

  it("rejeita project_code malformado", () => {
    expect(isValidProjectCode("1")).toBe(false);
    expect(isValidProjectCode("123456")).toBe(false);
    expect(isValidProjectCode("abcde")).toBe(false);
    expect(isValidProjectCode("00001; drop table projects;")).toBe(false);
  });

  it("aceita exatamente 3 dígitos como manager_code", () => {
    expect(isValidManagerCode("001")).toBe(true);
    expect(isValidManagerCode("999")).toBe(true);
  });

  it("rejeita manager_code malformado", () => {
    expect(isValidManagerCode("1")).toBe(false);
    expect(isValidManagerCode("0001")).toBe(false);
    expect(isValidManagerCode("abc")).toBe(false);
  });
});

describe("validação de atribuição/transferência (pura, sem banco)", () => {
  it("exige confirmação explícita — sem confirm=true, rejeita mesmo com dados válidos", () => {
    const result = validateProjectTransferInput({
      projectCode: "00001",
      managerCode: "002",
      reason: null,
      confirm: null,
    });

    expect(result.ok).toBe(false);
  });

  it("aceita quando código de projeto, código de gestor e confirmação são válidos", () => {
    const result = validateProjectTransferInput({
      projectCode: "00001",
      managerCode: "002",
      reason: "reorganização de carteira",
      confirm: "true",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.projectCode).toBe("00001");
      expect(result.data.managerCode).toBe("002");
      expect(result.data.reason).toBe("reorganização de carteira");
    }
  });

  it("rejeita código de projeto malformado mesmo com confirmação", () => {
    const result = validateProjectTransferInput({
      projectCode: "1",
      managerCode: "002",
      reason: null,
      confirm: "true",
    });

    expect(result.ok).toBe(false);
  });

  it("rejeita código de gestor malformado mesmo com confirmação", () => {
    const result = validateProjectTransferInput({
      projectCode: "00001",
      managerCode: "2",
      reason: null,
      confirm: "true",
    });

    expect(result.ok).toBe(false);
  });

  it("motivo é opcional", () => {
    const result = validateProjectTransferInput({
      projectCode: "00001",
      managerCode: "002",
      reason: null,
      confirm: "true",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reason).toBeNull();
    }
  });
});
