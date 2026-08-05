import { describe, expect, it } from "vitest";
import { buildHealthPayload } from "@/server/health";

describe("buildHealthPayload", () => {
  it("retorna estado ok com metadados públicos e sem campos sensíveis", () => {
    const fixedDate = new Date("2026-08-05T12:00:00.000Z");

    const payload = buildHealthPayload(fixedDate);

    expect(payload).toEqual({
      status: "ok",
      service: "av-qcm",
      environment: expect.any(String),
      timestamp: "2026-08-05T12:00:00.000Z",
    });
  });

  it("nunca expõe chaves sensíveis no payload", () => {
    const payload = buildHealthPayload(new Date());
    const forbiddenKeys = ["token", "key", "secret", "password", "credential"];

    const payloadKeys = Object.keys(payload).map((key) => key.toLowerCase());

    for (const forbidden of forbiddenKeys) {
      expect(payloadKeys).not.toContain(forbidden);
    }
  });

  it("usa a data injetada para gerar o timestamp em formato ISO 8601", () => {
    const fixedDate = new Date("2030-01-01T00:00:00.000Z");

    const payload = buildHealthPayload(fixedDate);

    expect(payload.timestamp).toBe(fixedDate.toISOString());
  });
});
