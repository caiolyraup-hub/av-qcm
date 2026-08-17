import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const authorizeRoute = read("src/app/api/google/oauth/authorize/route.ts");
const callbackRoute = read("src/app/api/google/oauth/callback/route.ts");

/**
 * Static source checks for the two OAuth Route Handlers — same convention
 * as `tests/trello-provisioning.test.ts` (reading source as text rather
 * than invoking the Next.js runtime with mocked cookies/requests, which
 * this project's test suite deliberately avoids — TESTING.md).
 */

describe("rota de autorização (/api/google/oauth/authorize)", () => {
  it("exige permissão google.manage antes de redirecionar ao Google", () => {
    expect(authorizeRoute).toContain(
      'hasPermission(user.roles, "google.manage")',
    );
  });

  it("redireciona para /login quando não há sessão", () => {
    expect(authorizeRoute).toContain("if (!user) {");
    expect(authorizeRoute).toContain("${origin}/login?next=");
  });

  it("gera state e PKCE code_verifier únicos por tentativa", () => {
    expect(authorizeRoute).toContain("generateOAuthState()");
    expect(authorizeRoute).toContain("generatePkceCodeVerifier()");
    expect(authorizeRoute).toContain("derivePkceCodeChallenge(codeVerifier)");
  });

  it("só solicita os escopos exigidos (GOOGLE_REQUIRED_SCOPES), nunca uma lista arbitrária", () => {
    expect(authorizeRoute).toContain("scopes: GOOGLE_REQUIRED_SCOPES");
  });

  it("o cookie de estado é HttpOnly, SameSite=Lax e expira em GOOGLE_OAUTH_STATE_TTL_SECONDS", () => {
    expect(authorizeRoute).toContain("httpOnly: true");
    expect(authorizeRoute).toContain('sameSite: "lax"');
    expect(authorizeRoute).toContain("maxAge: GOOGLE_OAUTH_STATE_TTL_SECONDS");
  });

  it("o cookie é Secure fora de desenvolvimento local", () => {
    expect(authorizeRoute).toContain(
      'secure: process.env.APP_ENV !== "development"',
    );
  });

  it("o state guarda o usuário, organização e caminho de retorno seguros", () => {
    expect(authorizeRoute).toContain("userId: user.appUserId");
    expect(authorizeRoute).toContain("organizationId: user.organizationId");
    expect(authorizeRoute).toContain("resolveSafeReturnPath(");
  });

  it("nunca loga ou imprime o client secret, o code_verifier ou o state gerado", () => {
    expect(authorizeRoute).not.toMatch(/console\.(log|error|warn)/);
  });
});

describe("rota de callback (/api/google/oauth/callback)", () => {
  it("trata negação de consentimento (?error=) sem chamar finalizeGoogleConnection", () => {
    const errorCheckIndex = callbackRoute.indexOf('searchParams.get("error")');
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    expect(errorCheckIndex).toBeGreaterThan(-1);
    expect(errorCheckIndex).toBeLessThan(finalizeIndex);
  });

  it("trata code ausente antes de chamar finalizeGoogleConnection", () => {
    const codeCheckIndex = callbackRoute.indexOf("if (!code)");
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    expect(codeCheckIndex).toBeGreaterThan(-1);
    expect(codeCheckIndex).toBeLessThan(finalizeIndex);
  });

  it("trata cookie de state ausente (expirado/reutilizado) antes de chamar finalizeGoogleConnection", () => {
    const cookieCheckIndex = callbackRoute.indexOf("if (!cookieValue)");
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    expect(cookieCheckIndex).toBeGreaterThan(-1);
    expect(cookieCheckIndex).toBeLessThan(finalizeIndex);
  });

  it("valida expiração do state antes de chamar finalizeGoogleConnection", () => {
    const expiredCheckIndex = callbackRoute.indexOf(
      "isOAuthStateExpired(pending)",
    );
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    expect(expiredCheckIndex).toBeGreaterThan(-1);
    expect(expiredCheckIndex).toBeLessThan(finalizeIndex);
  });

  it("compara o state da URL com o state do cookie antes de chamar finalizeGoogleConnection", () => {
    const mismatchCheckIndex = callbackRoute.indexOf("state !== pending.state");
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    expect(mismatchCheckIndex).toBeGreaterThan(-1);
    expect(mismatchCheckIndex).toBeLessThan(finalizeIndex);
  });

  it("valida que o usuário/organização da sessão atual confere com o state antes de chamar finalizeGoogleConnection", () => {
    const sessionCheckIndex = callbackRoute.indexOf(
      "user.appUserId !== pending.userId",
    );
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    expect(sessionCheckIndex).toBeGreaterThan(-1);
    expect(sessionCheckIndex).toBeLessThan(finalizeIndex);
  });

  it("sempre apaga o cookie de state, mesmo em caminho de sucesso (evita reuso)", () => {
    expect(callbackRoute).toContain(
      "cookieStore.delete(GOOGLE_OAUTH_STATE_COOKIE)",
    );
  });

  it("uma falha de state/callback nunca chega a chamar finalizeGoogleConnection sem todas as validações passarem antes", () => {
    // Todas as guard clauses (`return redirectWithError(...)`) precisam vir
    // antes da única chamada real a finalizeGoogleConnection no arquivo.
    const finalizeIndex = callbackRoute.indexOf("finalizeGoogleConnection(");
    const guardClauseCount = (
      callbackRoute
        .slice(0, finalizeIndex)
        .match(/return redirectWithError/g) ?? []
    ).length;
    expect(guardClauseCount).toBeGreaterThanOrEqual(5);
  });

  it("nunca loga ou imprime o code, o access token ou o refresh token", () => {
    expect(callbackRoute).not.toMatch(/console\.(log|error|warn)/);
  });

  it("PKCE: usa o code_verifier do cookie, nunca um valor vindo da query string do callback", () => {
    expect(callbackRoute).toContain("pending.codeVerifier");
    expect(callbackRoute).not.toMatch(/searchParams\.get\("code_verifier"\)/);
  });
});
