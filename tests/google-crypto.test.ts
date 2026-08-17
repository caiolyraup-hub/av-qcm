import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import {
  CURRENT_GOOGLE_TOKEN_KEY_VERSION,
  GoogleDecryptionFailedError,
  GoogleEncryptionKeyVersionError,
  GoogleEncryptionNotConfiguredError,
  decryptGoogleRefreshToken,
  encryptGoogleRefreshToken,
} from "@/server/google/crypto";

/**
 * Real AES-256-GCM round trips against Node's built-in `crypto` — no
 * mocking, this is the actual algorithm the app uses. Never touches
 * network/database (session prompt requirement for encryption tests).
 */

const TEST_KEY = randomBytes(32).toString("base64");
const originalKey = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;

beforeEach(() => {
  process.env.GOOGLE_TOKEN_ENCRYPTION_KEY = TEST_KEY;
});

afterEach(() => {
  if (originalKey === undefined) {
    delete process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  } else {
    process.env.GOOGLE_TOKEN_ENCRYPTION_KEY = originalKey;
  }
});

describe("encryptGoogleRefreshToken / decryptGoogleRefreshToken", () => {
  it("faz round trip: decifra exatamente o texto original", () => {
    const plaintext = "1//0g-fake-refresh-token-value-abc123";
    const envelope = encryptGoogleRefreshToken(plaintext);

    expect(decryptGoogleRefreshToken(envelope)).toBe(plaintext);
  });

  it("nunca inclui o texto original em nenhum campo do envelope cifrado", () => {
    const plaintext = "1//0g-fake-refresh-token-value-abc123";
    const envelope = encryptGoogleRefreshToken(plaintext);

    expect(envelope.encryptedRefreshToken).not.toContain(plaintext);
    expect(JSON.stringify(envelope)).not.toContain(plaintext);
  });

  it("grava a versão de chave atual no envelope", () => {
    const envelope = encryptGoogleRefreshToken("token-x");
    expect(envelope.keyVersion).toBe(CURRENT_GOOGLE_TOKEN_KEY_VERSION);
  });

  it("gera um IV diferente a cada chamada, mesmo para o mesmo texto", () => {
    const a = encryptGoogleRefreshToken("token-repetido");
    const b = encryptGoogleRefreshToken("token-repetido");

    expect(a.iv).not.toBe(b.iv);
    expect(a.encryptedRefreshToken).not.toBe(b.encryptedRefreshToken);
  });

  it("falha fechado quando o ciphertext é alterado", () => {
    const envelope = encryptGoogleRefreshToken("token-x");
    const tampered = {
      ...envelope,
      encryptedRefreshToken: Buffer.from(
        "outro-valor-completamente-diferente",
      ).toString("base64"),
    };

    expect(() => decryptGoogleRefreshToken(tampered)).toThrow(
      GoogleDecryptionFailedError,
    );
  });

  it("falha fechado quando a auth tag é inválida", () => {
    const envelope = encryptGoogleRefreshToken("token-x");
    const tampered = {
      ...envelope,
      authTag: Buffer.alloc(16, 1).toString("base64"),
    };

    expect(() => decryptGoogleRefreshToken(tampered)).toThrow(
      GoogleDecryptionFailedError,
    );
  });

  it("falha fechado com a chave errada", () => {
    const envelope = encryptGoogleRefreshToken("token-x");
    process.env.GOOGLE_TOKEN_ENCRYPTION_KEY =
      randomBytes(32).toString("base64");

    expect(() => decryptGoogleRefreshToken(envelope)).toThrow(
      GoogleDecryptionFailedError,
    );
  });

  it("lança GoogleEncryptionNotConfiguredError quando a chave não está definida", () => {
    delete process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
    expect(() => encryptGoogleRefreshToken("token-x")).toThrow(
      GoogleEncryptionNotConfiguredError,
    );
  });

  it("lança GoogleEncryptionNotConfiguredError quando a chave não tem 32 bytes", () => {
    process.env.GOOGLE_TOKEN_ENCRYPTION_KEY =
      Buffer.from("chave-curta-demais").toString("base64");
    expect(() => encryptGoogleRefreshToken("token-x")).toThrow(
      GoogleEncryptionNotConfiguredError,
    );
  });

  it("rejeita uma versão de chave desconhecida em vez de tentar decifrar com a chave atual", () => {
    const envelope = encryptGoogleRefreshToken("token-x");
    const futureVersionEnvelope = { ...envelope, keyVersion: 999 };

    expect(() => decryptGoogleRefreshToken(futureVersionEnvelope)).toThrow(
      GoogleEncryptionKeyVersionError,
    );
  });

  it("nunca faz fallback para armazenamento em texto puro — não existe caminho sem cifra", () => {
    const source =
      encryptGoogleRefreshToken.toString() +
      decryptGoogleRefreshToken.toString();
    expect(source).not.toMatch(/plaintext.*store|store.*plaintext/i);
  });
});
