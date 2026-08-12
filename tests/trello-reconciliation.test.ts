import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AV_DESCRIPTION_DELIMITER,
  computeDesiredCardState,
  mergeCardDescription,
} from "@/server/trello/provisioning";
import { compareDesiredToReal } from "@/server/trello/reconciliation";
import {
  decideRetry,
  getMaxAttempts,
  isRetryableCategory,
} from "@/server/trello/retry";
import { parseRateLimitHeaders } from "@/server/trello/adapter";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

const statusListMap = {
  pendente: "l-pendente",
  em_andamento: "l-andamento",
  concluida: "l-concluida",
  cancelada: "l-cancelada",
};

const baseTask = {
  title: "Enviar pauta",
  description: "Descrição privada da AV",
  status: "em_andamento",
  dueDate: "2026-08-20",
  dueTime: "15:30",
  projectCode: "90001",
  archivedAt: null,
};

describe("computeDesiredCardState", () => {
  it("calcula estado canônico a partir da tarefa atual da AV", () => {
    const result = computeDesiredCardState({
      task: baseTask,
      statusListMap,
      marker: "av-task:1",
      options: {
        includeDescription: false,
        dateOnlyPolicy: "none",
        fixedHour: 9,
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state).toMatchObject({
      title: "Enviar pauta",
      targetListId: "l-andamento",
      due: "2026-08-20T18:30:00.000Z",
      closed: false,
    });
    expect(result.state.avDescriptionBlock).toContain("Projeto: 90001");
    expect(result.state.avDescriptionBlock).toContain("av-task:1");
    expect(result.state.avDescriptionBlock).not.toContain(
      "Descrição privada da AV",
    );
  });

  it("marca card como fechado quando a tarefa está arquivada", () => {
    const result = computeDesiredCardState({
      task: { ...baseTask, archivedAt: "2026-08-12T10:00:00.000Z" },
      statusListMap,
      marker: "av-task:1",
      options: {
        includeDescription: true,
        dateOnlyPolicy: "none",
        fixedHour: 9,
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.closed).toBe(true);
    expect(result.state.avDescriptionBlock).toContain(
      "Descrição privada da AV",
    );
  });

  it("falha de forma segura quando a lista obrigatória não está mapeada", () => {
    const result = computeDesiredCardState({
      task: { ...baseTask, status: "cancelada" },
      statusListMap: { pendente: "l1" },
      marker: "av-task:1",
      options: {
        includeDescription: false,
        dateOnlyPolicy: "none",
        fixedHour: 9,
      },
    });

    expect(result).toEqual({
      ok: false,
      message: 'O quadro não tem uma lista mapeada para o estado "cancelada".',
    });
  });
});

describe("compareDesiredToReal", () => {
  const desired = {
    title: "Enviar pauta",
    targetListId: "l-andamento",
    due: "2026-08-20T18:30:00.000Z",
    closed: false,
    avDescriptionBlock: "Projeto: 90001\n\nav-task:1",
  };
  const card = {
    name: "Enviar pauta",
    desc: "Notas do Trello\n\nav-task:1",
    url: "https://trello.com/c/c1",
    closed: false,
    idList: "l-andamento",
    due: "2026-08-20T18:30:00.000Z",
  };
  const listNameById = {
    "l-pendente": "Pendente",
    "l-andamento": "Em andamento",
    "l-concluida": "Concluída",
  };

  it("retorna in_sync quando campos gerenciados coincidem", () => {
    expect(
      compareDesiredToReal({
        desired,
        desiredStatusLabel: "Em andamento",
        card,
        marker: "av-task:1",
        listNameById,
      }),
    ).toEqual({ status: "in_sync", cardUrl: "https://trello.com/c/c1" });
  });

  it("detecta drift de título, lista, prazo, arquivamento e marcador", () => {
    const preview = compareDesiredToReal({
      desired,
      desiredStatusLabel: "Em andamento",
      card: {
        ...card,
        name: "Título alterado no Trello",
        desc: "sem marcador",
        idList: "l-pendente",
        due: null,
        closed: true,
      },
      marker: "av-task:1",
      listNameById,
    });

    expect(preview.status).toBe("drift_detected");
    if (preview.status !== "drift_detected") return;
    expect(preview.drifts.map((drift) => drift.field)).toEqual([
      "marker_missing",
      "title",
      "list",
      "due",
      "archived",
    ]);
  });

  it("não cria falso drift por comentários, anexos, checklists, labels, membros ou votos", () => {
    const trelloOnlyNoise = {
      comments: 3,
      attachments: ["a1"],
      checklists: ["c1"],
      labels: ["verde"],
      members: ["m1"],
      votes: 1,
    };

    const preview = compareDesiredToReal({
      desired,
      desiredStatusLabel: "Em andamento",
      card: { ...card, ...trelloOnlyNoise },
      marker: "av-task:1",
      listNameById,
    });

    expect(preview.status).toBe("in_sync");
  });
});

describe("mergeCardDescription", () => {
  it("preserva texto manual do Trello quando sincronização de descrição está desativada", () => {
    const existing = "Nota manual do Trello\n\nav-task:1";
    const merged = mergeCardDescription(
      existing,
      "Projeto: 90001\n\nav-task:1",
      "av-task:1",
    );

    expect(merged).toContain("Nota manual do Trello");
    expect(merged).toContain(AV_DESCRIPTION_DELIMITER);
    expect(merged).toContain("Projeto: 90001");
    expect(merged.match(/av-task:1/g)).toHaveLength(1);
  });

  it("substitui só o bloco AV depois do delimitador", () => {
    const existing = `Nota manual\n\n${AV_DESCRIPTION_DELIMITER}\nProjeto antigo\n\nav-task:1`;
    const merged = mergeCardDescription(
      existing,
      "Projeto: 90001\n\nav-task:1",
      "av-task:1",
    );

    expect(merged).toContain("Nota manual");
    expect(merged).not.toContain("Projeto antigo");
    expect(merged).toContain("Projeto: 90001");
  });
});

describe("retry policy", () => {
  it("classifica somente rede, timeout, 429 e 5xx como retryable", () => {
    expect(isRetryableCategory("network")).toBe(true);
    expect(isRetryableCategory("timeout")).toBe(true);
    expect(isRetryableCategory("rate_limited")).toBe(true);
    expect(isRetryableCategory("server_error")).toBe(true);
    for (const category of [
      "unauthorized",
      "forbidden",
      "not_found",
      "invalid_response",
      "board_not_configured",
      "card_ambiguous",
    ]) {
      expect(isRetryableCategory(category)).toBe(false);
    }
  });

  it("limita retries a 3 tentativas e persiste backoff sem sleep bloqueante", () => {
    const now = new Date("2026-08-12T12:00:00.000Z");
    expect(getMaxAttempts()).toBe(3);
    expect(decideRetry({ category: "network", attemptCount: 1, now })).toEqual({
      shouldReoffer: true,
      nextEligibleRetryAt: "2026-08-12T12:00:30.000Z",
    });
    expect(
      decideRetry({ category: "server_error", attemptCount: 2, now }),
    ).toEqual({
      shouldReoffer: true,
      nextEligibleRetryAt: "2026-08-12T12:02:00.000Z",
    });
    expect(
      decideRetry({ category: "server_error", attemptCount: 3, now }),
    ).toEqual({ shouldReoffer: false, nextEligibleRetryAt: null });
    expect(
      decideRetry({ category: "invalid_response", attemptCount: 1, now }),
    ).toEqual({ shouldReoffer: false, nextEligibleRetryAt: null });
  });
});

describe("rate-limit metadata", () => {
  it("lê apenas metadados seguros dos headers", () => {
    const headers = new Headers({
      "x-rate-limit-api-token-remaining": "90",
      "x-rate-limit-api-token-max": "100",
      "x-rate-limit-api-token-interval-ms": "10000",
      "x-rate-limit-api-key-remaining": "290",
      "x-rate-limit-api-key-max": "300",
      "x-rate-limit-api-key-interval-ms": "10000",
      authorization: "não deve ser lido",
    });

    expect(parseRateLimitHeaders(headers)).toEqual({
      tokenRemaining: 90,
      tokenMax: 100,
      tokenIntervalMs: 10000,
      keyRemaining: 290,
      keyMax: 300,
      keyIntervalMs: 10000,
    });
  });
});

describe("static reconciliation safeguards", () => {
  const provisioning = read("src/server/trello/provisioning.ts");
  const reconciliation = read("src/server/trello/reconciliation.ts");
  const actions = read("src/server/trello/actions.ts");
  const detailPage = read(
    "src/app/app/configuracoes/trello/tarefas/[taskId]/page.tsx",
  );

  it("aplicar reconciliação usa updateExistingTaskCard, não o caminho que cria card", () => {
    expect(actions).toContain("updateExistingTaskCard");
    const start = actions.indexOf(
      "export async function applyReconciliationAction",
    );
    const end = actions.indexOf(
      "export async function repairStaleMappingAction",
    );
    const body = actions.slice(start, end);
    expect(body).toContain("updateExistingTaskCard");
    expect(body).not.toContain("syncTaskToCard(");
  });

  it("recriar card faz nova busca por marcador imediatamente antes do createCard", () => {
    const start = reconciliation.indexOf(
      "export async function recreateMissingCard",
    );
    const body = reconciliation.slice(start);
    expect(body).toContain("trello.findCardByMarker");
    expect(body.indexOf("trello.findCardByMarker")).toBeLessThan(
      body.indexOf("trello.createCard"),
    );
  });

  it("reconciliação nunca chama delete nem archive direto", () => {
    expect(reconciliation).not.toContain("deleteCard");
    expect(reconciliation).not.toContain("archiveCard(");
  });

  it("syncTaskToCard preserva marcador e não cria card quando allowCreate=false", () => {
    expect(provisioning).toContain("allowCreate: false");
    expect(provisioning).toContain("mergeCardDescription");
  });

  it("a página de detalhe mostra mensagens PT-BR acessíveis e exige confirmação nas mutações", () => {
    expect(detailPage).toContain("Prévia de reconciliação");
    expect(detailPage).toContain("Drift detectado");
    expect(detailPage).toContain("Confirmo aplicar esta correção");
    expect(detailPage).toContain("Confirmo reparar o mapeamento");
    expect(detailPage).toContain("Confirmo recriar um card");
    expect(detailPage).toContain('role="alert"');
    expect(detailPage).toContain('role="status"');
  });
});
