import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GoogleApiError,
  buildAuthorizationUrl,
  exchangeCodeForTokens,
  getDriveAboutMe,
  isGoogleApiError,
  refreshAccessToken,
  revokeGoogleToken,
} from "@/server/google/oauthClient";
import {
  GOOGLE_DRIVE_FILE_SCOPE,
  type GoogleOAuthConfig,
} from "@/server/google/config";

/**
 * Mocked coverage for the Google OAuth/Drive adapter — no real network
 * call, same convention as `tests/trello-adapter.test.ts`. Real
 * connection behavior can only be proven against the real Google API
 * (`npm run verify:google`), not simulated here.
 */

const CONFIG: GoogleOAuthConfig = {
  clientId: "test-client-id.apps.googleusercontent.com",
  clientSecret: "test-client-secret-value",
  redirectUri: "http://localhost:3000/api/google/oauth/callback",
};

function jsonResponse(body: unknown, init: { status?: number } = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildAuthorizationUrl", () => {
  it("inclui exatamente o escopo drive.file, offline access, state e PKCE S256", () => {
    const url = new URL(
      buildAuthorizationUrl(CONFIG, {
        state: "state-value-123",
        codeChallenge: "challenge-value-456",
        scopes: [GOOGLE_DRIVE_FILE_SCOPE],
      }),
    );

    expect(url.searchParams.get("scope")).toBe(GOOGLE_DRIVE_FILE_SCOPE);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBe("state-value-123");
    expect(url.searchParams.get("code_challenge")).toBe("challenge-value-456");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe(CONFIG.redirectUri);
    expect(url.searchParams.get("client_id")).toBe(CONFIG.clientId);
  });

  it("nunca inclui o client_secret na URL de autorização", () => {
    const url = buildAuthorizationUrl(CONFIG, {
      state: "s",
      codeChallenge: "c",
      scopes: [GOOGLE_DRIVE_FILE_SCOPE],
    });
    expect(url).not.toContain(CONFIG.clientSecret);
  });

  it("aponta para o endpoint oficial de autorização do Google", () => {
    const url = buildAuthorizationUrl(CONFIG, {
      state: "s",
      codeChallenge: "c",
      scopes: [GOOGLE_DRIVE_FILE_SCOPE],
    });
    expect(url.startsWith("https://accounts.google.com/o/oauth2/v2/auth")).toBe(
      true,
    );
  });
});

describe("exchangeCodeForTokens", () => {
  it("envia code, client_secret e code_verifier ao endpoint de token, nunca na URL", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        access_token: "temp-access-token",
        refresh_token: "real-refresh-token",
        expires_in: 3600,
        scope: GOOGLE_DRIVE_FILE_SCOPE,
        token_type: "Bearer",
      }),
    );

    const result = await exchangeCodeForTokens(
      CONFIG,
      "auth-code-value",
      "verifier-value",
    );

    expect(result).toEqual({
      accessToken: "temp-access-token",
      refreshToken: "real-refresh-token",
      expiresInSeconds: 3600,
      grantedScopes: [GOOGLE_DRIVE_FILE_SCOPE],
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain(CONFIG.clientSecret);
    expect(String(url)).not.toContain("auth-code-value");
    const body = init.body as URLSearchParams;
    expect(body.get("code")).toBe("auth-code-value");
    expect(body.get("client_secret")).toBe(CONFIG.clientSecret);
    expect(body.get("code_verifier")).toBe("verifier-value");
    expect(body.get("grant_type")).toBe("authorization_code");
  });

  it("devolve refreshToken null quando o Google não retorna um (nunca inventa um valor)", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        access_token: "temp-access-token",
        expires_in: 3600,
        scope: GOOGLE_DRIVE_FILE_SCOPE,
      }),
    );

    const result = await exchangeCodeForTokens(CONFIG, "code", "verifier");
    expect(result.refreshToken).toBeNull();
  });

  it("classifica invalid_grant (code reutilizado/verifier inválido) sem vazar o corpo bruto", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: "invalid_grant" }, { status: 400 }),
    );

    await expect(
      exchangeCodeForTokens(CONFIG, "code", "verifier"),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        isGoogleApiError(error) &&
        error.category === "invalid_grant" &&
        !error.message.includes(CONFIG.clientSecret)
      );
    });
  });

  it("resposta sem access_token vira invalid_response", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ scope: GOOGLE_DRIVE_FILE_SCOPE }),
    );

    await expect(
      exchangeCodeForTokens(CONFIG, "code", "verifier"),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleApiError(error) && error.category === "invalid_response",
    );
  });

  it("JSON malformado vira invalid_response, não uma exceção não tratada", async () => {
    fetchMock.mockResolvedValueOnce(new Response("not json", { status: 200 }));

    await expect(
      exchangeCodeForTokens(CONFIG, "code", "verifier"),
    ).rejects.toBeInstanceOf(GoogleApiError);
  });
});

