import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleFormsApiError } from "@/server/google/formsAdapter";
import type { GoogleFormRow } from "@/server/google/formsProvisioning";

const { getFormMock, getDriveFormFileMock } = vi.hoisted(() => ({
  getFormMock: vi.fn(),
  getDriveFormFileMock: vi.fn(),
}));

vi.mock("@/server/google/formsAdapter", async () => {
  const actual = await vi.importActual<
    typeof import("@/server/google/formsAdapter")
  >("@/server/google/formsAdapter");
  return {
    ...actual,
    getForm: getFormMock,
    getDriveFormFile: getDriveFormFileMock,
  };
});

const { checkFormDrift } = await import("@/server/google/formsDrift");

function makeRow(overrides: Partial<GoogleFormRow> = {}): GoogleFormRow {
  return {
    id: "row-1",
    organization_id: "org-1",
    google_connection_id: "conn-1",
    project_id: "project-1",
    destination_folder_mapping_id: "folder-1",
    form_kind: "onboarding",
    template_key: "client_onboarding",
    template_version: 1,
    template_digest: "digest-1",
    approved_title: "Onboarding QCM — 00001 — Empresa Exemplo",
    expected_drive_file_name: "00001 — Empresa Exemplo — Onboarding",
    actual_last_known_drive_file_name: null,
    external_form_id: "form-external-1",
    external_drive_file_id: "form-external-1",
    application_marker: "av-qcm-forms:marker-1",
    operation_id: null,
    temporary_document_name: "AV QCM — provisório — av-qcm-forms:marker-1",
    provisioning_state: "active_unpublished",
    publish_state: "unpublished",
    last_known_revision_id: null,
    last_verification_status: null,
    last_error_category: null,
    external_created_at: null,
    external_modified_at: null,
    reservation_expires_at: null,
    created_by: "user-1",
    last_verified_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    archived_at: null,
    ...overrides,
  } as GoogleFormRow;
}

function driveFile(overrides: Record<string, unknown> = {}) {
  return {
    id: "form-external-1",
    name: "00001 — Empresa Exemplo — Onboarding",
    mimeType: "application/vnd.google-apps.form",
    parents: ["parent-external-1"],
    trashed: false,
    appProperties: { avQcmFormMarker: "av-qcm-forms:marker-1" },
    createdTime: null,
    modifiedTime: null,
    ...overrides,
  };
}

function form(overrides: Record<string, unknown> = {}) {
  return {
    formId: "form-external-1",
    title: "Onboarding QCM — 00001 — Empresa Exemplo",
    documentTitle: null,
    revisionId: "rev-1",
    publishState: "unpublished",
    items: [],
    ...overrides,
  };
}

describe("checkFormDrift", () => {
  beforeEach(() => {
    getFormMock.mockReset();
    getDriveFormFileMock.mockReset();
  });

  it("in_sync quando tudo confere: mimeType, marcador, pai, nome, título e não publicado", async () => {
    getFormMock.mockResolvedValueOnce(form());
    getDriveFormFileMock.mockResolvedValueOnce(driveFile());

    const result = await checkFormDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.status).toBe("in_sync");
    expect(result.issues).toEqual([]);
  });

  it("missing quando o formulário não existe mais (404)", async () => {
    getFormMock.mockRejectedValueOnce(
      new GoogleFormsApiError("not_found", "GET /v1/forms/{id}", 404, "nf"),
    );

    const result = await checkFormDrift("token", makeRow(), null);
    expect(result.status).toBe("missing");
    expect(result.errorCategory).toBe("form_missing");
  });

  it("missing quando o arquivo no Drive está na lixeira", async () => {
    getFormMock.mockResolvedValueOnce(form());
    getDriveFormFileMock.mockResolvedValueOnce(driveFile({ trashed: true }));

    const result = await checkFormDrift("token", makeRow(), null);
    expect(result.status).toBe("missing");
    expect(result.errorCategory).toBe("trashed");
  });

  it("drift_detected e unexpectedly_published quando o formulário foi publicado manualmente", async () => {
    getFormMock.mockResolvedValueOnce(form({ publishState: "published" }));
    getDriveFormFileMock.mockResolvedValueOnce(driveFile());

    const result = await checkFormDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.status).toBe("drift_detected");
    expect(result.issues).toContain("unexpectedly_published");
  });

  it("drift_detected quando o título visível mudou", async () => {
    getFormMock.mockResolvedValueOnce(
      form({ title: "Título Editado Manualmente" }),
    );
    getDriveFormFileMock.mockResolvedValueOnce(driveFile());

    const result = await checkFormDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.issues).toContain("unexpected_title");
  });

  it("drift_detected quando a pasta-mãe não confere", async () => {
    getFormMock.mockResolvedValueOnce(form());
    getDriveFormFileMock.mockResolvedValueOnce(
      driveFile({ parents: ["outro-pai"] }),
    );

    const result = await checkFormDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.issues).toContain("wrong_parent");
  });

  it("drift_detected quando o marcador não confere", async () => {
    getFormMock.mockResolvedValueOnce(form());
    getDriveFormFileMock.mockResolvedValueOnce(
      driveFile({ appProperties: { avQcmFormMarker: "outro-marcador" } }),
    );

    const result = await checkFormDrift(
      "token",
      makeRow(),
      "parent-external-1",
    );
    expect(result.issues).toContain("marker_mismatch");
  });

  it("nunca chama nada além de leituras (forms.get + files.get) — nunca corrige automaticamente", async () => {
    getFormMock.mockResolvedValueOnce(form());
    getDriveFormFileMock.mockResolvedValueOnce(driveFile());

    await checkFormDrift("token", makeRow(), "parent-external-1");
    expect(getFormMock).toHaveBeenCalledTimes(1);
    expect(getDriveFormFileMock).toHaveBeenCalledTimes(1);
    expect(getFormMock).toHaveBeenCalledWith("token", "form-external-1");
  });

  it("error (não missing) quando a chamada falha por outro motivo (500)", async () => {
    getFormMock.mockRejectedValueOnce(
      new GoogleFormsApiError("server_error", "GET /v1/forms/{id}", 500, "se"),
    );

    const result = await checkFormDrift("token", makeRow(), null);
    expect(result.status).toBe("error");
  });
});
