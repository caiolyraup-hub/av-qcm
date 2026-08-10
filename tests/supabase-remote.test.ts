import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Testes estáticos do Dia 5, Sessão 1 (conexão com Supabase remoto real).
 * Mesma estratégia das sessões anteriores: leitura de arquivo como texto,
 * sem rede, sem banco, sem credencial real. A verificação real contra o
 * serviço remoto vive em scripts/verify-remote-supabase.mjs
 * (npm run verify:remote), deliberadamente fora desta suíte.
 */

const ROOT = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(ROOT, relativePath), "utf-8");
}

describe(".env.local nunca pode ser commitado", () => {
  it(".gitignore ignora .env* mas preserva .env.example", () => {
    const gitignore = read(".gitignore");

    expect(gitignore).toMatch(/^\.env\*$/m);
    expect(gitignore).toMatch(/^!\.env\.example$/m);
  });

  it(".env.example continua sem nenhum valor real preenchido", () => {
    const source = read(".env.example");
    const assignmentLines = source
      .split("\n")
      .filter((line) => /^[A-Z0-9_]+=/.test(line));

    for (const line of assignmentLines) {
      const [, value] = line.split("=");
      if (line.startsWith("APP_ENV") || line.startsWith("APP_URL")) {
        continue;
      }
      expect(value.trim()).toBe("");
    }
  });
});

describe("script de verificação remota (scripts/verify-remote-supabase.mjs)", () => {
  const source = read("scripts/verify-remote-supabase.mjs");

  it("existe e não faz parte da suíte de testes local", () => {
    expect(
      existsSync(path.join(ROOT, "scripts/verify-remote-supabase.mjs")),
    ).toBe(true);

    const packageJson = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>;
    };

    expect(packageJson.scripts["verify:remote"]).toBe(
      "node scripts/verify-remote-supabase.mjs",
    );
    expect(packageJson.scripts.test).not.toContain("verify-remote");
  });

  it("lê configuração de variáveis de ambiente, nunca de valor fixo no código", () => {
    expect(source).toContain("process.env.NEXT_PUBLIC_SUPABASE_URL");
    expect(source).toContain(
      "process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
    expect(source).not.toMatch(/https:\/\/[a-z0-9]+\.supabase\.co/);
  });

  it("falha alto e claro (exit 1) quando a configuração está ausente, nunca pula silenciosamente", () => {
    expect(source).toContain("process.exit(1)");
    expect(source).toMatch(/Configuração remota ausente/);
  });

  it("nunca usa nem lê a service role key", () => {
    expect(source.toLowerCase()).not.toContain("service_role");
    expect(source.toLowerCase()).not.toContain("secret_key");
  });

  it("distingue erro de permissão (grant) de resultado vazio por RLS", () => {
    expect(source).toContain("42501");
  });
});

describe("migrations de grants do Data API (Dia 5, Sessão 1)", () => {
  const grants = read("supabase/migrations/20260809162334_data_api_grants.sql");
  const legacyFix = read(
    "supabase/migrations/20260809163203_fix_legacy_default_grants.sql",
  );
  const advisorFix = read(
    "supabase/migrations/20260809163716_fix_function_security_advisories.sql",
  );

  it("nenhuma migration de grants executa GRANT ALL (fora de comentário explicando o problema legado)", () => {
    for (const migration of [grants, legacyFix, advisorFix]) {
      const executableLines = migration
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"));
      expect(executableLines.join("\n").toLowerCase()).not.toMatch(/grant all/);
    }
  });

  it("nenhuma tabela de aplicação recebe grant para anon", () => {
    for (const migration of [grants, legacyFix, advisorFix]) {
      expect(migration).not.toMatch(/grant [a-z, ]+ on \w+ to anon\b/i);
    }
  });

  it("a correção de privilégio legado revoga anon/qcm_app explicitamente", () => {
    expect(legacyFix).toContain(
      "revoke all on organizations from anon, qcm_app",
    );
    expect(legacyFix).toMatch(
      /alter default privileges for role postgres in schema public\s+revoke all on tables from anon, authenticated, qcm_app/,
    );
  });

  it("a correção de funções revoga a execução direta por anon nas funções auxiliares de RLS", () => {
    expect(advisorFix).toContain(
      "revoke execute on function current_app_user_id() from anon",
    );
  });
});

describe("configuração de Auth interno (supabase/config.toml)", () => {
  const config = read("supabase/config.toml");

  it("cadastro público está desabilitado (auth e auth.email)", () => {
    expect(config).toMatch(/\[auth\][\s\S]*?enable_signup = false/);
    expect(config).toMatch(/\[auth\.email\][\s\S]*?enable_signup = false/);
  });

  it("login anônimo está desabilitado", () => {
    expect(config).toContain("enable_anonymous_sign_ins = false");
  });

  it("as URLs de redirecionamento ficam limitadas ao app local desta sessão, sem URL de produção", () => {
    expect(config).toMatch(/additional_redirect_urls = \[/);
    expect(config).toContain("http://localhost:3000/auth/callback");
    expect(config).not.toMatch(
      /additional_redirect_urls[\s\S]{0,300}https?:\/\/(?!localhost|127\.0\.0\.1)/,
    );
  });

  it("nenhum provedor social externo foi habilitado", () => {
    const externalProviderBlocks =
      config.match(/\[auth\.external\.\w+\][^[]*/g) ?? [];

    for (const block of externalProviderBlocks) {
      expect(block).toContain("enabled = false");
    }
  });
});

describe("documentação do ambiente remoto", () => {
  it("docs/SUPABASE_REMOTE.md existe e documenta os pontos obrigatórios", () => {
    const doc = read("docs/SUPABASE_REMOTE.md");

    expect(doc.length).toBeGreaterThan(2000);
    expect(doc).toContain("qcm-creative-factory");
    expect(doc).toContain("verify:remote");
    expect(doc.toLowerCase()).not.toContain('service_role" =');
    expect(doc).not.toMatch(/sb_secret_[a-zA-Z0-9]/);
  });

  it("nenhum documento versionado contém uma chave secreta ou senha real", () => {
    for (const relativePath of [
      "docs/SUPABASE_REMOTE.md",
      "RUNBOOK.md",
      "DECISIONS.md",
    ]) {
      const content = read(relativePath);
      expect(content).not.toMatch(/sb_secret_[a-zA-Z0-9]{10,}/);
      expect(content).not.toMatch(/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9/);
    }
  });
});
