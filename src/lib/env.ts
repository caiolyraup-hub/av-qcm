/**
 * Resolve o nome do ambiente atual sem expor nenhum valor sensível.
 * Usa APP_ENV quando definido; caso contrário recorre ao NODE_ENV padrão do Node/Next.js.
 */
export function getPublicEnvironment(): string {
  return process.env.APP_ENV ?? process.env.NODE_ENV ?? "development";
}
