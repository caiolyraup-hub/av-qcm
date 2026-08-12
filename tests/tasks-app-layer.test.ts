import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

function collectFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = path.join(dir, entry);
    return statSync(fullPath).isDirectory()
      ? collectFiles(fullPath)
      : [fullPath];
  });
}

describe("camada de aplicação do fluxo de tarefas", () => {
  it("/app/producao usa o módulo real de consulta, não dado fictício", () => {
    const page = read("src/app/app/producao/page.tsx");
    expect(page).toContain("listAccessibleTasks");
    expect(page).not.toContain("OperationalRoutePage");
  });

  it("'Hoje' usa dados reais de tarefa (listTasksDueToday), com fuso America/Maceio explícito", () => {
    const page = read("src/app/app/page.tsx");
    expect(page).toContain("listTasksDueToday");

    const queries = read("src/server/tasks/queries.ts");
    expect(queries).toContain("America/Maceio");
    expect(queries).toContain("Intl.DateTimeFormat");
    // A data de "hoje" nunca deve ser computada com o fuso do servidor —
    // só a menção de `new Date().toISOString()` num comentário explicando
    // o que evitar é aceitável, não uma chamada real usada para calcular a data.
    expect(queries).not.toMatch(/=\s*new Date\(\)\.toISOString\(\)/);
  });

  it("nenhuma dessas páginas vira Client Component sem necessidade real de interação", () => {
    for (const file of [
      "src/app/app/producao/page.tsx",
      "src/app/app/page.tsx",
    ]) {
      expect(read(file)).not.toContain('"use client"');
    }
  });

  it("estado vazio de /app/producao não inventa tarefa fictícia", () => {
    const page = read("src/app/app/producao/page.tsx");
    expect(page).toMatch(/Nenhuma tarefa visível/);
    expect(page).not.toMatch(/Tarefa Exemplo|Cliente Fictício|Projeto Piloto/i);
  });
});

describe("server actions de tarefas — não espalham FormData bruto", () => {
  const actions = read("src/server/tasks/actions.ts");

  it('começa com "use server"', () => {
    expect(actions.trimStart().startsWith('"use server";')).toBe(true);
  });

  it("createTaskAction só lê os seis campos documentados do formulário", () => {
    const start = actions.indexOf("export async function createTaskAction");
    const end = actions.indexOf("export async function updateTaskStatusAction");
    const body = actions.slice(start, end);

    for (const field of [
      "title",
      "description",
      "projectCode",
      "responsibleUserId",
      "dueDate",
      "dueTime",
    ]) {
      expect(body).toContain(`formData.get("${field}")`);
    }

    expect(body).not.toMatch(/\.\.\.(Object\.fromEntries|formData)/);
  });

  it("cada action checa a permissão certa antes de chamar o RPC correspondente", () => {
    const checks: [string, string, string][] = [
      ["createTaskAction", "tasks.create", "create_task"],
      ["updateTaskStatusAction", "tasks.complete", "update_task_status"],
      ["updateTaskAssignmentAction", "tasks.edit", "update_task_assignment"],
      ["updateTaskDueDateAction", "tasks.edit", "update_task_due_date"],
      ["archiveTaskAction", "tasks.archive", "archive_task"],
    ];

    for (const [fnName, permission, rpcName] of checks) {
      const start = actions.indexOf(`export async function ${fnName}`);
      const nextExportIndex = actions.indexOf(
        "\nexport async function",
        start + 1,
      );
      const body = actions.slice(
        start,
        nextExportIndex === -1 ? undefined : nextExportIndex,
      );

      const permissionIndex = body.indexOf(`"${permission}"`);
      const rpcIndex = body.indexOf(`"${rpcName}"`);

      expect(
        permissionIndex,
        `${fnName} não checa ${permission}`,
      ).toBeGreaterThan(-1);
      expect(rpcIndex, `${fnName} não chama ${rpcName}`).toBeGreaterThan(-1);
      expect(permissionIndex).toBeLessThan(rpcIndex);
    }
  });

  it("resolve o usuário atual do banco (getCurrentUser), nunca de um valor enviado pelo formulário", () => {
    expect(actions).toContain("getCurrentUser()");
    expect(actions).not.toMatch(
      /formData\.get\("(userId|actorId|roles|organizationId)"\)/,
    );
  });

  it("nenhum erro de RPC é repassado cru — sempre por mapTaskRpcError", () => {
    expect(actions).toContain("mapTaskRpcError(");
    const rawUsages = actions.match(/error\??\.message/g) ?? [];
    expect(rawUsages.length).toBeGreaterThan(0);
    for (const match of rawUsages) {
      const index = actions.indexOf(match);
      const context = actions.slice(Math.max(0, index - 25), index);
      expect(context).toContain("mapTaskRpcError(");
    }
  });
});

describe("mapTaskRpcError — nunca repassa texto de erro não reconhecido", () => {
  it("mensagens conhecidas do RPC continuam PT-BR e controladas", async () => {
    const { mapTaskRpcError } = await import("@/server/tasks/errors");

    expect(mapTaskRpcError("tarefa não encontrada")).toBe(
      "Tarefa não encontrada.",
    );
    expect(
      mapTaskRpcError("ERROR: 42501: permission denied for table tasks"),
    ).toBe(
      "Não foi possível concluir a operação. Tente novamente ou contate o suporte.",
    );
    expect(mapTaskRpcError(null)).not.toMatch(
      /relation|column|constraint|policy/i,
    );
  });
});

describe("nenhuma chave de service role na camada de tarefas", () => {
  const files = [
    "src/server/tasks/queries.ts",
    "src/server/tasks/actions.ts",
    "src/server/tasks/errors.ts",
    "src/lib/tasks/validation.ts",
    "src/lib/tasks/labels.ts",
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

describe("integração com o Trello permanece só no servidor, nada real foi criado", () => {
  it("scripts/verify-trello-connection.mjs só faz leitura (GET), nunca escreve no Trello", () => {
    const script = read("scripts/verify-trello-connection.mjs");
    expect(script).toContain("/members/me");
    expect(script).toContain('method: "GET"');
    expect(script).not.toMatch(/method:\s*["'](POST|PUT|DELETE|PATCH)["']/);
    expect(script).not.toContain("TRELLO_API_KEY}`");
  });

  it("nenhum código sob src/app ou src/components referencia TRELLO_API_KEY/TRELLO_TOKEN (nunca alcançável pelo navegador)", () => {
    const files = [
      ...collectFiles(path.join(ROOT, "src/app")),
      ...collectFiles(path.join(ROOT, "src/components")),
    ];

    for (const file of files) {
      const source = readFileSync(file, "utf-8");
      expect(source).not.toContain("TRELLO_API_KEY");
      expect(source).not.toContain("TRELLO_TOKEN");
    }
  });

  it("nenhuma chamada real à API do Trello (api.trello.com) fora do adaptador server-only", () => {
    const files = [...collectFiles(path.join(ROOT, "src"))].filter(
      (file) =>
        !file.includes(`${path.sep}tasks${path.sep}errors.ts`) &&
        !file.includes(`${path.sep}trello${path.sep}adapter.ts`),
    );

    for (const file of files) {
      const source = readFileSync(file, "utf-8");
      expect(source).not.toContain("api.trello.com");
    }
  });
});
