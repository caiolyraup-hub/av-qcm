# TESTING.md — Estratégia de testes

## Pirâmide de testes

1. **Unitários** (base, maioria dos testes) — funções puras e regras de
   domínio, sem I/O.
2. **Integração** — interação entre módulos internos e, futuramente, com
   Supabase/APIs externas em ambiente controlado.
3. **E2E (futuro)** — fluxos completos via navegador, quando houver telas
   operacionais reais a validar ponta a ponta.

## Testes unitários

- Ferramenta: **Vitest**.
- Cobrem funções puras em `src/lib` e `src/server` (ex.: `buildHealthPayload`
  em `src/server/health.ts`).
- Não dependem de rede, banco de dados, navegador ou credenciais.
- Localização: `tests/*.test.ts`, espelhando o que está sendo testado.

## Testes de integração (futuro)

- Serão introduzidos quando houver Supabase e rotas que dependam de estado
  persistido. Usarão um banco de teste isolado, nunca o banco de produção.

## E2E (futuro)

- Planejado para quando existirem fluxos operacionais completos (login,
  cadastro de cliente, aprovação). Ferramenta a definir em sessão própria.

## Segurança e permissões

- A partir da introdução de autenticação, todo teste de rota protegida deve
  cobrir explicitamente o caso de acesso negado, não apenas o caso feliz.
- Testes de segurança devem validar que dados sensíveis nunca aparecem em
  respostas públicas (ver teste de `/api/health` como exemplo mínimo).

## Idempotência

- Operações que sincronizam dados com sistemas externos (Trello, Drive)
  deverão ter teste garantindo que rodar a mesma sincronização duas vezes
  não duplica dados. Ainda não aplicável nesta sessão.

## Testes de IA (futuro)

- Quando a camada de IA existir, respostas de modelo não serão testadas por
  igualdade exata de texto; testes validarão estrutura de saída, chamadas de
  ferramentas esperadas e ausência de vazamento de dados sensíveis no
  prompt/; resposta.

## Comandos locais atuais

```bash
npm run test        # roda a suíte uma vez
npm run test:watch  # roda em modo observador durante o desenvolvimento
```

## Integração contínua

`.github/workflows/ci.yml` roda a mesma sequência de verificação
(`format:check`, `lint`, `typecheck`, `test`, `build`) em `pull_request`,
em `push` para `main` e sob `workflow_dispatch`, com Node.js 24 e
permissões mínimas (`contents: read`). Não acessa secrets, Supabase, nem
faz deploy.

**Importante:** a CI foi criada e validada localmente nesta sessão — os
comandos que ela chama existem e passam no ambiente local — mas **ainda
não foi executada no GitHub**, porque este repositório não tem remote
configurado. Validação local não é equivalente a uma execução real de CI;
a primeira execução real só ocorre quando o repositório for publicado e
um `pull_request`/`push` disparar o workflow.

## Critério para uma sessão ser considerada concluída

Uma sessão só é considerada concluída quando, localmente:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

todos executam com sucesso, sem etapas puladas ou ignoradas. Critérios
mais detalhados por tipo de entrega estão em
[`docs/DEFINITION_OF_DONE.md`](./docs/DEFINITION_OF_DONE.md).
