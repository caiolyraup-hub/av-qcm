import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TrelloApiError,
  archiveCard,
  createBoard,
  createCard,
  createList,
  findBoardByMarker,
  findCardByMarker,
  isTrelloApiError,
  listAccessibleWorkspaces,
  listBoardLists,
  moveCard,
  updateCard,
  verifyConnection,
} from "@/server/trello/adapter";

/**
 * Mocked coverage for the Trello adapter — no real network call, every
 * assertion is against `fetch` mock call shape or the typed result. Real
 * connection/mutation behavior can only be proven against the real
 * Trello API (session prompt: "a successful read-only request is not
 * proof writes work"), which this file does not attempt to simulate.
 */

const CREDENTIALS = { apiKey: "test-api-key-value", token: "test-token-value" };

function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json", ...init.headers },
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

describe("verifyConnection", () => {
  it("envia as credenciais só no cabeçalho Authorization, nunca na query string", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: "m1", username: "caio" }),
    );

    const result = await verifyConnection(CREDENTIALS);

    expect(result.data).toEqual({ id: "m1", username: "caio" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain(CREDENTIALS.apiKey);
    expect(String(url)).not.toContain(CREDENTIALS.token);
    expect(init.headers.Authorization).toContain(CREDENTIALS.apiKey);
    expect(init.headers.Authorization).toContain(CREDENTIALS.token);
  });

  it("401 vira TrelloApiError categorizado como unauthorized, sem credenciais na mensagem", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await expect(verifyConnection(CREDENTIALS)).rejects.toSatisfy(
      (error: unknown) => {
        expect(isTrelloApiError(error)).toBe(true);
        const trelloError = error as TrelloApiError;
        expect(trelloError.category).toBe("unauthorized");
        expect(trelloError.status).toBe(401);
        expect(trelloError.message).not.toContain(CREDENTIALS.apiKey);
        expect(trelloError.message).not.toContain(CREDENTIALS.token);
        expect(trelloError.redactedRequest).not.toContain(CREDENTIALS.apiKey);
        return true;
      },
    );
  });

  it("falha de rede vira categoria network, timeout do AbortController vira categoria timeout", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(verifyConnection(CREDENTIALS)).rejects.toMatchObject({
      category: "network",
    });

    const abortError = new Error("aborted");
    abortError.name = "AbortError";
    fetchMock.mockRejectedValueOnce(abortError);
    await expect(verifyConnection(CREDENTIALS)).rejects.toMatchObject({
      category: "timeout",
    });
  });

  it("resposta 200 mas corpo não-JSON vira invalid_response, não derruba o processo", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>not json</html>", { status: 200 }),
    );
    await expect(verifyConnection(CREDENTIALS)).rejects.toMatchObject({
      category: "invalid_response",
    });
  });

  it("resposta bem-formada mas sem os campos esperados também vira invalid_response", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ notWhatWeExpect: true }));
    await expect(verifyConnection(CREDENTIALS)).rejects.toMatchObject({
      category: "invalid_response",
    });
  });

  it("cabeçalhos de rate limit são lidos quando presentes", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { id: "m1", username: "caio" },
        {
          headers: {
            "x-rate-limit-api-token-remaining": "95",
            "x-rate-limit-api-token-max": "100",
            "x-rate-limit-api-token-interval-ms": "10000",
            "x-rate-limit-api-key-remaining": "295",
            "x-rate-limit-api-key-max": "300",
            "x-rate-limit-api-key-interval-ms": "10000",
          },
        },
      ),
    );

    const result = await verifyConnection(CREDENTIALS);
    expect(result.rateLimit).toEqual({
      tokenRemaining: 95,
      tokenMax: 100,
      tokenIntervalMs: 10000,
      keyRemaining: 295,
      keyMax: 300,
      keyIntervalMs: 10000,
    });
  });
});

describe("listAccessibleWorkspaces", () => {
  it("mapeia id/displayName e ignora entradas malformadas lançando invalid_response", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse([{ id: "w1", displayName: "QCM Digital" }]),
    );
    const result = await listAccessibleWorkspaces(CREDENTIALS);
    expect(result.data).toEqual([{ id: "w1", displayName: "QCM Digital" }]);

    fetchMock.mockResolvedValueOnce(jsonResponse([{ id: "w1" }]));
    await expect(listAccessibleWorkspaces(CREDENTIALS)).rejects.toMatchObject({
      category: "invalid_response",
    });
  });
});

describe("findBoardByMarker — busca por marcador, nunca por título", () => {
  const MARKER = "av-board:11111111-1111-1111-1111-111111111111";

  it("nenhum board com o marcador -> outcome 'none'", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ boards: [] }));
    const result = await findBoardByMarker(CREDENTIALS, "w1", MARKER);
    expect(result.data).toEqual({ outcome: "none" });
  });

  it("exatamente um board com o marcador na descrição -> outcome 'found'", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        boards: [
          {
            id: "b1",
            name: "Quadro",
            url: "https://trello.com/b/b1",
            desc: `x\n${MARKER}`,
          },
          {
            id: "b2",
            name: "Outro",
            url: "https://trello.com/b/b2",
            desc: "sem marcador",
          },
        ],
      }),
    );
    const result = await findBoardByMarker(CREDENTIALS, "w1", MARKER);
    expect(result.data).toEqual({
      outcome: "found",
      object: {
        id: "b1",
        name: "Quadro",
        url: "https://trello.com/b/b1",
        desc: `x\n${MARKER}`,
        closed: false,
      },
    });
  });

  it("mais de um board com o mesmo marcador -> outcome 'ambiguous', nunca escolhe um automaticamente", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        boards: [
          { id: "b1", name: "A", url: "https://trello.com/b/b1", desc: MARKER },
          { id: "b2", name: "B", url: "https://trello.com/b/b2", desc: MARKER },
        ],
      }),
    );
    const result = await findBoardByMarker(CREDENTIALS, "w1", MARKER);
    expect(result.data).toEqual({ outcome: "ambiguous", count: 2 });
  });
});

