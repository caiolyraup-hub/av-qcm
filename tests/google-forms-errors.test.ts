import { describe, expect, it } from "vitest";
import {
  describeFormsDriftIssue,
  describeFormsDriftStatus,
  describeFormsProvisioningError,
} from "@/server/google/formsErrors";

describe("describeFormsProvisioningError", () => {
  it("cobre as categorias de erro de provisionamento exigidas pela sessão", () => {
    const categories = [
      "not_configured",
      "no_connection",
      "revoked",
      "folder_not_ready",
      "reservation_in_progress",
      "ambiguous_mapping",
      "duplicate_marker",
      "verification_failed",
      "archived",
      "network_error",
      "provider_error",
    ];
    for (const category of categories) {
      const message = describeFormsProvisioningError(category);
      expect(message.length).toBeGreaterThan(0);
      expect(message).not.toBe(category);
    }
  });

  it("categoria desconhecida cai no fallback, nunca lança exceção", () => {
    expect(() =>
      describeFormsProvisioningError("categoria-inexistente"),
    ).not.toThrow();
    expect(describeFormsProvisioningError(null).length).toBeGreaterThan(0);
  });
});

describe("describeFormsDriftStatus", () => {
  it("cobre in_sync, drift_detected, missing e error", () => {
    for (const status of ["in_sync", "drift_detected", "missing", "error"]) {
      expect(describeFormsDriftStatus(status).length).toBeGreaterThan(0);
    }
  });

  it("nulo vira uma mensagem honesta de 'ainda não verificado', não um erro", () => {
    expect(describeFormsDriftStatus(null)).toMatch(/não verificado/i);
  });
});

describe("describeFormsDriftIssue", () => {
  it("cobre publicação inesperada, marcador, pasta-mãe e nome/título divergentes", () => {
    for (const issue of [
      "wrong_parent",
      "marker_mismatch",
      "unexpected_title",
      "unexpectedly_published",
      "unexpected_drive_file_name",
    ]) {
      expect(describeFormsDriftIssue(issue).length).toBeGreaterThan(0);
      expect(describeFormsDriftIssue(issue)).not.toBe(issue);
    }
  });

  it("uma issue desconhecida devolve a própria chave, nunca lança exceção", () => {
    expect(describeFormsDriftIssue("issue-inexistente")).toBe(
      "issue-inexistente",
    );
  });
});
