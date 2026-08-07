import { describe, expect, it } from "vitest";
import {
  formatManagerCode,
  formatProjectCode,
  isValidManagerCode,
  isValidProjectCode,
  MANAGER_CODE_MAX,
  OWNER_MANAGER_CODE,
  PROJECT_CODE_MAX,
} from "@/lib/codes";

describe("isValidManagerCode", () => {
  it("aceita códigos de exatamente 3 algarismos", () => {
    expect(isValidManagerCode("001")).toBe(true);
    expect(isValidManagerCode("042")).toBe(true);
    expect(isValidManagerCode("999")).toBe(true);
  });

  it("rejeita códigos fora do padrão de 3 algarismos", () => {
    expect(isValidManagerCode("1")).toBe(false);
    expect(isValidManagerCode("01")).toBe(false);
    expect(isValidManagerCode("0001")).toBe(false);
    expect(isValidManagerCode("abc")).toBe(false);
    expect(isValidManagerCode("-01")).toBe(false);
    expect(isValidManagerCode("")).toBe(false);
  });
});

describe("isValidProjectCode", () => {
  it("aceita códigos de exatamente 5 algarismos", () => {
    expect(isValidProjectCode("00001")).toBe(true);
    expect(isValidProjectCode("04217")).toBe(true);
    expect(isValidProjectCode("99999")).toBe(true);
  });

  it("rejeita códigos fora do padrão de 5 algarismos", () => {
    expect(isValidProjectCode("1")).toBe(false);
    expect(isValidProjectCode("0001")).toBe(false);
    expect(isValidProjectCode("000001")).toBe(false);
    expect(isValidProjectCode("abcde")).toBe(false);
    expect(isValidProjectCode("")).toBe(false);
  });
});

describe("formatManagerCode", () => {
  it("preenche com zeros à esquerda até 3 algarismos", () => {
    expect(formatManagerCode(1)).toBe("001");
    expect(formatManagerCode(42)).toBe("042");
    expect(formatManagerCode(999)).toBe("999");
  });

  it("o código do proprietário formatado é 001", () => {
    expect(formatManagerCode(1)).toBe(OWNER_MANAGER_CODE);
  });

  it("rejeita limites inválidos (zero, negativo, não inteiro, acima de 999)", () => {
    expect(() => formatManagerCode(0)).toThrow(RangeError);
    expect(() => formatManagerCode(-1)).toThrow(RangeError);
    expect(() => formatManagerCode(1.5)).toThrow(RangeError);
    expect(() => formatManagerCode(MANAGER_CODE_MAX + 1)).toThrow(RangeError);
  });
});

describe("formatProjectCode", () => {
  it("preenche com zeros à esquerda até 5 algarismos", () => {
    expect(formatProjectCode(1)).toBe("00001");
    expect(formatProjectCode(4217)).toBe("04217");
    expect(formatProjectCode(99999)).toBe("99999");
  });

  it("rejeita limites inválidos (zero, negativo, não inteiro, acima de 99999)", () => {
    expect(() => formatProjectCode(0)).toThrow(RangeError);
    expect(() => formatProjectCode(-1)).toThrow(RangeError);
    expect(() => formatProjectCode(2.2)).toThrow(RangeError);
    expect(() => formatProjectCode(PROJECT_CODE_MAX + 1)).toThrow(RangeError);
  });
});
