import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const page = read("src/app/app/configuracoes/google/page.tsx");
const actions = read("src/server/google/actions.ts");
const connection = read("src/server/google/connection.ts");
const queries = read("src/server/google/queries.ts");

describe("/app/configuracoes/google", () => {
  it("é Server Component dinâmico (nunca cacheado) — estado de conexão sempre reavaliado", () => {
    expect(page).toContain('export const dynamic = "force-dynamic"');
  });

  it("exige sessão e permissão google.view antes de renderizar qualquer conteúdo", () => {
    expect(page).toContain("getCurrentUser()");
    expect(page).toContain('hasPermission(user.roles, "google.view")');
    expect(page).toContain("<AccessDeniedState");
  });

  it("os controles de gerenciar (conectar/verificar/reautorizar/desconectar) exigem google.manage, não só google.view", () => {
    expect(page).toContain('hasPermission(user.roles, "google.manage")');
    expect(page).toMatch(/canManage[\s\S]*Conectar/);
  });

  it("usa a consulta real de conexão (getGoogleConnection), nunca dado fictício", () => {
    expect(page).toContain("getGoogleConnection()");
    expect(page).not.toMatch(/mock|fake|dummy|fixture/i);
  });

  it("desconectar exige uma caixa de confirmação explícita", () => {
    const disconnectFormStart = page.indexOf(
      "action={disconnectGoogleConnectionAction}",
    );
    const formSlice = page.slice(
      disconnectFormStart,
      disconnectFormStart + 800,
    );
    expect(formSlice).toContain('type="checkbox"');
    expect(formSlice).toContain('name="confirm"');
    expect(formSlice).toContain("required");
  });

  it("explica que desconectar interrompe operações futuras de Drive/Forms", () => {
    expect(page).toContain("Drive/Forms");
    expect(page).toMatch(/deixarão de funcionar/);
  });

  it("nunca renderiza um token, segredo, envelope cifrado, IV ou tag de autenticação", () => {
    for (const forbidden of [
      "refreshToken",
      "refresh_token",
      "accessToken",
      "access_token",
      "encryptedRefreshToken",
      "encrypted_refresh_token",
      "authTag",
      "auth_tag",
      "GOOGLE_CLIENT_SECRET",
      "GOOGLE_TOKEN_ENCRYPTION_KEY",
    ]) {
      expect(page).not.toContain(forbidden);
    }
  });

  it("nunca renderiza o valor de uma variável de ambiente diretamente", () => {
    expect(page).not.toMatch(/process\.env\.[A-Z_]+(?!.*isGoogle)/);
  });

  it("controles de gerenciar não aparecem quando google.manage falta (não depende de esconder botão como única barreira)", () => {
    expect(page).toMatch(/canManage\s*&&\s*configured/);
  });
});

describe("Server Actions do Google (src/server/google/actions.ts)", () => {
  it("toda ação exige google.manage antes de qualquer efeito", () => {
    const actionNames = [
      "verifyGoogleConnectionAction",
      "disconnectGoogleConnectionAction",
    ];
    for (const name of actionNames) {
      const start = actions.indexOf(`export async function ${name}`);
      const end = actions.indexOf("export async function", start + 10);
      const body = actions.slice(start, end === -1 ? undefined : end);
      expect(body).toContain("requireGoogleOwner()");
    }
  });

  it("desconectar rejeita a ausência de confirmação explícita antes de qualquer efeito", () => {
    const start = actions.indexOf("disconnectGoogleConnectionAction");
    const disconnectCallIndex = actions.indexOf(
      "disconnectGoogleConnection(connectionId)",
      start,
    );
    const confirmCheckIndex = actions.indexOf('confirm !== "true"', start);
    expect(confirmCheckIndex).toBeGreaterThan(-1);
    expect(confirmCheckIndex).toBeLessThan(disconnectCallIndex);
  });

  it("nunca usa a service role key na camada de aplicação", () => {
    expect(actions).not.toContain("service_role");
    expect(actions).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});

describe("orquestração de conexão (src/server/google/connection.ts)", () => {
  it("o access token nunca é persistido — só usado em memória para about.get/refresh", () => {
    expect(connection).not.toMatch(
      /upsert_google_connection[\s\S]{0,300}accessToken/,
    );
  });

  it("o refresh token em texto puro é limpo da variável local depois do uso (verify/disconnect)", () => {
    expect(connection).toContain("refreshToken = null");
  });

  it("uma falha de revogação no Google nunca bloqueia a desconexão local", () => {
    const start = connection.indexOf("disconnectGoogleConnection");
    const body = connection.slice(start);
    expect(body).toMatch(/catch[\s\S]{0,100}best-effort/i);
  });

  it("preserva o refresh token existente quando o Google não devolve um substituto no refresh", () => {
    expect(connection).toContain("replacementRefreshToken");
  });
});

describe("consultas seguras (src/server/google/queries.ts)", () => {
  it("nunca seleciona colunas do envelope cifrado — só metadados seguros", () => {
    expect(queries).not.toContain("encrypted_refresh_token");
    expect(queries).not.toContain("auth_tag");
  });

  it("nunca consulta a tabela de credenciais diretamente, só google_connections", () => {
    expect(queries).not.toMatch(
      /\.from\(\s*["']google_connection_credentials["']\s*\)/,
    );
    expect(queries).toContain('.from("google_connections")');
  });
});
