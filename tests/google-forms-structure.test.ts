import { describe, expect, it } from "vitest";
import {
  ONBOARDING_FORM_INTRO_NOTICE,
  ONBOARDING_FORM_QUESTIONS,
  ONBOARDING_FORM_SECTIONS,
  ONBOARDING_TEMPLATE_KEY,
  ONBOARDING_TEMPLATE_VERSION,
  ONBOARDING_TOTAL_QUESTIONS,
  ONBOARDING_TOTAL_SECTIONS,
  buildOnboardingDriveFileName,
  buildOnboardingFormTitle,
  buildTemporaryFormDocumentName,
  computeOnboardingTemplateDigest,
  computeQuestionStructuralDigest,
  normalizeFormDisplayName,
  questionExpectedIndex,
} from "@/server/google/formsStructure";

describe("template de onboarding aprovado", () => {
  it("tem exatamente 5 seções e 19 perguntas, como aprovado por Caio", () => {
    expect(ONBOARDING_TOTAL_SECTIONS).toBe(5);
    expect(ONBOARDING_FORM_SECTIONS).toHaveLength(5);
    expect(ONBOARDING_TOTAL_QUESTIONS).toBe(19);
    expect(ONBOARDING_FORM_QUESTIONS).toHaveLength(19);
  });

  it("toda pergunta pertence a uma seção existente", () => {
    const sectionKeys = new Set(ONBOARDING_FORM_SECTIONS.map((s) => s.key));
    for (const question of ONBOARDING_FORM_QUESTIONS) {
      expect(sectionKeys.has(question.sectionKey)).toBe(true);
    }
  });

  it("toda chave de pergunta é única (identidade interna estável)", () => {
    const keys = ONBOARDING_FORM_QUESTIONS.map((q) => q.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("toda chave de seção é única", () => {
    const keys = ONBOARDING_FORM_SECTIONS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("multiple_choice sempre tem ao menos duas opções; short_answer/paragraph nunca têm opções", () => {
    for (const question of ONBOARDING_FORM_QUESTIONS) {
      if (question.type === "multiple_choice") {
        expect((question.options ?? []).length).toBeGreaterThanOrEqual(2);
      } else {
        expect(question.options).toBeUndefined();
      }
    }
  });

  it("nenhum tipo de upload de arquivo existe no template", () => {
    for (const question of ONBOARDING_FORM_QUESTIONS) {
      expect(question.type).not.toBe("file_upload");
    }
  });

  it("a maioria dos campos é obrigatória — só o histórico de campanhas é opcional (dado não estruturado ainda existente)", () => {
    const optional = ONBOARDING_FORM_QUESTIONS.filter((q) => !q.required);
    expect(optional).toHaveLength(1);
    expect(optional[0].key).toBe("campaign_and_sales_history");
  });

  it("template_key e versão são estáveis", () => {
    expect(ONBOARDING_TEMPLATE_KEY).toBe("client_onboarding");
    expect(ONBOARDING_TEMPLATE_VERSION).toBe(1);
  });
});

describe("aviso de privacidade obrigatório", () => {
  it("cobre uso operacional, proibição de segredos, minimização de dados e estado não publicado", () => {
    expect(ONBOARDING_FORM_INTRO_NOTICE).toMatch(/QCM Digital/);
    expect(ONBOARDING_FORM_INTRO_NOTICE).toMatch(/senhas|tokens|credenciais/i);
    expect(ONBOARDING_FORM_INTRO_NOTICE).toMatch(/informações sensíveis/i);
    expect(ONBOARDING_FORM_INTRO_NOTICE).toMatch(/validação/i);
  });
});

describe("digest determinístico do template", () => {
  it("é estável entre chamadas (mesmo conteúdo -> mesmo digest)", () => {
    expect(computeOnboardingTemplateDigest()).toBe(
      computeOnboardingTemplateDigest(),
    );
  });

  it("nunca é um valor vazio ou trivial", () => {
    const digest = computeOnboardingTemplateDigest();
    expect(digest).toHaveLength(64); // sha256 hex
    expect(digest).not.toBe("0".repeat(64));
  });

  it("o digest por pergunta muda quando o conteúdo da pergunta muda", () => {
    const question = ONBOARDING_FORM_QUESTIONS[0];
    const original = computeQuestionStructuralDigest(question);
    const changed = computeQuestionStructuralDigest({
      ...question,
      required: !question.required,
    });
    expect(changed).not.toBe(original);
  });
});

describe("questionExpectedIndex", () => {
  it("devolve a posição estável de uma pergunta pela chave interna", () => {
    expect(questionExpectedIndex("company_name")).toBe(0);
  });

  it("lança erro para uma chave inexistente — nunca devolve -1 silenciosamente", () => {
    expect(() => questionExpectedIndex("chave-inexistente")).toThrow();
  });
});

describe("normalizeFormDisplayName", () => {
  it("colapsa espaços repetidos e remove caracteres de controle", () => {
    expect(normalizeFormDisplayName("  Empresa   Exemplo  ")).toBe(
      "Empresa Exemplo",
    );
  });

  it("nunca fica vazio", () => {
    expect(normalizeFormDisplayName("   ")).toBe("Sem nome");
  });

  it("preserva acentos em português", () => {
    expect(normalizeFormDisplayName("Onboarding — Reunião")).toContain(
      "Reunião",
    );
  });

  it("tem um limite de tamanho seguro e documentado", () => {
    const huge = "a".repeat(500);
    expect(normalizeFormDisplayName(huge).length).toBeLessThanOrEqual(200);
  });
});

describe("nomenclatura aprovada", () => {
  it("título do formulário segue 'Onboarding QCM — [código] — [empresa]'", () => {
    expect(buildOnboardingFormTitle("00001", "Barbearia Costta")).toBe(
      "Onboarding QCM — 00001 — Barbearia Costta",
    );
  });

  it("nome do arquivo no Drive segue '[código] — [empresa] — Onboarding'", () => {
    expect(buildOnboardingDriveFileName("00001", "Barbearia Costta")).toBe(
      "00001 — Barbearia Costta — Onboarding",
    );
  });

  it("nome temporário do documento contém o marcador opaco e nunca um segredo/e-mail", () => {
    const name = buildTemporaryFormDocumentName("av-qcm-forms:abc-123");
    expect(name).toContain("av-qcm-forms:abc-123");
    expect(name).not.toMatch(/@/);
  });

  it("nomenclatura nunca inclui um UUID interno de cliente cru fora do marcador opaco", () => {
    const title = buildOnboardingFormTitle("00001", "Barbearia Costta");
    expect(title).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    );
  });
});
