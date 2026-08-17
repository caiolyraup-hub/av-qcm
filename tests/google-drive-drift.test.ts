import { beforeEach, describe, expect, it, vi } from "vitest";
import { DriveApiError } from "@/server/google/driveAdapter";
import type { GoogleDriveFolderRow } from "@/server/google/driveProvisioning";

const { getDriveFolderMock } = vi.hoisted(() => ({
  getDriveFolderMock: vi.fn(),
}));

vi.mock("@/server/google/driveAdapter", async () => {
  const actual = await vi.importActual<
    typeof import("@/server/google/driveAdapter")
  >("@/server/google/driveAdapter");
  return { ...actual, getDriveFolder: getDriveFolderMock };
});

const { checkFolderDrift } = await import("@/server/google/driveDrift");

function makeRow(
  overrides: Partial<GoogleDriveFolderRow> = {},
): GoogleDriveFolderRow {
  return {
    id: "row-1",
    organization_id: "org-1",
    google_connection_id: "conn-1",
    project_id: "project-1",
    folder_kind: "project_root",
    parent_mapping_id: "parent-row-1",
    external_folder_id: "external-1",
    application_marker: "marker-1",
    expected_name: "00001 — Empresa Exemplo",
    actual_last_known_name: null,
    provisioning_state: "active",
    last_verification_status: null,
    external_created_at: null,
    external_modified_at: null,
    last_verified_at: null,
    last_error_category: null,
    operation_id: null,
    reservation_expires_at: null,
    created_by: "user-1",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    archived_at: null,
    ...overrides,
  } as GoogleDriveFolderRow;
}

describe("checkFolderDrift", () => {
  beforeEach(() => {
    getDriveFolderMock.mockReset();
  });

  it("in_sync quando tudo confere: mimeType, marcador, pai e nome", async () => {
    getDriveFolderMock.mockResolvedValueOnce({
      id: "external-1",
      name: "00001 — Empresa Exemplo",
      mimeType: "application/vnd.google-apps.folder",
      parents: ["parent-external-1"],
      trashed: false,
      appProperties: { avQcmMarker: "marker-1" },
      createdTime: null,
      modifiedTime: null,
    });

    const result = await checkFolderDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result).toEqual({
      mappingId: "row-1",
      status: "in_sync",
      issues: [],
      errorCategory: null,
      observedName: "00001 — Empresa Exemplo",
    });
  });

  it("missing quando a pasta está na lixeira", async () => {
    getDriveFolderMock.mockResolvedValueOnce({
      id: "external-1",
      name: "00001 — Empresa Exemplo",
      mimeType: "application/vnd.google-apps.folder",
      parents: [],
      trashed: true,
      appProperties: {},
      createdTime: null,
      modifiedTime: null,
    });

    const result = await checkFolderDrift("token", makeRow(), null);
    expect(result.status).toBe("missing");
    expect(result.errorCategory).toBe("trashed");
  });

  it("missing quando a pasta não existe mais (404)", async () => {
    getDriveFolderMock.mockRejectedValueOnce(
      new DriveApiError("not_found", "GET /files/{id}", 404, "not found"),
    );

    const result = await checkFolderDrift("token", makeRow(), null);
    expect(result.status).toBe("missing");
  });

  it("drift_detected quando o marcador não confere", async () => {
    getDriveFolderMock.mockResolvedValueOnce({
      id: "external-1",
      name: "00001 — Empresa Exemplo",
      mimeType: "application/vnd.google-apps.folder",
      parents: ["parent-external-1"],
      trashed: false,
      appProperties: { avQcmMarker: "marcador-diferente" },
      createdTime: null,
      modifiedTime: null,
    });

    const result = await checkFolderDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.status).toBe("drift_detected");
    expect(result.issues).toContain("marker_mismatch");
  });

  it("drift_detected quando a pasta-mãe não confere", async () => {
    getDriveFolderMock.mockResolvedValueOnce({
      id: "external-1",
      name: "00001 — Empresa Exemplo",
      mimeType: "application/vnd.google-apps.folder",
      parents: ["outro-pai"],
      trashed: false,
      appProperties: { avQcmMarker: "marker-1" },
      createdTime: null,
      modifiedTime: null,
    });

    const result = await checkFolderDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.issues).toContain("wrong_parent");
  });

  it("drift_detected quando o nome mudou (renomeação manual)", async () => {
    getDriveFolderMock.mockResolvedValueOnce({
      id: "external-1",
      name: "Nome Renomeado Manualmente",
      mimeType: "application/vnd.google-apps.folder",
      parents: [],
      trashed: false,
      appProperties: { avQcmMarker: "marker-1" },
      createdTime: null,
      modifiedTime: null,
    });

    const result = await checkFolderDrift("token", makeRow(), null);
    expect(result.issues).toContain("unexpected_name");
  });

  it("error quando a chamada falha por outro motivo (não 404)", async () => {
    getDriveFolderMock.mockRejectedValueOnce(
      new DriveApiError("server_error", "GET /files/{id}", 500, "server error"),
    );

    const result = await checkFolderDrift("token", makeRow(), null);
    expect(result.status).toBe("error");
    expect(result.errorCategory).toBe("server_error");
  });

  it("nunca chama nada além de uma leitura (getDriveFolder) — nunca corrige automaticamente", async () => {
    getDriveFolderMock.mockResolvedValueOnce({
      id: "external-1",
      name: "Nome Diferente",
      mimeType: "application/vnd.google-apps.folder",
      parents: [],
      trashed: false,
      appProperties: {},
      createdTime: null,
      modifiedTime: null,
    });

    await checkFolderDrift("token", makeRow(), null);
    expect(getDriveFolderMock).toHaveBeenCalledTimes(1);
    expect(getDriveFolderMock).toHaveBeenCalledWith("token", "external-1");
  });
});
