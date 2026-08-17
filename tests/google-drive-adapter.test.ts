import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DriveApiError,
  DRIVE_FOLDER_MIME_TYPE,
  createDriveFolder,
  findDriveFolderByMarker,
  generateDriveFolderIds,
  getDriveFolder,
  isDriveApiError,
  withDriveRetry,
} from "@/server/google/driveAdapter";

/**
 * Mocked coverage for the Drive folder adapter — no real network call,
 * same convention as `tests/google-oauth-client.test.ts`. Real behavior
 * against the real Drive API can only be proven by `npm run verify:drive`
 * and the explicitly authorized real provisioning run, not simulated
 * here.
 */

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

describe("generateDriveFolderIds", () => {
  it("chama GET /files/generateIds pedindo o espaço 'drive' e o tipo 'files'", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        ids: ["id-1"],
        space: "drive",
        kind: "drive#generatedIds",
      }),
    );

    const result = await generateDriveFolderIds("token", 1);

    expect(result.ids).toEqual(["id-1"]);
    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/generateIds");
    expect(String(url)).toContain("space=drive");
    expect(String(url)).toContain("type=files");
  });

  it("nunca envia o access token na URL, só no cabeçalho", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ids: ["id-1"] }));
    await generateDriveFolderIds("super-secret-token", 1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("super-secret-token");
    expect(init.headers.Authorization).toBe("Bearer super-secret-token");
  });

  it("resposta sem ids vira invalid_response", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}));
    await expect(generateDriveFolderIds("token")).rejects.toSatisfy(
      (error: unknown) =>
        isDriveApiError(error) && error.category === "invalid_response",
    );
  });
});

describe("createDriveFolder", () => {
  it("cria com o mimeType de pasta, o id pré-gerado, um único parent e appProperties opacas", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "folder-id-1",
        name: "00001 — Empresa Exemplo",
        mimeType: DRIVE_FOLDER_MIME_TYPE,
        parents: ["parent-id"],
        trashed: false,
        appProperties: { avQcmMarker: "marker-1" },
      }),
    );

    const result = await createDriveFolder("token", {
      id: "folder-id-1",
      name: "00001 — Empresa Exemplo",
      parentId: "parent-id",
      appProperties: {
        avQcmMarker: "marker-1",
        avQcmFolderKind: "project_root",
        avQcmSchemaVersion: "1",
      },
    });

    expect(result.id).toBe("folder-id-1");
    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body.mimeType).toBe(DRIVE_FOLDER_MIME_TYPE);
    expect(body.id).toBe("folder-id-1");
    expect(body.parents).toEqual(["parent-id"]);
    expect(body.appProperties).toEqual({
      avQcmMarker: "marker-1",
      avQcmFolderKind: "project_root",
      avQcmSchemaVersion: "1",
    });
  });

  it("omite parents para a pasta raiz (parentId null)", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "root-id",
        name: "AV QCM",
        mimeType: DRIVE_FOLDER_MIME_TYPE,
        parents: [],
        trashed: false,
        appProperties: {},
      }),
    );

    await createDriveFolder("token", {
      id: "root-id",
      name: "AV QCM",
      parentId: null,
      appProperties: {},
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body.parents).toBeUndefined();
  });

  it("usa ignoreDefaultVisibility=true defensivamente", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "id",
        name: "n",
        mimeType: DRIVE_FOLDER_MIME_TYPE,
        parents: [],
        trashed: false,
        appProperties: {},
      }),
    );
    await createDriveFolder("token", {
      id: "id",
      name: "n",
      parentId: null,
      appProperties: {},
    });

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("ignoreDefaultVisibility=true");
  });

  it("nunca envia corpo de mídia/upload — só metadados", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "id",
        name: "n",
        mimeType: DRIVE_FOLDER_MIME_TYPE,
        parents: [],
        trashed: false,
        appProperties: {},
      }),
    );
    await createDriveFolder("token", {
      id: "id",
      name: "n",
      parentId: null,
      appProperties: {},
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("classifica 403 como forbidden sem vazar o token na mensagem", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 403 }));
    await expect(
      createDriveFolder("secret-token", {
        id: "id",
        name: "n",
        parentId: null,
        appProperties: {},
      }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isDriveApiError(error) &&
        error.category === "forbidden" &&
        !error.message.includes("secret-token"),
    );
  });
});

