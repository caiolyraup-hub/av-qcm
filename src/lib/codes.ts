/**
 * Validação e formatação de código de gestor (3 algarismos) e código de
 * projeto (5 algarismos). Funções puras, sem I/O — a geração real e a
 * garantia de unicidade/imutabilidade acontecem no banco (ver
 * `supabase/migrations/20260807000001_core_schema.sql`); este módulo só
 * garante que o formato exibido/recebido pela aplicação está correto.
 */

export const MANAGER_CODE_LENGTH = 3;
export const PROJECT_CODE_LENGTH = 5;

export const MANAGER_CODE_MIN = 1;
export const MANAGER_CODE_MAX = 999;
export const PROJECT_CODE_MIN = 1;
export const PROJECT_CODE_MAX = 99999;

/** Código de gestor reservado permanentemente para Caio Lyra. */
export const OWNER_MANAGER_CODE = "001";

const MANAGER_CODE_PATTERN = /^\d{3}$/;
const PROJECT_CODE_PATTERN = /^\d{5}$/;

export function isValidManagerCode(code: string): boolean {
  return MANAGER_CODE_PATTERN.test(code);
}

export function isValidProjectCode(code: string): boolean {
  return PROJECT_CODE_PATTERN.test(code);
}

export function formatManagerCode(value: number): string {
  if (
    !Number.isInteger(value) ||
    value < MANAGER_CODE_MIN ||
    value > MANAGER_CODE_MAX
  ) {
    throw new RangeError(
      `manager code number must be an integer between ${MANAGER_CODE_MIN} and ${MANAGER_CODE_MAX}, received ${value}`,
    );
  }

  return String(value).padStart(MANAGER_CODE_LENGTH, "0");
}

export function formatProjectCode(value: number): string {
  if (
    !Number.isInteger(value) ||
    value < PROJECT_CODE_MIN ||
    value > PROJECT_CODE_MAX
  ) {
    throw new RangeError(
      `project code number must be an integer between ${PROJECT_CODE_MIN} and ${PROJECT_CODE_MAX}, received ${value}`,
    );
  }

  return String(value).padStart(PROJECT_CODE_LENGTH, "0");
}
