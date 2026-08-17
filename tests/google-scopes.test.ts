import { describe, expect, it } from "vitest";
import { checkGrantedScopes } from "@/server/google/scopes";
import {
  GOOGLE_DRIVE_FILE_SCOPE,
  GOOGLE_REQUIRED_SCOPES,
} from "@/server/google/config";

describe("checkGrantedScopes", () => {
  it("aceita exatamente o escopo drive.file esperado", () => {
    expect(checkGrantedScopes([GOOGLE_DRIVE_FILE_SCOPE])).toEqual({
      outcome: "ok",
    });
  });

  it("só há um escopo obrigatório nesta sessão (drive.file)", () => {
    expect(GOOGLE_REQUIRED_SCOPES).toEqual([GOOGLE_DRIVE_FILE_SCOPE]);
  });

  it("rejeita quando o escopo obrigatório está ausente", () => {
    const result = checkGrantedScopes([
      "https://www.googleapis.com/auth/drive.metadata.readonly",
    ]);
    expect(result).toEqual({
      outcome: "insufficient",
      missing: [GOOGLE_DRIVE_FILE_SCOPE],
    });
  });

  it("rejeita lista vazia de escopos", () => {
    expect(checkGrantedScopes([])).toEqual({
      outcome: "insufficient",
      missing: [GOOGLE_DRIVE_FILE_SCOPE],
    });
  });

  it("rejeita quando o Google concede um escopo mais amplo que o solicitado (drive completo)", () => {
    const result = checkGrantedScopes([
      GOOGLE_DRIVE_FILE_SCOPE,
      "https://www.googleapis.com/auth/drive",
    ]);
    expect(result.outcome).toBe("unexpected");
    if (result.outcome === "unexpected") {
      expect(result.extra).toEqual(["https://www.googleapis.com/auth/drive"]);
    }
  });

  it("rejeita escopos inesperados de perfil/e-mail que este app nunca solicita", () => {
    const result = checkGrantedScopes([
      GOOGLE_DRIVE_FILE_SCOPE,
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
    ]);
    expect(result.outcome).toBe("unexpected");
  });
});
