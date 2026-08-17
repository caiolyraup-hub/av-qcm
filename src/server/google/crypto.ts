import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM envelope for the Google refresh token, the first secret this
 * project persists in a table (Trello never does — src/server/trello/config.ts
 * reads its static key/token only from env vars). Ciphertext/IV/auth tag are
 * stored as separate base64 columns in private.google_connection_credentials
 * (supabase/migrations/20260817142759_add_google_workspace_connection.sql),
 * decrypted only here, only on the server, never sent to the browser.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;
const KEY_LENGTH_BYTES = 32;

/** Bumped only if GOOGLE_TOKEN_ENCRYPTION_KEY rotation is implemented (docs/GOOGLE_WORKSPACE.md). */
export const CURRENT_GOOGLE_TOKEN_KEY_VERSION = 1;

export class GoogleEncryptionNotConfiguredError extends Error {
  constructor() {
    super("GOOGLE_TOKEN_ENCRYPTION_KEY não configurada");
    this.name = "GoogleEncryptionNotConfiguredError";
  }
}

export class GoogleEncryptionKeyVersionError extends Error {
  constructor(keyVersion: number) {
    super(
      `versão de chave de criptografia do Google não suportada: ${keyVersion}`,
    );
    this.name = "GoogleEncryptionKeyVersionError";
  }
}

export class GoogleDecryptionFailedError extends Error {
  constructor() {
    super(
      "falha ao decifrar a credencial armazenada — chave incorreta ou dado corrompido",
    );
    this.name = "GoogleDecryptionFailedError";
  }
}

function getEncryptionKey(keyVersion: number): Buffer {
  if (keyVersion !== CURRENT_GOOGLE_TOKEN_KEY_VERSION) {
    throw new GoogleEncryptionKeyVersionError(keyVersion);
  }

  const raw = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  if (!raw) {
    throw new GoogleEncryptionNotConfiguredError();
  }

  let key: Buffer;
  try {
    key = Buffer.from(raw, "base64");
  } catch {
    throw new GoogleEncryptionNotConfiguredError();
  }

  if (key.length !== KEY_LENGTH_BYTES) {
    throw new GoogleEncryptionNotConfiguredError();
  }

  return key;
}

export interface EncryptedGoogleRefreshToken {
  encryptedRefreshToken: string;
  iv: string;
  authTag: string;
  keyVersion: number;
}

/** Encrypts a plaintext Google refresh token. Never logs or returns the plaintext. */
export function encryptGoogleRefreshToken(
  plaintext: string,
): EncryptedGoogleRefreshToken {
  const keyVersion = CURRENT_GOOGLE_TOKEN_KEY_VERSION;
  const key = getEncryptionKey(keyVersion);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedRefreshToken: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyVersion,
  };
}

/**
 * Decrypts a stored envelope. Fails closed: a wrong key, a modified
 * ciphertext, or an invalid auth tag all throw GoogleDecryptionFailedError
 * — there is no plaintext fallback path.
 */
export function decryptGoogleRefreshToken(
  envelope: EncryptedGoogleRefreshToken,
): string {
  const key = getEncryptionKey(envelope.keyVersion);

  try {
    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(envelope.iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(envelope.authTag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.encryptedRefreshToken, "base64")),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  } catch (error) {
    if (
      error instanceof GoogleEncryptionNotConfiguredError ||
      error instanceof GoogleEncryptionKeyVersionError
    ) {
      throw error;
    }
    throw new GoogleDecryptionFailedError();
  }
}
