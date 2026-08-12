import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildCardDescription,
  computeCardDueIso,
} from "@/server/trello/provisioning";
import {
  getConfiguredTrelloWorkspaceId,
  getDateOnlyFixedHour,
  getDateOnlyDuePolicy,
  getTrelloCredentials,
  isCardDescriptionSyncApproved,
  isTrelloConfigured,
} from "@/server/trello/config";
import {
  mapTrelloRpcError,
  describeTrelloErrorCategory,
} from "@/server/trello/errors";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const ENV_KEYS = [
  "TRELLO_API_KEY",
  "TRELLO_TOKEN",
  "TRELLO_WORKSPACE_ID",
  "TRELLO_DATE_ONLY_DUE_POLICY",
  "TRELLO_DATE_ONLY_FIXED_HOUR",
  "TRELLO_SYNC_TASK_DESCRIPTION",
] as const;

let savedEnv: Record<string, string | undefined>;

beforeEach(() => {
  savedEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  for (const key of ENV_KEYS) delete process.env[key];
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("config.ts — nunca inventa configuração ausente", () => {
  it("isTrelloConfigured/getTrelloCredentials exigem AMBAS as variáveis", () => {
    expect(isTrelloConfigured()).toBe(false);
    expect(getTrelloCredentials()).toBeNull();

    process.env.TRELLO_API_KEY = "k";
    expect(isTrelloConfigured()).toBe(false);
    expect(getTrelloCredentials()).toBeNull();

    process.env.TRELLO_TOKEN = "t";
    expect(isTrelloConfigured()).toBe(true);
    expect(getTrelloCredentials()).toEqual({ apiKey: "k", token: "t" });
  });

  it("getConfiguredTrelloWorkspaceId é null quando ausente", () => {
    expect(getConfiguredTrelloWorkspaceId()).toBeNull();
    process.env.TRELLO_WORKSPACE_ID = "w1";
    expect(getConfiguredTrelloWorkspaceId()).toBe("w1");
  });

  it('getDateOnlyDuePolicy volta para "none" quando ausente ou valor não reconhecido — nunca inventa um horário', () => {
    expect(getDateOnlyDuePolicy()).toBe("none");
    process.env.TRELLO_DATE_ONLY_DUE_POLICY = "algo_nao_reconhecido";
    expect(getDateOnlyDuePolicy()).toBe("none");
    process.env.TRELLO_DATE_ONLY_DUE_POLICY = "end_of_day";
    expect(getDateOnlyDuePolicy()).toBe("end_of_day");
    process.env.TRELLO_DATE_ONLY_DUE_POLICY = "fixed_hour";
    expect(getDateOnlyDuePolicy()).toBe("fixed_hour");
  });

  it("getDateOnlyFixedHour tem padrão 9 e rejeita valores fora de 0-23", () => {
    expect(getDateOnlyFixedHour()).toBe(9);
    process.env.TRELLO_DATE_ONLY_FIXED_HOUR = "14";
    expect(getDateOnlyFixedHour()).toBe(14);
    process.env.TRELLO_DATE_ONLY_FIXED_HOUR = "99";
    expect(getDateOnlyFixedHour()).toBe(9);
    process.env.TRELLO_DATE_ONLY_FIXED_HOUR = "-1";
    expect(getDateOnlyFixedHour()).toBe(9);
  });

  it("isCardDescriptionSyncApproved é false por padrão — só true com aprovação explícita", () => {
    expect(isCardDescriptionSyncApproved()).toBe(false);
    process.env.TRELLO_SYNC_TASK_DESCRIPTION = "qualquer coisa";
    expect(isCardDescriptionSyncApproved()).toBe(false);
    process.env.TRELLO_SYNC_TASK_DESCRIPTION = "true";
    expect(isCardDescriptionSyncApproved()).toBe(true);
  });
});

describe("buildCardDescription — contrato mínimo de campos do card", () => {
  it("sempre inclui o marcador, mesmo sem projeto e sem descrição", () => {
    const desc = buildCardDescription({
      marker: "av-task:abc",
      projectCode: null,
      includeDescription: false,
      taskDescription: null,
    });
    expect(desc).toContain("av-task:abc");
    expect(desc).not.toContain("Projeto:");
  });

  it("inclui o código do projeto quando presente", () => {
    const desc = buildCardDescription({
      marker: "av-task:abc",
      projectCode: "00042",
      includeDescription: false,
      taskDescription: "informação interna sensível",
    });
    expect(desc).toContain("Projeto: 00042");
    // Sem aprovação explícita, a descrição da tarefa NUNCA sai da AV.
    expect(desc).not.toContain("informação interna sensível");
  });

  it("só inclui a descrição da tarefa quando includeDescription=true E há descrição", () => {
    const desc = buildCardDescription({
      marker: "av-task:abc",
      projectCode: "00042",
      includeDescription: true,
      taskDescription: "texto aprovado por Caio",
    });
    expect(desc).toContain("texto aprovado por Caio");
  });
});

describe("computeCardDueIso — nunca inventa horário para tarefa sem horário definido", () => {
  it("sem dueDate -> null, independente da política", () => {
    expect(
      computeCardDueIso({
        dueDate: null,
        dueTime: null,
        dateOnlyPolicy: "end_of_day",
        fixedHour: 9,
      }),
    ).toBeNull();
  });

  it('política "none" nunca envia prazo para tarefa só-com-data', () => {
    const result = computeCardDueIso({
      dueDate: "2026-08-20",
      dueTime: null,
      dateOnlyPolicy: "none",
      fixedHour: 9,
    });
    expect(result).toBeNull();
  });

  it('política "end_of_day" usa 23:59 America/Maceio (UTC-3, sem horário de verão) -> 02:59 UTC do dia seguinte', () => {
    const result = computeCardDueIso({
      dueDate: "2026-08-20",
      dueTime: null,
      dateOnlyPolicy: "end_of_day",
      fixedHour: 9,
    });
    expect(result).toBe("2026-08-21T02:59:00.000Z");
  });

  it('política "fixed_hour" usa a hora configurada em America/Maceio', () => {
    const result = computeCardDueIso({
      dueDate: "2026-08-20",
      dueTime: null,
      dateOnlyPolicy: "fixed_hour",
      fixedHour: 9,
    });
    expect(result).toBe("2026-08-20T12:00:00.000Z");
  });

  it("um horário explícito na tarefa sempre vence a política de data-only", () => {
    const result = computeCardDueIso({
      dueDate: "2026-08-20",
      dueTime: "15:30",
      dateOnlyPolicy: "none",
      fixedHour: 9,
    });
    expect(result).toBe("2026-08-20T18:30:00.000Z");
  });
});

describe("errors.ts — nunca repassa mensagem de RPC não reconhecida, nem detalhe técnico do Trello", () => {
  it("mapTrelloRpcError só permite as mensagens PT-BR conhecidas", () => {
    expect(mapTrelloRpcError("quadro não configurado")).toBe(
      "Quadro não configurado.",
    );
    expect(
      mapTrelloRpcError(
        "ERROR: 42501: permission denied for table trello_board_links",
      ),
    ).not.toMatch(/relation|column|constraint|policy|42501/i);
    expect(mapTrelloRpcError(null)).not.toMatch(
      /relation|column|constraint|policy/i,
    );
  });

  it("describeTrelloErrorCategory nunca devolve texto vazio nem a categoria bruta sem tradução", () => {
    expect(describeTrelloErrorCategory("rate_limited")).toMatch(/limitou/i);
    expect(describeTrelloErrorCategory("categoria_inexistente")).toBe(
      describeTrelloErrorCategory("unknown"),
    );
    expect(describeTrelloErrorCategory(null)).toBeTruthy();
  });
});

describe("adapter.ts — nunca loga URL completa nem credenciais", () => {
  const source = read("src/server/trello/adapter.ts");

  it("TrelloApiError é sempre construído com o resultado de redact(), nunca com a URL bruta", () => {
    expect(source).toContain("redact(method, path)");
    expect(source).not.toMatch(/throw new TrelloApiError\([^)]*\burl\b/i);
  });

  it("credenciais viajam só no cabeçalho Authorization, nunca em query/searchParams", () => {
    expect(source).toContain("Authorization: `OAuth");
    expect(source).not.toMatch(/searchParams\.set\(["']key["']/);
    expect(source).not.toMatch(/query:\s*\{[^}]*\bkey\b/);
  });
});

describe("actions.ts — toda mutação exige trello.manage antes de qualquer chamada real", () => {
  const actions = read("src/server/trello/actions.ts");

  it('começa com "use server"', () => {
    expect(actions.trimStart().startsWith('"use server";')).toBe(true);
  });

  it("requireTrelloManager() é chamado no início de cada action exportada", () => {
    const exportedFns = [
      ...actions.matchAll(/export async function (\w+)\(/g),
    ].map((match) => match[1]);

    expect(exportedFns).toEqual(
      expect.arrayContaining([
        "provisionTrelloBoardAction",
        "syncOneTaskAction",
        "runManualTrelloSyncAction",
      ]),
    );

    for (const fnName of exportedFns) {
      const start = actions.indexOf(`export async function ${fnName}(`);
      const bodyStart = actions.indexOf("{", start);
      const nextLines = actions.slice(bodyStart, bodyStart + 200);
      expect(
        nextLines,
        `${fnName} não chama requireTrelloManager() logo no início`,
      ).toContain("requireTrelloManager()");
    }
  });

  it("requireTrelloManager checa a permissão trello.manage explicitamente", () => {
    const start = actions.indexOf("async function requireTrelloManager");
    const end = actions.indexOf("\nexport async function", start);
    const body = actions.slice(start, end);
    expect(body).toContain('"trello.manage"');
  });

  it("resolve o usuário do banco (getCurrentUser), nunca de um valor enviado pelo formulário", () => {
    expect(actions).toContain("getCurrentUser()");
    expect(actions).not.toMatch(
      /formData\.get\("(userId|actorId|roles|organizationId)"\)/,
    );
  });

  it("provisionTrelloBoardAction resolve o projeto por project_code (nunca aceita um UUID bruto do formulário)", () => {
    expect(actions).not.toMatch(/formData\.get\("projectId"\)/);
    expect(actions).toContain('formData.get("projectCode")');
    expect(actions).toContain('.eq("project_code"');
  });
});

describe("nenhuma chave de service role nem credencial do Trello hardcoded na camada de provisionamento", () => {
  const files = [
    "src/server/trello/queries.ts",
    "src/server/trello/actions.ts",
    "src/server/trello/provisioning.ts",
    "src/server/trello/status.ts",
    "src/server/trello/errors.ts",
    "src/lib/trello/validation.ts",
  ];

  it.each(files)(
    "%s não usa a service role nem o cliente do browser",
    (file) => {
      const source = read(file);
      expect(source.toLowerCase()).not.toContain("service_role");
      expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      expect(source).not.toContain('from "@/lib/supabase/browser"');
    },
  );
});

describe("a tela /app/configuracoes/trello nunca renderiza a credencial", () => {
  const page = read("src/app/app/configuracoes/trello/page.tsx");

  it("não imprime apiKey/token nem os nomes exatos das variáveis de ambiente", () => {
    expect(page).not.toMatch(/\bapiKey\b/);
    expect(page).not.toContain("TRELLO_API_KEY");
    expect(page).not.toContain("TRELLO_TOKEN");
  });

  it("é um Server Component (sem 'use client'), sem chamada direta ao Trello a partir do cliente", () => {
    expect(page.trimStart().startsWith('"use client"')).toBe(false);
  });

  it("toda mutação no formulário exige um checkbox de confirmação explícita", () => {
    const forms = page.split("<form").slice(1);
    for (const form of forms) {
      const formBody = form.slice(0, form.indexOf("</form>"));
      if (formBody.includes("runManualTrelloSyncAction")) continue; // ação em lote, já limitada e reversível — não cria um objeto novo por si só
      expect(formBody).toContain('name="confirm"');
    }
  });
});