describe("getDriveFolder", () => {
  it("pede só os campos mínimos necessários", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "id",
        name: "n",
        mimeType: DRIVE_FOLDER_MIME_TYPE,
        parents: [],
        trashed: false,
        appProperties: {},
      }),
    );
    await getDriveFolder("token", "id");

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("fields=");
    expect(String(url)).not.toContain("fields=*");
  });

  it("404 vira not_found, distinto de trashed:true", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 404 }));
    await expect(getDriveFolder("token", "id")).rejects.toSatisfy(
      (error: unknown) =>
        isDriveApiError(error) && error.category === "not_found",
    );
  });
});

describe("findDriveFolderByMarker", () => {
  it("busca por appProperties, mimeType de pasta e trashed=false", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ files: [] }));
    await findDriveFolderByMarker("token", "marker-value");

    const [url] = fetchMock.mock.calls[0];
    const decoded = decodeURIComponent(String(url).replace(/\+/g, " "));
    expect(decoded).toContain(
      "appProperties has { key='avQcmMarker' and value='marker-value' }",
    );
    expect(decoded).toContain(`mimeType='${DRIVE_FOLDER_MIME_TYPE}'`);
    expect(decoded).toContain("trashed=false");
  });

  it("nenhum resultado vira outcome 'none'", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ files: [] }));
    expect(await findDriveFolderByMarker("token", "marker")).toEqual({
      outcome: "none",
    });
  });

  it("um resultado vira outcome 'found'", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        files: [
          {
            id: "id-1",
            name: "n",
            mimeType: DRIVE_FOLDER_MIME_TYPE,
            parents: [],
            trashed: false,
            appProperties: {},
          },
        ],
      }),
    );
    const result = await findDriveFolderByMarker("token", "marker");
    expect(result.outcome).toBe("found");
  });

  it("mais de um resultado vira outcome 'ambiguous', nunca escolhe um automaticamente", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        files: [
          {
            id: "id-1",
            name: "n1",
            mimeType: DRIVE_FOLDER_MIME_TYPE,
            parents: [],
            trashed: false,
            appProperties: {},
          },
          {
            id: "id-2",
            name: "n2",
            mimeType: DRIVE_FOLDER_MIME_TYPE,
            parents: [],
            trashed: false,
            appProperties: {},
          },
        ],
      }),
    );
    const result = await findDriveFolderByMarker("token", "marker");
    expect(result).toEqual({ outcome: "ambiguous", count: 2 });
  });

  it("escapa aspas simples no marcador antes de montar a query", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ files: [] }));
    await findDriveFolderByMarker("token", "marker'with'quotes");

    const [url] = fetchMock.mock.calls[0];
    const decoded = decodeURIComponent(String(url).replace(/\+/g, " "));
    expect(decoded).toContain("marker\\'with\\'quotes");
  });
});

describe("withDriveRetry", () => {
  it("tenta de novo em erro retryable (rate_limited) e eventualmente sucede", async () => {
    let attempts = 0;
    const fn = vi.fn(async () => {
      attempts += 1;
      if (attempts < 2) {
        throw new DriveApiError("rate_limited", "GET /x", 429, "rate limited");
      }
      return "ok";
    });

    const result = await withDriveRetry(fn, { maxAttempts: 3, baseDelayMs: 1 });
    expect(result).toBe("ok");
    expect(attempts).toBe(2);
  });

  it("nunca tenta de novo em erro não-retryable (forbidden)", async () => {
    let attempts = 0;
    const fn = vi.fn(async () => {
      attempts += 1;
      throw new DriveApiError("forbidden", "GET /x", 403, "forbidden");
    });

    await expect(
      withDriveRetry(fn, { maxAttempts: 3, baseDelayMs: 1 }),
    ).rejects.toThrow();
    expect(attempts).toBe(1);
  });

  it("é limitado — nunca tenta mais que maxAttempts vezes", async () => {
    let attempts = 0;
    const fn = vi.fn(async () => {
      attempts += 1;
      throw new DriveApiError("server_error", "GET /x", 500, "server error");
    });

    await expect(
      withDriveRetry(fn, { maxAttempts: 3, baseDelayMs: 1 }),
    ).rejects.toThrow();
    expect(attempts).toBe(3);
  });
});