describe("findCardByMarker — mesma lógica de busca por marcador, escopada a um board", () => {
  const MARKER = "av-task:22222222-2222-2222-2222-222222222222";

  it("nenhum, um ou múltiplos cards com o marcador", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    expect((await findCardByMarker(CREDENTIALS, "b1", MARKER)).data).toEqual({
      outcome: "none",
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          id: "c1",
          name: "Tarefa",
          desc: MARKER,
          url: "https://trello.com/c/c1",
          closed: true,
          idList: "l1",
          due: null,
        },
      ]),
    );
    const found = await findCardByMarker(CREDENTIALS, "b1", MARKER);
    expect(found.data.outcome).toBe("found");

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          id: "c1",
          name: "A",
          desc: MARKER,
          url: "u1",
          closed: false,
          idList: "l1",
          due: null,
        },
        {
          id: "c2",
          name: "B",
          desc: MARKER,
          url: "u2",
          closed: false,
          idList: "l1",
          due: null,
        },
      ]),
    );
    expect((await findCardByMarker(CREDENTIALS, "b1", MARKER)).data).toEqual({
      outcome: "ambiguous",
      count: 2,
    });
  });

  it("usa GET /boards/{id}/cards com filter=all para incluir cards arquivados", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await findCardByMarker(CREDENTIALS, "b1", MARKER);

    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(init.method).toBe("GET");
    expect(parsed.pathname).toBe("/1/boards/b1/cards");
    expect(parsed.searchParams.get("filter")).toBe("all");
  });
});

describe("createBoard — nunca cria as listas padrão do Trello", () => {
  it("envia defaultLists=false na requisição", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: "b1",
        name: "Quadro",
        url: "https://trello.com/b/b1",
        desc: "",
      }),
    );

    await createBoard(CREDENTIALS, {
      name: "Quadro",
      desc: "marcador",
      workspaceId: "w1",
    });

    const [url] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("defaultLists")).toBe("false");
    expect(parsed.searchParams.get("idOrganization")).toBe("w1");
    expect(parsed.pathname).toBe("/1/boards");
  });
});

describe("createList / listBoardLists", () => {
  it("createList envia nome, idBoard e posição", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: "l1", name: "Pendente", closed: false, pos: 1 }),
    );
    await createList(CREDENTIALS, {
      boardId: "b1",
      name: "Pendente",
      pos: "bottom",
    });

    const [url] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("idBoard")).toBe("b1");
    expect(parsed.searchParams.get("name")).toBe("Pendente");
    expect(parsed.searchParams.get("pos")).toBe("bottom");
  });

  it("listBoardLists pede filter=all para também recuperar listas fechadas", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await listBoardLists(CREDENTIALS, "b1");

    const [url] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("filter")).toBe("all");
    expect(parsed.pathname).toBe("/1/boards/b1/lists");
  });
});

describe("createCard / updateCard / moveCard / archiveCard", () => {
  const CARD = {
    id: "c1",
    name: "Tarefa",
    desc: "",
    url: "https://trello.com/c/c1",
    closed: false,
    idList: "l1",
    due: null,
  };

  it("createCard usa POST /cards com idList/name/desc/due", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(CARD));
    await createCard(CREDENTIALS, {
      listId: "l1",
      name: "Tarefa",
      desc: "d",
      due: null,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(new URL(String(url)).pathname).toBe("/1/cards");
  });

  it("moveCard só altera idList", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...CARD, idList: "l2" }));
    await moveCard(CREDENTIALS, "c1", "l2");

    const [url, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("PUT");
    expect(new URL(String(url)).searchParams.get("idList")).toBe("l2");
    expect(new URL(String(url)).searchParams.get("closed")).toBeNull();
  });

  it("archiveCard envia closed=true e nenhum outro campo", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...CARD, closed: true }));
    await archiveCard(CREDENTIALS, "c1");

    const [url, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("PUT");
    expect(new URL(String(url)).searchParams.get("closed")).toBe("true");
    expect(new URL(String(url)).searchParams.get("idList")).toBeNull();
  });

  it("updateCard com due=null limpa o prazo (string vazia), devido=undefined não altera o campo", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(CARD));
    await updateCard(CREDENTIALS, "c1", { due: null });
    expect(
      new URL(String(fetchMock.mock.calls[0][0])).searchParams.get("due"),
    ).toBe("");

    fetchMock.mockResolvedValueOnce(jsonResponse(CARD));
    await updateCard(CREDENTIALS, "c1", { name: "Novo nome" });
    expect(
      new URL(String(fetchMock.mock.calls[1][0])).searchParams.has("due"),
    ).toBe(false);
  });
});

describe("isTrelloApiError", () => {
  it("distingue TrelloApiError de outros erros", () => {
    expect(
      isTrelloApiError(new TrelloApiError("unknown", "GET /x", null, "msg")),
    ).toBe(true);
    expect(isTrelloApiError(new Error("outro erro"))).toBe(false);
    expect(isTrelloApiError("string qualquer")).toBe(false);
  });
});
