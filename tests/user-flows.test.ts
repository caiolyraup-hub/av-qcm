import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTE_INFORMATION } from "@/config/information-architecture";

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe("fluxos operacionais futuros", () => {
  it("representa Hoje → projeto → Cliente 360 e Hoje → AV", () => {
    const hoje = read("src/app/app/page.tsx");
    const clientes = JSON.stringify(ROUTE_INFORMATION.clientes);

    expect(hoje).toContain("/app/clientes/00000");
    expect(hoje).toContain("/app/av");
    expect(clientes).toContain("Hoje → Cliente 360");
    expect(clientes).toContain("Cliente 360 → AV");
  });

  it("representa Reunião → Transcrição → Revisão → Tarefas → AV → Trello como futuro", () => {
    const reunioes = JSON.stringify(ROUTE_INFORMATION.reunioes);

    expect(reunioes).toContain(
      "Reunião → Transcrição → Revisão → Tarefas → AV → Trello",
    );
    expect(reunioes).toContain("Trello ainda não está conectado");
    expect(reunioes).toContain("Fluxo futuro");
  });

  it("representa Produção → revisão interna → aprovação do cliente", () => {
    const producao = JSON.stringify(ROUTE_INFORMATION.producao);
    const aprovacoes = JSON.stringify(ROUTE_INFORMATION.aprovacoes);

    expect(producao).toContain(
      "Produção → revisão interna → aprovação do cliente",
    );
    expect(aprovacoes).toContain("Cliente não acessa a AV");
    expect(aprovacoes).toContain("Não há portal de cliente");
  });

  it("representa Relatório → correção do gestor → versão aprovada", () => {
    const relatorios = JSON.stringify(ROUTE_INFORMATION.relatorios);

    expect(relatorios).toContain(
      "Relatório → correção do gestor → versão aprovada",
    );
    expect(relatorios).toContain("revisão humana");
    expect(relatorios).toContain("Nenhum relatório real");
  });

  it("representa Rosa → risco → projeto ou gestor responsável", () => {
    const carteira = JSON.stringify(ROUTE_INFORMATION.carteira);
    const rosaPage = read("src/app/app/rosa/page.tsx");

    expect(carteira).toContain("Rosa → risco → projeto ou gestor responsável");
    expect(rosaPage).toContain("Projetos críticos");
    expect(rosaPage).toContain("sem decisão automática");
  });

  it("documenta arquitetura da informação e fluxos de usuário", () => {
    expect(
      existsSync(path.join(ROOT, "docs/INFORMATION_ARCHITECTURE.md")),
    ).toBe(true);
    expect(existsSync(path.join(ROOT, "docs/USER_FLOWS.md"))).toBe(true);

    const architecture = read("docs/INFORMATION_ARCHITECTURE.md");
    const flows = read("docs/USER_FLOWS.md");

    expect(architecture).toContain("Operação");
    expect(architecture).toContain("Administração");
    expect(architecture).toContain("PT-BR");
    expect(flows).toContain("Hoje → projeto → Cliente 360");
    expect(flows).toContain(
      "Reunião → Transcrição → Revisão → Tarefas → AV → Trello",
    );
  });

  it("documentação registra a Sessão 2 sem declarar validação operacional", () => {
    const docs = [
      read("README.md"),
      read("TASKS.md"),
      read("TESTING.md"),
      read("PROMPT_LOG.md"),
      read("docs/TRACEABILITY.md"),
    ].join("\n");

    expect(docs).toContain("Dia 4, Sessão 2");
    expect(docs).toContain("arquitetura da informação");
    expect(docs).not.toContain("validado em operação");
  });
});
