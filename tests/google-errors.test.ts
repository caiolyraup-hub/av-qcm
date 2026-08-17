import { describe, expect, it } from "vitest";
import {
  describeGoogleCallbackError,
  describeGoogleVerificationError,
  mapGoogleRpcError,
  resolveGoogleErrorMessage,
} from "@/server/google/errors";

describe("mapGoogleRpcError", () => {
  it("mapeia uma mensagem conhecida do RPC para texto seguro em PT-BR", () => {
    expect(
      mapGoogleRpcError(
        "não autorizado a gerenciar a conexão com o google workspace",
      ),
    ).toMatch(/não autorizado/i);
  });

  it("nunca repassa uma mensagem desconhecida/técnica ao usuário", () => {
    const message = mapGoogleRpcError(
      'duplicate key value violates unique constraint "uq_google_connections_active_per_org"',
    );
    expect(message).not.toContain("uq_google_connections_active_per_org");
    expect(message).not.toContain("duplicate key");
  });

  it("mensagem nula/ausente cai no fallback seguro", () => {
    expect(mapGoogleRpcError(null)).not.toBe(null);
    expect(mapGoogleRpcError(undefined).length).toBeGreaterThan(0);
  });
});

describe("describeGoogleCallbackError", () => {
  it("cobre todas as categorias de falha de callback exigidas pela sessão", () => {
    const categories = [
      "access_denied",
      "missing_code",
      "missing_state",
      "state_expired",
      "state_mismatch",
      "state_reused",
      "invalid_verifier",
      "token_exchange_failed",
      "missing_refresh_token",
      "insufficient_scope",
      "unexpected_scope",
      "identity_mismatch",
      "session_mismatch",
      "malformed_response",
    ];

    for (const category of categories) {
      const message = describeGoogleCallbackError(category);
      expect(message.length).toBeGreaterThan(0);
      expect(message).not.toBe(category);
    }
  });

  it("categoria desconhecida cai no fallback, nunca lança exceção", () => {
    expect(() =>
      describeGoogleCallbackError("categoria-nao-existe"),
    ).not.toThrow();
    expect(describeGoogleCallbackError(null).length).toBeGreaterThan(0);
  });
});

describe("describeGoogleVerificationError", () => {
  it("cobre as categorias de falha de verificação/refresh exigidas pela sessão", () => {
    for (const category of [
      "revoked",
      "needs_reauth",
      "decryption_failed",
      "network_error",
      "provider_error",
    ]) {
      expect(describeGoogleVerificationError(category).length).toBeGreaterThan(
        0,
      );
    }
  });
});

describe("resolveGoogleErrorMessage", () => {
  it("resolve uma categoria de callback para texto seguro", () => {
    expect(resolveGoogleErrorMessage("state_mismatch")).not.toBe(
      "state_mismatch",
    );
  });

  it("resolve uma categoria de verificação para texto seguro", () => {
    expect(resolveGoogleErrorMessage("needs_reauth")).not.toBe("needs_reauth");
  });

  it("repassa uma sentença PT-BR já pronta (vinda de uma Server Action) sem alterar", () => {
    const sentence =
      "Sua conta não tem permissão para gerenciar a conexão com o Google Workspace.";
    expect(resolveGoogleErrorMessage(sentence)).toBe(sentence);
  });
});
