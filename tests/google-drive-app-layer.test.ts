import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const page = read("src/app/app/configuracoes/google/drive/page.tsx");
const actions = read("src/server/google/driveActions.ts");
const provisioning = read("src/server/google/driveProvisioning.ts");

describe("/app/configuracoes/google/drive", () => {
  it("é Server Component dinâmico (nunca cacheado) — estado das pastas sempre reavaliado", () => {
    expect(page).toContain('export const dynamic = "force-dynamic"');
  });

  it("exige sessão e permissão google.view antes de renderizar qualquer conteúdo", () => {
    expect(page).toContain("getCurrentUser()");
    expect(page).toContain('hasPermission(user.roles, "google.view")');
    expect(page).toContain("<AccessDeniedState");
  });

  it("o formulário de provisionamento só aparece para google.manage", () => {
    expect(page).toContain('hasPermission(user.roles, "google.manage")');
    expect(page).toMatch(/canManage[\s\S]*provisionProjectFoldersAction/);
  });

  it("administrador vê a árvore mas nunca o formulário de provisionar (mensagem explicando que só owner confirma)", () => {
    expect(page).toMatch(
      /Só o proprietário pode confirmar o provisionamento real/,
    );
  });

  it("a pré-visualização nunca provisiona nada — o formulário GET só navega, o POST é uma ação separada", () => {
    const previewFormIndex = page.indexOf('method="get"');
    expect(previewFormIndex).toBeGreaterThan(-1);
    const provisionFormIndex = page.indexOf(
      "action={provisionProjectFoldersAction}",
    );
    expect(provisionFormIndex).toBeGreaterThan(previewFormIndex);
  });

  it("o formulário de provisionar exige confirmação explícita nomeando conta, projeto e nomes das pastas", () => {
    const formStart = page.indexOf("action={provisionProjectFoldersAction}");
    const formSlice = page.slice(formStart, formStart + 2200);
    expect(formSlice).toContain('type="checkbox"');
    expect(formSlice).toContain('name="confirm"');
    expect(formSlice).toContain("required");
    expect(formSlice).toMatch(/connection\.googleAccountEmail/);
    expect(formSlice).toMatch(/project\.projectCode/);
  });

  it("nunca oferece excluir, mover, renomear, compartilhar ou provisionar todos os projetos de uma vez", () => {
    expect(page).not.toMatch(
      /apagar|excluir|mover para|compartilhar|provisionar todos/i,
    );
  });

  it("nunca renderiza token, segredo ou valor de variável de ambiente", () => {
    for (const forbidden of [
      "refreshToken",
      "refresh_token",
      "accessToken",
      "access_token",
      "GOOGLE_CLIENT_SECRET",
      "GOOGLE_TOKEN_ENCRYPTION_KEY",
    ]) {
      expect(page).not.toContain(forbidden);
    }
  });

  it("o link para a pasta real no Drive só é mostrado depois que a pasta está active", () => {
    expect(page).toMatch(
      /existing\?\.provisioning_state === "active"[\s\S]{0,200}drive\.google\.com/,
    );
  });
});

describe("Server Actions de provisionamento (src/server/google/driveActions.ts)", () => {
  it("toda ação exige google.manage antes de qualquer efeito", () => {
    for (const name of [
      "provisionProjectFoldersAction",
      "verifyDriveTreeAction",
    ]) {
      const start = actions.indexOf(`export async function ${name}`);
      const end = actions.indexOf("export async function", start + 10);
      const body = actions.slice(start, end === -1 ? undefined : end);
      expect(body).toContain("requireGoogleOwner()");
    }
  });

  it("provisionar rejeita a ausência de confirmação explícita antes de chamar provisionProjectFolderTree", () => {
    const start = actions.indexOf("provisionProjectFoldersAction");
    const confirmCheckIndex = actions.indexOf('confirm !== "true"', start);
    const callIndex = actions.indexOf("provisionProjectFolderTree(", start);
    expect(confirmCheckIndex).toBeGreaterThan(-1);
    expect(confirmCheckIndex).toBeLessThan(callIndex);
  });

  it("nunca usa a service role key na camada de aplicação", () => {
    expect(actions).not.toContain("service_role");
    expect(actions).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});

describe("orquestração de provisionamento (src/server/google/driveProvisioning.ts)", () => {
  it("uma pasta já ativa é sempre devolvida sem chamar o Drive de novo (idempotência de repetir o provisionamento)", () => {
    expect(provisioning).toContain('existing?.provisioning_state === "active"');
  });

  it("um filho nunca é provisionado antes de a pasta-mãe existir (parent_not_ready bloqueia)", () => {
    expect(provisioning).toContain("parent_not_ready");
    expect(provisioning).toMatch(
      /folderKind !== "root" && !ctx\.parentExternalId/,
    );
  });

  it("uma falha ambígua de rede tenta recuperar pelo ID exato antes de recorrer à busca por marcador", () => {
    const start = provisioning.indexOf("async function recoverAmbiguousCreate");
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    const getDriveFolderIndex = body.indexOf("getDriveFolder(");
    const markerSearchIndex = body.indexOf("findDriveFolderByMarker(");
    expect(getDriveFolderIndex).toBeGreaterThan(-1);
    expect(markerSearchIndex).toBeGreaterThan(getDriveFolderIndex);
  });

  it("nunca cria uma segunda pasta 'para garantir' depois de uma falha ambígua — sempre verifica antes", () => {
    const start = provisioning.indexOf("async function recoverAmbiguousCreate");
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    expect(body).not.toContain("createDriveFolder(");
  });

  it("um marcador duplicado nunca é resolvido automaticamente — sempre vira ambíguo", () => {
    expect(provisioning).toContain(
      'outcome: "error", category: "duplicate_marker"',
    );

    const finalStateStart = provisioning.indexOf("const finalState");
    const finalStateEnd = provisioning.indexOf(
      ";",
      provisioning.indexOf("await finalizeAttempt", finalStateStart),
    );
    const finalStateBlock = provisioning.slice(finalStateStart, finalStateEnd);
    expect(finalStateBlock).toContain('"duplicate_marker"');
    expect(finalStateBlock).toContain('"ambiguous"');
  });

  it("cada chamada real ao Drive passa por withDriveRetry (backoff limitado)", () => {
    expect(provisioning).toMatch(
      /withDriveRetry\(\(\) =>\s*generateDriveFolderIds/,
    );
    expect(provisioning).toMatch(/withDriveRetry\(\(\) =>\s*createDriveFolder/);
  });

  it("o access token nunca é persistido — só usado em memória durante o provisionamento", () => {
    expect(provisioning).not.toMatch(
      /upsert_google_connection[\s\S]{0,200}accessToken/,
    );
    expect(provisioning).not.toContain("INSERT INTO");
  });
});
