import { describe, expect, it } from "vitest";
import {
  describeDriftStatus,
  describeDriveProvisioningError,
} from "@/server/google/driveErrors";

describe("describeDriveProvisioningError", () => {
  it("cobre as categorias de erro de provisionamento exigidas pela sessão", () => {
    const categories = [
      "not_configured",
      "no_connection",
      "revoked",
      "parent_not_ready",
      "reservation_in_progress",
      "ambiguous_mapping",
      "verification_failed",
      "duplicate_marker",
      "network_error",
      "provider_error",
    ];
    for (const category of categories) {
      const message = describeDriveProvisioningError(category);
      expect(message.length).toBeGreaterThan(0);
      expect(message).not.toBe(category);
    }
  });

  it("categoria desconhecida cai no fallback, nunca lança exceção", () => {
    expect(() =>
      describeDriveProvisioningError("categoria-inexistente"),
    ).not.toThrow();
    expect(describeDriveProvisioningError(null).length).toBeGreaterThan(0);
  });
});

describe("describeDriftStatus", () => {
  it("cobre in_sync, drift_detected, missing e error", () => {
    for (const status of ["in_sync", "drift_detected", "missing", "error"]) {
      expect(describeDriftStatus(status).length).toBeGreaterThan(0);
    }
  });

  it("nulo vira uma mensagem honesta de 'ainda não verificado', não um erro", () => {
    expect(describeDriftStatus(null)).toMatch(/não verificado/i);
  });
});
