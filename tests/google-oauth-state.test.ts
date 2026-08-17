import { describe, expect, it } from "vitest";
import {
  GOOGLE_OAUTH_STATE_TTL_SECONDS,
  derivePkceCodeChallenge,
  generateOAuthState,
  generatePkceCodeVerifier,
  isOAuthStateExpired,
  parsePendingState,
  resolveSafeReturnPath,
  serializePendingState,
} from "@/server/google/state";
import type { GoogleOAuthPendingState } from "@/types/google";

function makePending(
  overrides: Partial<GoogleOAuthPendingState> = {},
): GoogleOAuthPendingState {
  return {
    state: generateOAuthState(),
    codeVerifier: generatePkceCodeVerifier(),
    userId: "user-1",
    organizationId: "org-1",
    returnPath: "/app/configuracoes/google",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("generateOAuthState / generatePkceCodeVerifier", () => {
  it("gera valores diferentes a cada chamada", () => {
    expect(generateOAuthState()).not.toBe(generateOAuthState());
    expect(generatePkceCodeVerifier()).not.toBe(generatePkceCodeVerifier());
  });

  it("gera o code_verifier no comprimento aceito pela RFC 7636 (43-128 caracteres)", () => {
    const verifier = generatePkceCodeVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("state é seguro para uso em URL (base64url, sem +, / ou =)", () => {
    const state = generateOAuthState();
    expect(state).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("derivePkceCodeChallenge", () => {
  it("é determinístico para o mesmo verifier (S256)", () => {
    const verifier = generatePkceCodeVerifier();
    expect(derivePkceCodeChallenge(verifier)).toBe(
      derivePkceCodeChallenge(verifier),
    );
  });

  it("challenges diferentes para verifiers diferentes", () => {
    expect(derivePkceCodeChallenge(generatePkceCodeVerifier())).not.toBe(
      derivePkceCodeChallenge(generatePkceCodeVerifier()),
    );
  });

  it("nunca devolve o próprio verifier (não é identidade)", () => {
    const verifier = generatePkceCodeVerifier();
    expect(derivePkceCodeChallenge(verifier)).not.toBe(verifier);
  });
});

describe("resolveSafeReturnPath", () => {
  it("aceita o caminho conhecido da tela de configuração do Google", () => {
    expect(resolveSafeReturnPath("/app/configuracoes/google")).toBe(
      "/app/configuracoes/google",
    );
  });

  it("nunca aceita um caminho arbitrário vindo de fora (proteção contra open redirect)", () => {
    expect(resolveSafeReturnPath("https://evil.example.com")).toBe(
      "/app/configuracoes/google",
    );
    expect(resolveSafeReturnPath("/app/rosa")).toBe(
      "/app/configuracoes/google",
    );
    expect(resolveSafeReturnPath("//evil.example.com")).toBe(
      "/app/configuracoes/google",
    );
  });

  it("cai no padrão seguro quando nulo", () => {
    expect(resolveSafeReturnPath(null)).toBe("/app/configuracoes/google");
  });
});

describe("isOAuthStateExpired", () => {
  it("não expirado logo após criado", () => {
    expect(isOAuthStateExpired(makePending())).toBe(false);
  });

  it("expirado depois do TTL", () => {
    const createdAt = new Date(
      Date.now() - (GOOGLE_OAUTH_STATE_TTL_SECONDS + 30) * 1000,
    ).toISOString();
    expect(isOAuthStateExpired(makePending({ createdAt }))).toBe(true);
  });

  it("trata um createdAt inválido/corrompido como expirado (falha fechado, nunca aberto)", () => {
    expect(
      isOAuthStateExpired(makePending({ createdAt: "não-é-uma-data" })),
    ).toBe(true);
  });
});

describe("serializePendingState / parsePendingState", () => {
  it("faz round trip preservando todos os campos", () => {
    const pending = makePending();
    const parsed = parsePendingState(serializePendingState(pending));
    expect(parsed).toEqual(pending);
  });

  it("rejeita um valor de cookie corrompido/adulterado em vez de lançar exceção", () => {
    expect(parsePendingState("not-valid-base64url-json!!!")).toBeNull();
  });

  it("rejeita um payload JSON válido mas com formato inesperado (campo faltando)", () => {
    const incomplete = Buffer.from(
      JSON.stringify({ state: "abc" }),
      "utf8",
    ).toString("base64url");
    expect(parsePendingState(incomplete)).toBeNull();
  });
});
