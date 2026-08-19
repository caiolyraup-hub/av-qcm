import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GOOGLE_FORM_MIME_TYPE,
  GoogleFormsApiError,
  batchUpdateForm,
  createForm,
  findDriveFormByMarker,
  getDriveFormFile,
  getForm,
  isGoogleFormsApiError,
  updateDriveFormFile,
  withFormsRetry,
} from "@/server/google/formsAdapter";

/**
 * Mocked coverage for the Forms adapter — no real network call, same
 * convention as `tests/google-drive-adapter.test.ts`. Real behavior
 * against the real Google API can only be proven by `npm run
 * verify:forms` and an explicitly authorized real provisioning run, not
 * simulated here.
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

describe("createForm", () => {
  it("chama POST /v1/forms?unpublished=true", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        formId: "form-1",
        info: { title: "t", documentTitle: "d" },
        revisionId: "rev-1",
      }),
    );

    await createForm("token", { title: "t", documentTitle: "d" });

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("forms.googleapis.com/v1/forms");
    expect(String(url)).toContain("unpublished=true");
  });

  it("o payload inicial contém só info.title e info.documentTitle — nunca items nem settings", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        formId: "form-1",
        info: { title: "t", documentTitle: "d" },
        revisionId: "rev-1",
      }),
    );

    await createForm("token", { title: "t", documentTitle: "d" });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(Object.keys(body)).toEqual(["info"]);
    expect(Object.keys(body.info).sort()).toEqual(["documentTitle", "title"]);
  });

  it("nunca envia o access token na URL, só no cabeçalho", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ formId: "f", info: { title: "t" }, revisionId: null }),
    );
    await createForm("super-secret-token", { title: "t", documentTitle: "d" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("super-secret-token");
    expect(init.headers.Authorization).toBe("Bearer super-secret-token");
  });

  it("resposta sem formId vira invalid_response", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ info: { title: "t" } }));
    await expect(
      createForm("token", { title: "t", documentTitle: "d" }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleFormsApiError(error) && error.category === "invalid_response",
    );
  });

  it("classifica 403 como forbidden sem vazar o token na mensagem", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 403 }));
    await expect(
      createForm("secret-token", { title: "t", documentTitle: "d" }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleFormsApiError(error) &&
        error.category === "forbidden" &&
        !error.message.includes("secret-token"),
    );
  });
});

describe("getForm", () => {
  it("pede o formulário e devolve title/revisionId/items — nunca chama .responses", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        formId: "form-1",
        info: { title: "t", documentTitle: "d" },
        revisionId: "rev-1",
        items: [
          { itemId: "i1", title: "Seção", pageBreakItem: {} },
          {
            itemId: "i2",
            title: "Pergunta",
            questionItem: { question: { questionId: "q2", textQuestion: {} } },
          },
        ],
      }),
    );

    const result = await getForm("token", "form-1");

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain(".responses");
    expect(result.formId).toBe("form-1");
    expect(result.revisionId).toBe("rev-1");
    expect(result.items).toHaveLength(2);
    expect(result.items[0].kind).toBe("pageBreak");
    expect(result.items[1].kind).toBe("question");
    expect(result.items[1].questionId).toBe("q2");
  });

  it("lê publishState a partir de publishSettings.isPublished", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        formId: "form-1",
        info: { title: "t" },
        revisionId: "rev-1",
        publishSettings: { isPublished: true, isAcceptingResponses: true },
        items: [],
      }),
    );
    const result = await getForm("token", "form-1");
    expect(result.publishState).toBe("published");
  });

  it("404 vira not_found", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 404 }));
    await expect(getForm("token", "form-1")).rejects.toSatisfy(
      (error: unknown) =>
        isGoogleFormsApiError(error) && error.category === "not_found",
    );
  });
});

describe("batchUpdateForm", () => {
  it("primeiro request é updateFormInfo com a descrição aprovada; nunca settings de quiz/e-mail/planilha", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ replies: [] }));

    await batchUpdateForm("token", "form-1", {
      description: "Aviso de privacidade",
      itemRequests: [
        { kind: "pageBreak", index: 0, title: "Seção 1" },
        {
          kind: "shortAnswer",
          index: 1,
          title: "Nome",
          required: true,
        },
      ],
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain(":batchUpdate");
    const body = JSON.parse(init.body);
    expect(body.requests[0].updateFormInfo.info.description).toBe(
      "Aviso de privacidade",
    );

    const raw = JSON.stringify(body);
    expect(raw).not.toMatch(/quizSettings|isQuiz/i);
    expect(raw).not.toMatch(/collectEmail/i);
    expect(raw).not.toMatch(/linkedSheetId|destinationSpreadsheetId/i);
    expect(raw).not.toMatch(/fileUploadQuestion/i);
  });

  it("usa requiredRevisionId quando informado, para nunca reaplicar sobre uma revisão desatualizada às cegas", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ replies: [] }));
    await batchUpdateForm("token", "form-1", {
      description: "d",
      itemRequests: [],
      requiredRevisionId: "rev-5",
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body.writeControl.requiredRevisionId).toBe("rev-5");
  });

  it("multipleChoice usa RADIO — nunca CHECKBOX (evita múltiplas respostas não aprovadas)", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ replies: [] }));
    await batchUpdateForm("token", "form-1", {
      description: "d",
      itemRequests: [
        {
          kind: "multipleChoice",
          index: 0,
          title: "Modelo",
          options: ["A", "B"],
        },
      ],
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    const question = body.requests[1].createItem.item.questionItem.question;
    expect(question.choiceQuestion.type).toBe("RADIO");
  });

  it("shortAnswer usa textQuestion.paragraph=false, paragraph usa paragraph=true", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ replies: [] }));
    await batchUpdateForm("token", "form-1", {
      description: "d",
      itemRequests: [
        { kind: "shortAnswer", index: 0, title: "Curta" },
        { kind: "paragraph", index: 1, title: "Longa" },
      ],
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(
      body.requests[1].createItem.item.questionItem.question.textQuestion
        .paragraph,
    ).toBe(false);
    expect(
      body.requests[2].createItem.item.questionItem.question.textQuestion
        .paragraph,
    ).toBe(true);
  });

  it("devolve itemId/questionId 1:1 com os requests createItem, na ordem", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        replies: [
          {},
          { createItem: { itemId: "item-1" } },
          { createItem: { itemId: "item-2", questionId: ["q-2"] } },
        ],
      }),
    );

    const replies = await batchUpdateForm("token", "form-1", {
      description: "d",
      itemRequests: [
        { kind: "pageBreak", index: 0, title: "Seção" },
        { kind: "shortAnswer", index: 1, title: "Nome" },
      ],
    });

    expect(replies).toEqual([
      { itemId: "item-1", questionId: null },
      { itemId: "item-2", questionId: "q-2" },
    ]);
  });
});

describe("getDriveFormFile / updateDriveFormFile", () => {
  it("getDriveFormFile pede só os campos mínimos necessários", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "id",
        name: "n",
        mimeType: GOOGLE_FORM_MIME_TYPE,
        parents: [],
        trashed: false,
        appProperties: {},
      }),
    );
    await getDriveFormFile("token", "id");

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("fields=");
    expect(String(url)).not.toContain("fields=*");
  });

  it("updateDriveFormFile usa addParents/removeParents e nunca envia mais de um parent final", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "id",
        name: "novo-nome",
        mimeType: GOOGLE_FORM_MIME_TYPE,
        parents: ["novo-pai"],
        trashed: false,
        appProperties: { avQcmFormMarker: "m" },
      }),
    );

    await updateDriveFormFile("token", "id", {
      name: "novo-nome",
      appProperties: { avQcmFormMarker: "m" },
      addParentId: "novo-pai",
      removeParentId: "pai-antigo",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("addParents=novo-pai");
    expect(String(url)).toContain("removeParents=pai-antigo");
    const body = JSON.parse(init.body);
    expect(body.name).toBe("novo-nome");
    expect(body.appProperties).toEqual({ avQcmFormMarker: "m" });
  });

  it("updateDriveFormFile nunca envia corpo de mídia/upload — só metadados", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "id",
        name: "n",
        mimeType: GOOGLE_FORM_MIME_TYPE,
        parents: [],
        trashed: false,
        appProperties: {},
      }),
    );
    await updateDriveFormFile("token", "id", {
      name: "n",
      appProperties: {},
      addParentId: "p",
      removeParentId: null,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("upload/drive");
    expect(init.headers["Content-Type"]).toBe("application/json");
  });
});

describe("findDriveFormByMarker", () => {
  it("busca por appProperties (marcador de formulário), mimeType de formulário e trashed=false", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ files: [] }));
    await findDriveFormByMarker("token", "marker-value");

    const [url] = fetchMock.mock.calls[0];
    const decoded = decodeURIComponent(String(url).replace(/\+/g, " "));
    expect(decoded).toContain(
      "appProperties has { key='avQcmFormMarker' and value='marker-value' }",
    );
    expect(decoded).toContain(`mimeType='${GOOGLE_FORM_MIME_TYPE}'`);
    expect(decoded).toContain("trashed=false");
  });

  it("mais de um resultado vira outcome 'ambiguous', nunca escolhe um automaticamente", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        files: [
          {
            id: "id-1",
            name: "n1",
            mimeType: GOOGLE_FORM_MIME_TYPE,
            parents: [],
            trashed: false,
            appProperties: {},
          },
          {
            id: "id-2",
            name: "n2",
            mimeType: GOOGLE_FORM_MIME_TYPE,
            parents: [],
            trashed: false,
            appProperties: {},
          },
        ],
      }),
    );
    const result = await findDriveFormByMarker("token", "marker");
    expect(result).toEqual({ outcome: "ambiguous", count: 2 });
  });
});

describe("withFormsRetry", () => {
  it("tenta de novo em erro retryable (rate_limited) e eventualmente sucede", async () => {
    let attempts = 0;
    const fn = vi.fn(async () => {
      attempts += 1;
      if (attempts < 2) {
        throw new GoogleFormsApiError("rate_limited", "GET /x", 429, "rl");
      }
      return "ok";
    });

    const result = await withFormsRetry(fn, { maxAttempts: 3, baseDelayMs: 1 });
    expect(result).toBe("ok");
    expect(attempts).toBe(2);
  });

  it("nunca tenta de novo em erro não-retryable (forbidden)", async () => {
    let attempts = 0;
    const fn = vi.fn(async () => {
      attempts += 1;
      throw new GoogleFormsApiError("forbidden", "GET /x", 403, "forbidden");
    });

    await expect(
      withFormsRetry(fn, { maxAttempts: 3, baseDelayMs: 1 }),
    ).rejects.toThrow();
    expect(attempts).toBe(1);
  });
});
