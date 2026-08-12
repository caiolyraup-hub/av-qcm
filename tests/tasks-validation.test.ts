import { describe, expect, it } from "vitest";
import {
  isAllowedTaskTransition,
  isValidTaskStatus,
  isValidUuid,
  TASK_STATUSES,
  validateTaskArchiveInput,
  validateTaskAssignmentInput,
  validateTaskCreationInput,
  validateTaskDueDateInput,
  validateTaskStatusInput,
} from "@/lib/tasks/validation";

describe("validação de criação de tarefa (pura, sem banco)", () => {
  it("aceita o mínimo válido: apenas o título", () => {
    const result = validateTaskCreationInput({
      title: "Ligar para o cliente",
      description: null,
      projectCode: null,
      responsibleUserId: null,
      dueDate: null,
      dueTime: null,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.title).toBe("Ligar para o cliente");
      expect(result.data.projectCode).toBeNull();
    }
  });

  it("rejeita título em branco", () => {
    const result = validateTaskCreationInput({
      title: "   ",
      description: null,
      projectCode: null,
      responsibleUserId: null,
      dueDate: null,
      dueTime: null,
    });

    expect(result.ok).toBe(false);
  });

  it("rejeita código de projeto malformado", () => {
    const result = validateTaskCreationInput({
      title: "Tarefa",
      description: null,
      projectCode: "abc",
      responsibleUserId: null,
      dueDate: null,
      dueTime: null,
    });

    expect(result.ok).toBe(false);
  });

  it("rejeita responsável que não é um UUID", () => {
    const result = validateTaskCreationInput({
      title: "Tarefa",
      description: null,
      projectCode: null,
      responsibleUserId: "not-a-uuid",
      dueDate: null,
      dueTime: null,
    });

    expect(result.ok).toBe(false);
  });

  it("rejeita hora de prazo sem data de prazo", () => {
    const result = validateTaskCreationInput({
      title: "Tarefa",
      description: null,
      projectCode: null,
      responsibleUserId: null,
      dueDate: null,
      dueTime: "10:00",
    });

    expect(result.ok).toBe(false);
  });

  it("aceita data e hora de prazo juntas", () => {
    const result = validateTaskCreationInput({
      title: "Tarefa",
      description: null,
      projectCode: null,
      responsibleUserId: null,
      dueDate: "2026-08-20",
      dueTime: "10:00",
    });

    expect(result.ok).toBe(true);
  });

  it("aceita apenas os seis campos documentados", () => {
    const result = validateTaskCreationInput({
      title: "Tarefa",
      description: "desc",
      projectCode: "00001",
      responsibleUserId: "11111111-1111-1111-1111-111111111111",
      dueDate: "2026-08-20",
      dueTime: "10:00",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Object.keys(result.data).sort()).toEqual(
        [
          "title",
          "description",
          "projectCode",
          "responsibleUserId",
          "dueDate",
          "dueTime",
        ].sort(),
      );
    }
  });
});

describe("formato de UUID", () => {
  it("aceita um UUID válido", () => {
    expect(isValidUuid("11111111-1111-1111-1111-111111111111")).toBe(true);
  });

  it("rejeita valores malformados, incluindo tentativas de injeção", () => {
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(
      isValidUuid("11111111-1111-1111-1111-111111111111; drop table tasks;"),
    ).toBe(false);
  });
});

describe("estados e transições de tarefa (vocabulário aprovado por Caio, Dia 6 Sessão 1)", () => {
  it("reconhece exatamente os quatro estados aprovados", () => {
    expect(TASK_STATUSES).toEqual([
      "pendente",
      "em_andamento",
      "concluida",
      "cancelada",
    ]);
  });

  it("valida um estado reconhecido", () => {
    expect(isValidTaskStatus("pendente")).toBe(true);
    expect(isValidTaskStatus("arquivada")).toBe(false);
  });

  it("permite exatamente as transições aprovadas", () => {
    expect(isAllowedTaskTransition("pendente", "em_andamento")).toBe(true);
    expect(isAllowedTaskTransition("em_andamento", "concluida")).toBe(true);
    expect(isAllowedTaskTransition("pendente", "cancelada")).toBe(true);
    expect(isAllowedTaskTransition("em_andamento", "cancelada")).toBe(true);
    expect(isAllowedTaskTransition("concluida", "em_andamento")).toBe(true);
  });

  it("rejeita transições fora do grafo aprovado", () => {
    expect(isAllowedTaskTransition("pendente", "concluida")).toBe(false);
    expect(isAllowedTaskTransition("cancelada", "pendente")).toBe(false);
    expect(isAllowedTaskTransition("cancelada", "em_andamento")).toBe(false);
    expect(isAllowedTaskTransition("concluida", "cancelada")).toBe(false);
    expect(isAllowedTaskTransition("em_andamento", "pendente")).toBe(false);
  });
});

describe("validação de mudança de estado", () => {
  it("exige um UUID de tarefa válido", () => {
    const result = validateTaskStatusInput({
      taskId: "not-a-uuid",
      newStatus: "em_andamento",
      reason: null,
    });
    expect(result.ok).toBe(false);
  });

  it("exige um estado reconhecido", () => {
    const result = validateTaskStatusInput({
      taskId: "11111111-1111-1111-1111-111111111111",
      newStatus: "arquivada",
      reason: null,
    });
    expect(result.ok).toBe(false);
  });

  it("aceita motivo opcional", () => {
    const result = validateTaskStatusInput({
      taskId: "11111111-1111-1111-1111-111111111111",
      newStatus: "cancelada",
      reason: "cliente desistiu",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.reason).toBe("cliente desistiu");
    }
  });
});

describe("validação de reatribuição e prazo", () => {
  it("aceita limpar o responsável (valor vazio)", () => {
    const result = validateTaskAssignmentInput({
      taskId: "11111111-1111-1111-1111-111111111111",
      responsibleUserId: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.responsibleUserId).toBeNull();
    }
  });

  it("rejeita responsável malformado", () => {
    const result = validateTaskAssignmentInput({
      taskId: "11111111-1111-1111-1111-111111111111",
      responsibleUserId: "not-a-uuid",
    });
    expect(result.ok).toBe(false);
  });

  it("rejeita hora de prazo sem data", () => {
    const result = validateTaskDueDateInput({
      taskId: "11111111-1111-1111-1111-111111111111",
      dueDate: null,
      dueTime: "09:00",
    });
    expect(result.ok).toBe(false);
  });
});

describe("validação de arquivamento", () => {
  it("exige um UUID de tarefa válido", () => {
    const result = validateTaskArchiveInput({ taskId: "abc" });
    expect(result.ok).toBe(false);
  });

  it("aceita um UUID válido", () => {
    const result = validateTaskArchiveInput({
      taskId: "11111111-1111-1111-1111-111111111111",
    });
    expect(result.ok).toBe(true);
  });
});