describe("refreshAccessToken", () => {
  it("preserva a ausência de refresh token de substituição quando o Google não devolve um", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ access_token: "new-access-token", expires_in: 3600 }),
    );

    const result = await refreshAccessToken(CONFIG, "stored-refresh-token");

    expect(result.accessToken).toBe("new-access-token");
    expect(result.replacementRefreshToken).toBeNull();
  });

  it("expõe um refresh token de substituição quando o Google devolve um novo", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        access_token: "new-access-token",
        refresh_token: "brand-new-refresh-token",
        expires_in: 3600,
      }),
    );

    const result = await refreshAccessToken(CONFIG, "stored-refresh-token");
    expect(result.replacementRefreshToken).toBe("brand-new-refresh-token");
  });

  it("token revogado/expirado classifica como invalid_grant (chamador mapeia para needs_reauth)", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: "invalid_grant" }, { status: 400 }),
    );

    await expect(refreshAccessToken(CONFIG, "revoked-token")).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleApiError(error) && error.category === "invalid_grant",
    );
  });

  it("nunca envia o refresh token armazenado em nenhuma URL", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ access_token: "x", expires_in: 3600 }),
    );
    await refreshAccessToken(CONFIG, "super-secret-refresh-token");

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("super-secret-refresh-token");
  });
});

describe("getDriveAboutMe", () => {
  it("envia o access token só no cabeçalho Authorization Bearer", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        user: {
          emailAddress: "caio@example.com",
          displayName: "Caio",
          permissionId: "perm-1",
        },
      }),
    );

    const result = await getDriveAboutMe("temp-access-token");

    expect(result).toEqual({
      emailAddress: "caio@example.com",
      displayName: "Caio",
      permissionId: "perm-1",
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("temp-access-token");
    expect(init.headers.Authorization).toBe("Bearer temp-access-token");
  });

  it("só pede os campos mínimos de identidade (fields=user(...))", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        user: { emailAddress: "a@b.com", displayName: "A", permissionId: "1" },
      }),
    );
    await getDriveAboutMe("token");

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("fields=user");
    expect(String(url)).not.toContain("files");
  });

  it("chama exatamente o endpoint about.get do Drive", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        user: { emailAddress: "a@b.com", displayName: "A", permissionId: "1" },
      }),
    );
    await getDriveAboutMe("token");

    const [url] = fetchMock.mock.calls[0];
    expect(
      String(url).startsWith("https://www.googleapis.com/drive/v3/about"),
    ).toBe(true);
  });

  it("401 vira unauthorized", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    await expect(getDriveAboutMe("token")).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleApiError(error) && error.category === "unauthorized",
    );
  });

  it("resposta sem user.emailAddress vira invalid_response", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ user: {} }));
    await expect(getDriveAboutMe("token")).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleApiError(error) && error.category === "invalid_response",
    );
  });
});

describe("revokeGoogleToken", () => {
  it("succeeded=true quando o Google confirma a revogação", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    expect(await revokeGoogleToken("token")).toEqual({ succeeded: true });
  });

  it("nunca lança exceção — uma falha de rede vira succeeded:false (best-effort)", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    expect(await revokeGoogleToken("token")).toEqual({ succeeded: false });
  });

  it("succeeded=false quando o Google recusa a revogação", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 400 }));
    expect(await revokeGoogleToken("token")).toEqual({ succeeded: false });
  });
});
