import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const page = read("src/app/app/configuracoes/google/forms/page.tsx");
const actions = read("src/server/google/formsActions.ts");
const provisioning = read("src/server/google/formsProvisioning.ts");

describe("/app/configuracoes/google/forms", () => {
  it("é Server Component dinâmico (nunca cacheado) — estado do formulário sempre reavaliado", () => {
    expect(page).toContain('export const dynamic = "force-dynamic"');
  });

  it("exige sessão e permissão google.view antes de renderizar qualquer conteúdo", () => {
    expect(page).toContain("getCurrentUser()");
    expect(page).toContain('hasPermission(user.roles, "google.view")');
    expect(page).toContain("<AccessDeniedState");
  });

  it("o formulário de provisionamento só aparece para google.manage", () => {
    expect(page).toContain('hasPermission(user.roles, "google.manage")');
    expect(page).toMatch(/canManage[\s\S]*provisionOnboardingFormAction/);
  });

  it("administrador vê o preview mas nunca o botão de provisionar (mensagem explicando que só owner confirma)", () => {
    expect(page).toMatch(
      /Só o proprietário pode confirmar o provisionamento real/,
    );
  });

  it("a pré-visualização nunca provisiona nada — o formulário GET só navega, o POST é uma ação separada", () => {
    const previewFormIndex = page.indexOf('method="get"');
    expect(previewFormIndex).toBeGreaterThan(-1);
    const provisionFormIndex = page.indexOf(
      "action={provisionOnboardingFormAction}",
    );
    expect(provisionFormIndex).toBeGreaterThan(previewFormIndex);
  });

  it("o formulário de provisionar exige confirmação explícita nomeando conta, projeto, template e contagem de perguntas", () => {
    const formStart = page.indexOf("action={provisionOnboardingFormAction}");
    const formSlice = page.slice(formStart, formStart + 2600);
    expect(formSlice).toContain('type="checkbox"');
    expect(formSlice).toContain('name="confirm"');
    expect(formSlice).toContain("required");
    expect(formSlice).toMatch(/connection\.googleAccountEmail/);
    expect(formSlice).toMatch(/project\.projectCode/);
    expect(formSlice).toMatch(/ONBOARDING_TOTAL_QUESTIONS/);
    expect(formSlice).toMatch(/não publicado/);
  });

  it("mostra o template completo (seções e perguntas) e o total de seções/perguntas na prévia", () => {
    expect(page).toContain("ONBOARDING_FORM_SECTIONS");
    expect(page).toContain("ONBOARDING_FORM_QUESTIONS");
    expect(page).toContain("ONBOARDING_TOTAL_SECTIONS");
    expect(page).toContain("ONBOARDING_FORM_INTRO_NOTICE");
  });

  it("nunca oferece publicar, apagar, mover, renomear, compartilhar ou editar perguntas diretamente", () => {
    expect(page).not.toMatch(
      /publicar|apagar|excluir|mover para|compartilhar|editar pergunta/i,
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
});

describe("Server Actions de provisionamento (src/server/google/formsActions.ts)", () => {
  it("toda ação exige google.manage antes de qualquer efeito", () => {
    for (const name of [
      "provisionOnboardingFormAction",
      "verifyFormsTreeAction",
    ]) {
      const start = actions.indexOf(`export async function ${name}`);
      const end = actions.indexOf("export async function", start + 10);
      const body = actions.slice(start, end === -1 ? undefined : end);
      expect(body).toContain("requireGoogleOwner()");
    }
  });

  it("provisionar rejeita a ausência de confirmação explícita antes de chamar provisionOnboardingForm", () => {
    const start = actions.indexOf("provisionOnboardingFormAction");
    const confirmCheckIndex = actions.indexOf('confirm !== "true"', start);
    const callIndex = actions.indexOf("provisionOnboardingForm(", start);
    expect(confirmCheckIndex).toBeGreaterThan(-1);
    expect(confirmCheckIndex).toBeLessThan(callIndex);
  });

  it("nunca usa a service role key na camada de aplicação", () => {
    expect(actions).not.toContain("service_role");
    expect(actions).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});

describe("orquestração de provisionamento (src/server/google/formsProvisioning.ts)", () => {
  it("um formulário já active_unpublished é sempre devolvido sem chamar o Google de novo (idempotência de repetir o provisionamento)", () => {
    expect(provisioning).toContain(
      'reserved.provisioning_state === "active_unpublished"',
    );
  });

  it("forms.create nunca é chamado de novo quando a reserva já tem um external_form_id (retomada, nunca recriação)", () => {
    const start = provisioning.indexOf("async function ensureFormCreated");
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    expect(body).toContain("if (reserved.external_form_id)");
  });

  it("uma criação ambígua nunca tenta um segundo forms.create — só busca por marcador", () => {
    const start = provisioning.indexOf(
      "async function recoverAmbiguousFormCreate",
    );
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    expect(body).toContain("findDriveFormByMarker(");
    expect(body).not.toContain("createForm(");
  });

  it("um marcador duplicado nunca é resolvido automaticamente — sempre vira ambíguo", () => {
    expect(provisioning).toContain('"duplicate_marker"');
    const start = provisioning.indexOf("async function ensureFormCreated");
    const end = provisioning.indexOf("async function ensureDrivePlacement");
    const body = provisioning.slice(start, end);
    expect(body).toContain('"ambiguous"');
  });

  it("um conteúdo parcial/conflitante no forms.get nunca é sobrescrito com um segundo batchUpdate — vira conflito bloqueado", () => {
    const start = provisioning.indexOf("async function ensureFormContent");
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    expect(body).toContain('outcome: "conflict"');
    expect(body).toMatch(/snapshot\.items\.length === plan\.length/);
    expect(body).toMatch(/snapshot\.items\.length === 0/);
  });

  it("quando forms.get já mostra a estrutura completa aplicada, os mapeamentos são reconciliados em vez de reenviar o batchUpdate", () => {
    const start = provisioning.indexOf(
      "if (snapshot.items.length === plan.length)",
    );
    const end = provisioning.indexOf("return { outcome:", start);
    const body = provisioning.slice(start, end + 60);
    expect(body).toContain("persistItemMappings(");
    expect(body).not.toContain("batchUpdateForm(");
  });

  it("nenhuma seção/pergunta é enviada no payload inicial de forms.create — só título e nome do documento", () => {
    const start = provisioning.indexOf("async function ensureFormCreated");
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    expect(body).toMatch(/createForm\(accessToken, \{\s*title:/);
    expect(body).not.toContain("itemRequests");
  });

  it("Drive files.update move e renomeia numa única chamada (addParents/removeParents), nunca duas chamadas separadas", () => {
    const start = provisioning.indexOf("async function ensureDrivePlacement");
    const end = provisioning.indexOf("\n}", start);
    const body = provisioning.slice(start, end);
    expect(body).toContain("updateDriveFormFile(");
    const updateCalls = body.match(/updateDriveFormFile\(/g) ?? [];
    expect(updateCalls).toHaveLength(1);
  });

  it("o access token nunca é persistido — só usado em memória durante o provisionamento", () => {
    expect(provisioning).not.toMatch(
      /upsert_google_connection[\s\S]{0,200}accessToken/,
    );
    expect(provisioning).not.toContain("INSERT INTO");
  });

  it("nunca chama publicação, resposta, compartilhamento ou planilha vinculada", () => {
    expect(provisioning).not.toMatch(/setPublishSettings/);
    expect(provisioning).not.toMatch(/\.responses/);
    expect(provisioning).not.toMatch(/permissions\.create/);
    expect(provisioning).not.toMatch(/linkedSheet/i);
  });
});
