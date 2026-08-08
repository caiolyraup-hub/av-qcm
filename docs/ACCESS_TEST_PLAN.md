# ACCESS_TEST_PLAN.md — Plano de testes de acesso

> Criado no Dia 3, Sessão 3. Este documento é a evidência legível de que
> autenticação (Dia 3, Sessão 1), matriz de permissões (Dia 3, Sessão 2)
> e RLS (Dia 2, Sessão 3) funcionam juntas de forma coerente — quem deve
> poder fazer algo consegue, e quem não deve é bloqueado. Não substitui
> [`docs/PERMISSIONS.md`](./PERMISSIONS.md) (a matriz completa),
> [`docs/RLS.md`](./RLS.md) (a barreira de banco) ou
> [`docs/ADMIN_EXPERIENCE.md`](./ADMIN_EXPERIENCE.md) (a experiência de
> produto) — é o índice que liga cada persona e cada regra ao teste
> automatizado que a prova, para alguém sem conhecimento técnico
> conseguir acompanhar "isso já foi verificado?" olhando esta página.

## 1. Como ler este plano

Cada persona (seção 3) tem uma lista curta de "deve poder" e "não deve
poder". Cada item aponta para o teste automatizado que o verifica. Todos
os testes rodam com `npm run test`, sem Supabase remoto, sem rede, sem
navegador — são funções puras chamadas com listas de papéis fictícias
(`tests/fixtures/personas.ts`). Isso prova a **lógica** de autorização
está correta; não prova, sozinho, que o banco de verdade vai se
comportar assim quando existir — para isso, ver a seção 5 ("O que só um
Supabase real vai provar").

## 2. Personas de teste

Definidas em [`tests/fixtures/personas.ts`](../tests/fixtures/personas.ts),
sem dado real sensível:

| Persona                  | E-mail                  | Papéis                              | Código de gestor | Assistente |
| ------------------------ | ----------------------- | ----------------------------------- | ---------------- | ---------- |
| Caio (Proprietário/Rosa) | `caiolyra.up@gmail.com` | `owner`, `administrator`, `manager` | `001`            | Rosa       |
| Administrador            | `admin@qcm.test`        | `administrator`                     | —                | —          |
| Vendedor                 | `vendedor@qcm.test`     | `salesperson`                       | —                | —          |
| Gestor                   | `gestor@qcm.test`       | `manager`                           | `002` (fictício) | —          |
| Operacional              | `operacional@qcm.test`  | `operational`                       | —                | —          |
| Usuário misto            | `misto@qcm.test`        | `salesperson`, `manager`            | `003` (fictício) | —          |
| Usuário sem papel        | `sempapel@qcm.test`     | (nenhum)                            | —                | —          |
| Não autenticado          | —                       | — (sem sessão)                      | —                | —          |

`caiolyra.up@gmail.com` é o mesmo e-mail já documentado desde o Dia 2
(`supabase/seed.sql`) — não é um segredo, é o dado de organização de
Caio. Os demais e-mails usam o domínio reservado `.test` (RFC 2606),
que nunca resolve na internet real — seguro para versionar.

## 3. Cenários por persona

### 3.1 Proprietário/Rosa (Caio, gestor `001`)

| Deve poder                                                        | Teste                                                     |
| ----------------------------------------------------------------- | --------------------------------------------------------- |
| Ser identificado como proprietário, gestor `001`, com a AV Rosa   | `tests/access-scenarios.test.ts` — "1. Proprietário/Rosa" |
| Acessar `/app`, a experiência Rosa e a administração              | idem                                                      |
| Ter permissões globais (catálogo inteiro)                         | idem + `tests/permissions.test.ts`                        |
| Ver todos os projetos e a visão global da AV                      | idem                                                      |
| Ler conversas corporativas de qualquer usuário                    | idem + `tests/authorize.test.ts`                          |
| **Não perder** a proteção contra remoção do próprio papel `owner` | idem + `tests/authorize.test.ts`                          |
| Ter ações sensíveis exigindo confirmação, mesmo sendo o dono      | idem                                                      |

### 3.2 Administrador

| Deve poder / não deve poder                            | Teste                                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Acessar administração; ter permissões delegadas amplas | `tests/access-scenarios.test.ts` — "2. Administrador"                             |
| **Não** remover o papel `owner` de ninguém             | idem + `tests/authorize.test.ts`                                                  |
| **Não** agir fora da própria organização               | Responsabilidade da RLS, não da matriz — ver `tests/rls.test.ts` e seção 5 abaixo |
| **Não** ser tratado como cliente                       | `tests/permissions.test.ts` ("não existe papel de cliente")                       |

### 3.3 Vendedor

| Deve poder / não deve poder                               | Teste                                            |
| --------------------------------------------------------- | ------------------------------------------------ |
| Criar projeto e editar dados comerciais permitidos        | `tests/access-scenarios.test.ts` — "3. Vendedor" |
| **Não** transferir projeto, **não** alterar saúde/estágio | idem + `tests/permissions.test.ts`               |
| **Não** acessar Rosa nem a administração global           | idem                                             |
| Conversar com a AV só em escopo comercial/onboarding      | idem                                             |

### 3.4 Gestor

| Deve poder / não deve poder                                             | Teste                                                                                                                                                                     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Acessar projetos atribuídos; usar a AV para análise da própria carteira | `tests/access-scenarios.test.ts` — "4. Gestor"                                                                                                                            |
| **Não** ter visão global (`projects.view.all`)                          | idem                                                                                                                                                                      |
| **Não** acessar projeto de outro gestor                                 | Responsabilidade da RLS (`project_assignments.is_current`) — `tests/rls.test.ts`; a matriz garante que o gestor nunca recebe visão global que dispensaria esse isolamento |
| **Não** alterar papéis, **não** apagar auditoria                        | idem + `tests/permissions.test.ts`                                                                                                                                        |

### 3.5 Operacional

| Deve poder / não deve poder                                            | Teste                                               |
| ---------------------------------------------------------------------- | --------------------------------------------------- |
| Atuar no escopo operacional atribuído (onboarding, briefing)           | `tests/access-scenarios.test.ts` — "5. Operacional" |
| **Não** ter visão global, **não** transferir projeto                   | idem                                                |
| **Não** alterar papéis, **não** acessar Rosa, **não** apagar histórico | idem                                                |

### 3.6 Usuário misto (vendedor + gestor)

| Deve poder / não deve poder                                         | Teste                                                 |
| ------------------------------------------------------------------- | ----------------------------------------------------- |
| Somar as permissões dos dois papéis                                 | `tests/access-scenarios.test.ts` — "6. Usuário misto" |
| **Continuar sem poder** remover o proprietário nem apagar auditoria | idem                                                  |
| Continuar limitado por atribuição (sem visão global)                | idem                                                  |

### 3.7 Usuário sem papel

| Deve poder / não deve poder                             | Teste                                                     |
| ------------------------------------------------------- | --------------------------------------------------------- |
| Ser negado por padrão em qualquer domínio de permissão  | `tests/access-scenarios.test.ts` — "7. Usuário sem papel" |
| **Não** ter administração, Rosa ou permissão de projeto | idem                                                      |

### 3.8 Não autenticado

| Deve poder / não deve poder                           | Teste                                                   |
| ----------------------------------------------------- | ------------------------------------------------------- |
| Resolver sempre para "requires-login" em rota interna | `tests/access-scenarios.test.ts` — "8. Não autenticado" |
| `/login` continuar acessível                          | idem + `tests/auth.test.ts`                             |
| **Não** existir cadastro público em nenhuma rota      | idem + `tests/auth.test.ts`                             |

## 4. Casos transversais

- **Papel desconhecido/corrompido nunca derruba a aplicação** — se um
  valor fora dos cinco papéis conhecidos chegasse à matriz (dado
  corrompido, erro de digitação em uma migration futura), o sistema
  ignora esse papel em vez de lançar exceção. Bug encontrado e corrigido
  nesta sessão em `src/lib/permissions/matrix.ts`
  (`permissionsForRoles`) e endurecido em
  `src/server/auth/current-user.ts` (validação contra `ROLE_CODES`, não
  apenas truthiness) — ver `DECISIONS.md`. Testado em
  `tests/access-scenarios.test.ts` ("Papel desconhecido/corrompido").
- **AV como ChatGPT interno, escopo por papel** — existe uma permissão
  equivalente a `ai.assistant.chat` (`ai.chat.own_scope`, concedida a
  todo papel autenticado) e cada papel tem seu escopo adicional
  específico (`ai.chat.assigned_projects` para gestor,
  `ai.chat.sales_support` para vendedor, `ai.chat.operational_tasks`
  para operacional, `ai.chat.global_scope` só para Rosa/Administrador).
  Testado em `tests/access-scenarios.test.ts` ("AV como ChatGPT
  interno").
- **Ações sensíveis nunca são automáticas** — `isSensitiveAction`
  reconhece as onze ações da lista de `docs/PERMISSIONS.md` seção 6;
  `resolveAccessState` (`src/server/auth/access.ts`, novo nesta sessão)
  sempre retorna `"requires-confirmation"` para uma ação sensível
  permitida, nunca `"allowed"` direto. Testado em
  `tests/access-scenarios.test.ts` e `tests/authorize.test.ts`.
- **Rotas mínimas não dependem de segredo para renderizar** —
  `/app`, `/app/admin` e `/app/rosa` não referenciam nenhuma variável de
  ambiente além de `NEXT_PUBLIC_*`; o build passa sem
  `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  configuradas (mostrando o aviso de Supabase não configurado em vez de
  quebrar). Testado em `tests/access-scenarios.test.ts`.
- **RLS e matriz de permissões continuam camadas distintas e
  documentadas** — reforçado por leitura estática de `docs/RLS.md`
  seção 9 e `docs/PERMISSIONS.md` seção 1 em
  `tests/access-scenarios.test.ts`, além dos testes já existentes
  (`tests/rls.test.ts`, `tests/admin-experience.test.ts`) que
  confirmam ausência de `user_metadata`/`service_role`/`using (true)`/
  liberação para `anon` em qualquer parte relevante do código e do SQL.

## 5. O que só um Supabase real vai provar

Todos os testes deste plano são unitários/estáticos — chamam funções
puras com listas de papéis ou leem arquivos como texto. Eles provam que
**a lógica** de autorização está correta e coerente entre si. O que eles
**não podem provar sem um projeto Supabase real conectado** (ver
`RUNBOOK.md`):

1. Um gestor autenticado de verdade realmente recebe zero linhas ao
   consultar o projeto de outro gestor (RLS em ação).
2. `auth.uid()` resolve de fato para o `app_users.auth_user_id` de Caio
   depois do vínculo manual.
3. O login por e-mail/senha funciona ponta a ponta, incluindo os casos
   de erro (`/login` com credencial inválida).
4. Uma tentativa de escrita negada pela RLS realmente devolve um erro
   tratável pela aplicação, não uma exceção não capturada.

Esses quatro pontos ficam registrados como checklist manual em
`RUNBOOK.md` ("Checklist manual para validar login real no Supabase"),
a ser executado quando um projeto Supabase remoto existir.

## 6. Resultado desta sessão

Todos os testes abaixo passam localmente (`npm run test`), sem Supabase
remoto:

- `tests/access-scenarios.test.ts` (novo) — cenários integrados por
  persona, casos transversais.
- `tests/permissions.test.ts`, `tests/authorize.test.ts`,
  `tests/admin-experience.test.ts` (Dia 3, Sessão 2) — continuam
  passando, sem alteração de comportamento esperado.
- `tests/auth.test.ts`, `tests/roles.test.ts` (Dia 3, Sessão 1) —
  continuam passando.
- `tests/rls.test.ts`, `tests/schema.test.ts`, `tests/security-docs.test.ts`,
  `tests/codes.test.ts`, `tests/health.test.ts` (Dia 1/2) — continuam
  passando.

Total após esta sessão: ver `TESTING.md`.
