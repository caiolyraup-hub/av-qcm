# DATA_MODEL.md — Modelo de dados

> Este documento cobre dois momentos: o **modelo conceitual** do Dia 1
> (entidades, relações e mutabilidade, sem SQL) e o **modelo físico**
> iniciado no **Dia 2, Sessão 1** (`supabase/migrations/`), que implementa
> um subconjunto reproduzível desse conceito em SQL puro. Políticas de
> acesso (RLS) continuam fora de escopo — previstas para a Sessão 3 do
> Dia 2.
>
> A lista completa de entidades de domínio, com glossário e regras de
> negócio associadas, vive em [`docs/DOMAIN.md`](./docs/DOMAIN.md) (seções
> 2 e 4). A seção "Modelo físico" abaixo documenta o que existe de fato em
> `supabase/migrations/20260807000001_core_schema.sql`.

## Entidades futuras principais

- **Organização** — a QCM Digital como tenant único do sistema.
- **Usuários** — funcionários com acesso à AV.
- **Papéis** — conjuntos de permissões atribuíveis a usuários.
- **Gestores** — usuários com código numérico único e imutável de 3
  algarismos (ex.: Caio = `001`).
- **Projetos** — código numérico único e imutável de 5 algarismos;
  identificação visual `Nome da empresa — Nome do decisor — 04217`.
- **Atribuições** — vínculo entre gestores/colaboradores e projetos ou
  tarefas.
- **Clientes e decisores** — empresas clientes e as pessoas que decidem por
  elas (sem acesso ao sistema).
- **Onboarding** — processo estruturado de entrada de um novo cliente ou
  projeto.
- **Tarefas** — unidades de trabalho, projetadas futuramente em espelho com
  o Trello.
- **Reuniões** — encontros registrados (Google Meet).
- **Transcrições** — texto derivado de reuniões.
- **Campanhas** — campanhas de mídia paga associadas a um projeto.
- **Métricas** — dados quantitativos importados (ex.: planilhas do Meta
  Ads).
- **Conteúdos** — roteiros, imagens e demais materiais produzidos.
- **Aprovações** — decisões de aceite/rejeição sobre conteúdos ou entregas.
- **Conversas** — comunicação corporativa registrada na AV.
- **Relatórios** — consolidações periódicas de resultado ou status.
- **Memória** — memória operacional persistente da organização e de cada
  AV individual.
- **Custos de IA** — rastreamento de custo de uso de provedores de IA.
- **Auditoria** — trilha de quem fez o quê e quando, para fins de
  rastreabilidade e segurança.

## Relações conceituais principais

- Organização `1—N` Usuário; Usuário `1—1` Assistente virtual.
- Usuário (papel Gestor) `1—N` Projeto, via Carteira/Atribuição (histórico
  preservado — ver mutabilidade abaixo).
- Cliente `1—1` Decisor (principal); Cliente `1—N` Projeto (um cliente pode
  ter mais de um projeto ao longo do tempo, cada um com seu próprio
  código).
- Projeto `1—1` Onboarding; Onboarding `1—N` Reunião; Reunião `0—1`
  Transcrição.
- Projeto `1—N` Campanha; Campanha `0—1` Declaração de lançamento.
- Projeto `1—N` Conteúdo (roteiro/imagem/vídeo); Conteúdo `1—N` Aprovação/
  Correção (histórico, nunca sobrescrito).
- Projeto `1—N` Relatório (semanal/parcial/mensal); Projeto `1—N`
  Consolidação (trimestral/anual).
- Projeto `1—N` Risco; Risco `1—N` Alerta.
- Projeto `1—N` Evento de auditoria; Usuário `1—N` Evento de auditoria
  (autor).

Cardinalidades exatas e chaves estrangeiras são decisão do Dia 2; o
objetivo aqui é apenas registrar a forma do grafo de domínio.

## Dados imutáveis e histórico (a preservar no schema físico)

- **Imutáveis por invariante** (ver `docs/DOMAIN.md` seção 8): código de
  gestor, código de projeto, eventos de auditoria, aprovações já
  registradas.
- **Histórico obrigatório, não sobrescrita**: atribuições/transferências
  de projeto (cada transferência é um novo registro, não uma atualização);
  aprovações e correções de conteúdo; declarações de lançamento.
- **Mutável com trava condicional**: dados de onboarding, potencialmente
  sujeitos à janela de 14 dias entre alterações — regra ainda não
  validada, ver `docs/OPEN_QUESTIONS.md` (Q-MEM-01, Q-MEM-02).

## Identificadores: decisão confirmada (Sessão 3)

- **Código de gestor**: gerado automaticamente pelo banco; 3 algarismos;
  faixa `001`–`999`; `001` reservado para Caio; único, imutável, nunca
  reutilizado. Um usuário com múltiplos papéis mantém um único código.
- **Código de projeto**: gerado automaticamente pelo banco; 5 algarismos;
  faixa `00001`–`99999`; único, imutável, nunca reutilizado; preservado em
  transferência, pausa, encerramento ou arquivamento.
- **Chave primária interna**: todo projeto tem um UUID interno (não
  exibido ao usuário) como chave primária; o código de 5 algarismos é o
  identificador humano, exposto na interface.
- Mecanismo físico exato (sequence, função transacional com proteção de
  concorrência, etc.) é decisão do Dia 2, mas não pode violar as
  invariantes acima — ver `docs/DOMAIN.md` seção 5.1 e `DECISIONS.md`.

## Contratos conceituais de completude (Sessão 3)

> Registrados aqui para desbloquear o schema físico do Dia 2 e o workflow
> de onboarding do Dia 11/gatilho do Dia 12. **Não implementados nesta
> sessão.** Substituem as questões abertas Q-ONB-01 e Q-ONB-02 (ver
> `DECISIONS.md` e `docs/OPEN_QUESTIONS.md`).
>
> Estados explícitos permitidos para campos opcionais/desconhecidos:
> `Não informado`, `Não se aplica`, `Aguardando cliente`, `Aguardando
validação`. Uma informação opcional nunca é simulada; um campo vazio não
> equivale automaticamente a "não se aplica" — o estado precisa ser
> explícito. **Campos essenciais de campanha, identificação ou
> responsabilidade não podem ser substituídos por "não informado" para
> liberar produção.** A completude é versionada e auditável.

### Onboarding completo (26 campos)

1. Projeto e códigos vinculados.
2. Nome da empresa.
3. Nome do decisor.
4. Contato do decisor.
5. Segmento do cliente.
6. Modelo do negócio (barbearia, salão com agendamento, salão express).
7. Cidade, endereço ou área de atendimento.
8. Objetivo principal do projeto.
9. Serviços ou ofertas prioritárias.
10. Faixa de preços ou ticket relevante.
11. Público-alvo.
12. Instagram, com valor ou indicação explícita de indisponibilidade.
13. WhatsApp de destino, quando aplicável.
14. Orçamento mensal ou diário disponível para mídia.
15. Estratégia inicial de campanha ou indicação de que aguarda validação.
16. Diferenciais do negócio.
17. Histórico conhecido de campanhas e vendas, quando disponível.
18. Prazo do onboarding.
19. Data pretendida para início da campanha.
20. Responsável interno pelo projeto.
21. Reunião de onboarding realizada.
22. Transcrição ingerida ou relatório manual registrado (quando a
    transcrição não estiver disponível).
23. Principais decisões, dúvidas, compromissos e prazos da reunião
    processados.
24. Situação dos acessos necessários.
25. Aniversário do sócio e da empresa, ou indicação explícita de "não
    informado".
26. Confirmação humana do gestor responsável.

### Formulário de design completo (17 campos)

1. Identidade ou nome da marca.
2. Status da logo: arquivo enviado; link informado; logo já existente no
   Drive; ou confirmação explícita de que a empresa ainda não possui
   logo.
3. Cores da marca ou indicação explícita de ausência de preferência.
4. Fontes utilizadas ou indicação explícita de ausência de preferência.
5. Estilo visual desejado.
6. Referências visuais ou indicação de que não existem.
7. Elementos que devem ser evitados.
8. Oferta, serviço ou tema principal da produção.
9. Informações obrigatórias que precisam aparecer.
10. CTA desejado.
11. Formatos ou canais pretendidos.
12. Fotografias e materiais disponíveis.
13. Autorização ou restrição de uso das imagens fornecidas.
14. Observações do cliente.
15. Data e hora da resposta.
16. Identificador da versão da resposta.
17. Ausência de perguntas obrigatórias sem resposta.

Respostas como "sem preferência" ou "não possuo" são válidas quando
explícitas; campo vazio não é.

### Gatilho de produção (condição dupla — Dia 12)

Exige simultaneamente: onboarding completo e confirmado (contrato acima)

- formulário de design completo (contrato acima) + nenhuma execução
  anterior ativa para a mesma versão dos dois requisitos. O disparo deve
  futuramente ser **idempotente** (ver `TESTING.md`, seção Idempotência, e
  `RISKS.md` R-22).

## Observações de modelagem para o Dia 2

- Códigos de gestor e de projeto devem ser gerados e validados no banco
  (não apenas na aplicação), com restrição `UNIQUE` e geração protegida
  contra condição de corrida; falha de geração (esgotamento do espaço de
  códigos) deve ser tratada como erro controlado, não silencioso.
- Rosa (AV de Caio) precisa de um modelo de permissões que permita acesso
  total à organização — isso deve ser modelado como um papel explícito, não
  como exceção hardcoded. Escopo de auditoria já decidido — ver
  `docs/DOMAIN.md` seção 5.12 e `DECISIONS.md`.
- Toda entidade que reflete dados de sistema externo (ex.: tarefas do
  Trello) precisa de um campo de origem/sincronização para preservar a AV
  como fonte da verdade em caso de conflito.
- Atribuição/transferência de projeto deve ser modelada como tabela de
  histórico (append-only), não como um campo único sobrescrito no
  projeto — necessário para auditoria (`docs/DOMAIN.md` seção 5, REQ-ADM-02
  em `docs/TRACEABILITY.md`).
- Política de consentimento, finalidade e retenção de dados pessoais
  (cliente/decisor) precisa ser definida antes do schema físico —
  ver `docs/RISKS.md` R-05.

## Modelo físico (Dia 2, Sessão 1)

> Implementado em `supabase/migrations/20260807000001_core_schema.sql`,
> SQL puro (sem conexão com Supabase remoto). Cobre um subconjunto do
> modelo conceitual acima — apenas as entidades centrais necessárias para
> identidade interna, carteira de projetos e auditoria. As demais
> entidades de `docs/DOMAIN.md` seção 4 (reuniões, campanhas, conteúdo,
> relatórios, memória, custos etc.) chegam em migrations dos dias
> correspondentes (ver `docs/MODULES.md`).

### Tabelas criadas

| Tabela                  | Cobre                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------- |
| `organizations`         | Tenant único (QCM Digital); todo isolamento futuro parte daqui.                                    |
| `app_users`             | Funcionários internos — nunca clientes.                                                            |
| `roles`                 | Catálogo de papéis do sistema (`owner`, `administrator`, `salesperson`, `manager`, `operational`). |
| `user_roles`            | Papéis acumuláveis por usuário (docs/DOMAIN.md 3.1) — N papéis por usuário.                        |
| `manager_profiles`      | Código de gestor (3 dígitos) — um por pessoa, independente de quantos papéis acumule.              |
| `companies`             | Clientes da QCM — sem login, nunca usuários.                                                       |
| `decision_makers`       | Decisores de cada cliente.                                                                         |
| `projects`              | UUID interno + código de projeto (5 dígitos); estágio e saúde como colunas separadas.              |
| `project_assignments`   | Histórico apensável de atribuição/transferência (não sobrescreve; ver seção abaixo).               |
| `onboarding_records`    | Casca versionada do onboarding; contrato de 26 campos ainda não é imposto por coluna.              |
| `design_brief_versions` | Casca versionada do formulário de design; contrato de 17 campos idem.                              |
| `audit_logs`            | Onze campos exigidos por `docs/DOMAIN.md` seção 5.12; append-only por trigger.                     |

### Decisões físicas desta sessão

- **Chaves primárias:** `uuid` via `gen_random_uuid()` (extensão
  `pgcrypto`) em toda tabela — nenhuma chave inteira sequencial exposta
  como identificador.
- **Instantes:** sempre `timestamptz`, nunca `timestamp` sem fuso —
  coerente com a regra de persistir em UTC e exibir em `America/Maceio`
  (ver `ARCHITECTURE.md`).
- **Códigos de gestor e projeto:** gerados por `sequence` dedicada
  (`manager_code_seq`, `project_code_seq`) através das funções
  `private.next_manager_code()`/`private.next_project_code()`. Sequences
  do Postgres são atômicas mesmo sob concorrência — satisfaz a exigência
  de geração protegida contra condição de corrida sem precisar de lock
  explícito. Esgotar a faixa (`> 999` ou `> 99999`) levanta uma exceção
  controlada em vez de dar wrap-around silencioso. `001` fica reservado
  para Caio porque ele é o primeiro registro inserido em
  `manager_profiles` (ver `supabase/seed.sql`), não por um caso especial
  no código.
  - **Atualizado no Dia 5, Sessão 2:** deixou de ser `default` de coluna
    — um `DEFAULT` é avaliado antes da política `with check` de RLS,
    então um insert não autorizado ainda assim consumia um código
    permanentemente antes de ser rejeitado (achado de segurança real).
    Agora é um trigger `before insert` (`private.assign_manager_code()`/
    `private.assign_project_code()`) que confirma autorização antes de
    chamar a função — e rejeita um código informado explicitamente no
    insert, sempre. Ver `docs/RLS.md` seção 12.2.
- **Formato dos códigos:** reforçado por `CHECK` (`^[0-9]{3}$` e
  `^[0-9]{5}$`), além do `UNIQUE` — mesmo uma inserção manual fora do
  fluxo normal não pode violar o formato.
- **Imutabilidade dos códigos:** trigger `BEFORE UPDATE` em
  `manager_profiles` e `projects` (`prevent_code_update()`) que rejeita
  qualquer `UPDATE` que altere `manager_code`/`project_code`. Estratégia
  escolhida em vez de depender só de convenção de aplicação, porque a
  invariante é do domínio (`docs/DOMAIN.md` seção 8), não apenas uma
  preferência de UI.
- **Estágio operacional × saúde:** colunas independentes em `projects`
  (`stage`, `health`), cada uma com seu próprio `CHECK` — nunca um único
  campo combinado, para não perder a distinção exigida pela sessão entre
  "onde o projeto está no processo" e "como o projeto está indo".
- **Histórico de atribuição/transferência:** uma única tabela
  `project_assignments`, apensável — uma transferência fecha a linha
  atual (`unassigned_at`) e insere uma nova, nunca faz `UPDATE` do
  gestor em `projects` diretamente com perda de histórico. Cobre tanto
  "atribuição" quanto "evento de transferência" do mesmo jeito, porque
  uma transferência é, estruturalmente, uma nova atribuição com uma
  antecessora — não foram criadas duas tabelas paralelas para o mesmo
  fato.
- **Auditoria append-only:** `audit_logs` tem os onze campos de
  `docs/DOMAIN.md` seção 5.12 (ator, assistente utilizada, tipo, objeto
  afetado, projeto/usuário relacionado, valor anterior/novo, resultado,
  correlação, justificativa) e dois triggers que rejeitam `UPDATE`/
  `DELETE` incondicionalmente. Isso não substitui RLS (quem pode
  `SELECT` ainda é irrestrito nesta sessão) — é a parte da invariante de
  imutabilidade que não depende de política de acesso.
- **Onboarding e formulário de design:** `onboarding_records` e
  `design_brief_versions` existem como cascas versionadas
  (`version`, `status`, `data jsonb`) para não bloquear o schema com uma
  decisão de 26/17 colunas rígidas antes do workflow real (Dia 11). O
  contrato de campos definido mais acima neste documento será aplicado
  como estrutura de `data` (ou colunas próprias) quando o Dia 11
  implementar o workflow — decisão adiada intencionalmente, não
  esquecida.

### Índices criados

Por organização (`organization_id`), por código de projeto
(`project_code`), por código de gestor (`manager_code`), por responsável
atual (`current_manager_id`), por estágio (`stage`), por saúde
(`health`), e por projeto em cada tabela de histórico/log
(`project_assignments.project_id`, `onboarding_records.project_id`,
`design_brief_versions.project_id`, `audit_logs.related_project_id`).
Nenhum índice especulativo além destes — todos correspondem a uma
consulta prevista explicitamente nesta sessão.

### Isolamento por organização (preparado, não aplicado)

Toda tabela que representa dado sensível ou operacional carrega
`organization_id` desde já (`app_users`, `manager_profiles`, `companies`,
`projects`, `audit_logs`), para que a Sessão 3 do Dia 2 adicione RLS sem
precisar alterar o schema. **RLS ainda não existe nesta sessão** — hoje
qualquer conexão com privilégio de leitura enxerga todas as
organizações/carteiras. Isso é aceitável apenas em ambiente local de
desenvolvimento, sem dado real de cliente.

### O que fica para sessões futuras

- Colunas estruturadas para os 26 campos de onboarding e 17 campos do
  formulário de design (Dia 11), hoje apenas uma casca versionada com
  `data jsonb`.
- Demais entidades de domínio não cobertas nesta migration (reuniões,
  campanhas, conteúdo, relatórios, memória, custos, notificações) —
  cada uma chega na migration do dia correspondente em `docs/MODULES.md`.
- Conexão com um projeto Supabase remoto — mesmo com o código de login
  pronto desde o Dia 3, Sessão 1, esta sessão só produz SQL local
  versionado; ver seção "Vínculo `auth.users` ↔ `app_users`" abaixo.

## Revisão de segurança e consistência (Dia 2, Sessão 2)

> Sessão de revisão, não de nova modelagem: leu o schema da Sessão 1
> linha a linha em busca de inconsistências reais, corrigiu o que era
> pequeno e seguro, e documentou o resto. Modelo de ameaças completo em
> [`docs/THREAT_MODEL.md`](./docs/THREAT_MODEL.md); política de retenção
> em [`docs/RETENTION.md`](./docs/RETENTION.md).

### Correções aplicadas na migration nesta sessão

Todas aditivas — nenhuma tabela, coluna ou constraint da Sessão 1 foi
removida ou renomeada:

1. **`idx_audit_logs_created_at`** — índice óbvio que faltava: consultas
   de auditoria por período são o padrão de uso mais comum da tabela.
2. **`uq_project_assignments_one_current_per_project`** — índice único
   parcial (`WHERE is_current`) que impede duas linhas `is_current =
true` para o mesmo projeto. Antes desta sessão, nada no banco
   impedia dois "gestores atuais" simultâneos para um mesmo projeto —
   violação silenciosa da invariante "um projeto tem sempre um único
   gestor responsável" (`docs/DOMAIN.md` seção 8).
3. **`idx_project_assignments_manager_current`** — índice parcial que
   dá suporte direto ao padrão de consulta que a RLS da Sessão 3 vai
   usar ("gestor vê apenas os projetos que gerencia atualmente").
4. **`project_assignments_dates_check`** e
   **`project_assignments_current_consistency`** — impedem uma linha
   com `unassigned_at` anterior a `assigned_at`, ou com `is_current` e
   `unassigned_at` se contradizendo.
5. **`trg_project_assignments_append_only`** e
   **`trg_project_assignments_no_delete`** — `project_assignments` era
   descrita como "histórico apensável" na Sessão 1, mas nada no banco
   impedia `UPDATE`/`DELETE` de uma linha antiga além do fechamento
   esperado. Agora só o fechamento (`unassigned_at`/`is_current`) pode
   mudar; qualquer outra alteração ou exclusão é rejeitada — o mesmo
   padrão já aplicado a `audit_logs` desde a Sessão 1.
6. **`decision_makers_id_company_unique`** + FK composta
   **`projects_decision_maker_company_fk`** — impede que um projeto
   referencie um decisor de uma empresa diferente da sua própria
   (`projects.company_id`). Antes, nada no banco impedia essa
   inconsistência.
7. **`onboarding_records_completed_consistency`** e
   **`design_brief_versions_completed_consistency`** — impedem
   `status = 'completed'` sem `completed_at` preenchido (e vice-versa).

Cobertas por testes novos em `tests/schema.test.ts` — ver `TESTING.md`.

### Reconciliação: `stage` físico vs. estados conceituais de `docs/DOMAIN.md`

O enum físico `projects.stage` (11 valores: `draft`, `onboarding`,
`production`, `approval`, `launch_window`, `ramp_up`, `delivery`,
`scale`, `paused`, `closed`, `archived`) é **deliberadamente mais
grosso** do que a máquina de estados conceitual de
`docs/DOMAIN.md` seção 7.1 (`Criado → Pré-onboarding → Onboarding →
Aguardando formulário → Produção inicial → Aguardando aprovação →
Janela de lançamento → Campanha publicada → Rampagem → Operação
recorrente → Escala → (Em risco | Pausado) → Encerrado → Arquivado`).

Isso não é uma inconsistência a corrigir — é a lista mínima que a
própria sessão do Dia 2 pediu explicitamente, para não travar o schema
físico em uma granularidade que ainda pode mudar por módulo. A relação
entre as duas é:

- `draft` cobre `Criado`/`Pré-onboarding`.
- `onboarding` cobre `Onboarding`/`Aguardando formulário` — a
  sub-distinção (formulário pendente ou não) vive em
  `onboarding_records`/`design_brief_versions` (via `status`), não como
  um valor a mais de `stage`.
- `production` cobre `Produção inicial`.
- `approval` cobre `Aguardando aprovação`.
- `launch_window` cobre `Janela de lançamento`; `Campanha publicada` não
  vira um `stage` próprio — é registrada como evento (futura
  "declaração de lançamento", Dia 13), não como estado do projeto.
- `ramp_up` cobre `Rampagem`.
- `delivery` é o nome físico para o que `docs/DOMAIN.md` chama
  `Operação recorrente` — nomes diferentes para o mesmo conceito; **não
  renomeado nesta sessão** para evitar um diff maior do que o
  necessário, mas registrado aqui para quem comparar os dois documentos
  não achar que é um erro.
- `scale`, `paused`, `closed`, `archived` mapeiam diretamente a
  `Escala`, `Pausado`, `Encerrado`, `Arquivado`.
- `Em risco` nunca foi um valor de `stage` — é modelado por
  `projects.health` (`risk`/`critical`), coerente com `docs/DOMAIN.md`
  seção 7.1 ("`Em risco` não é necessariamente sequencial — é uma
  sobreposição sinalizada... sobre um projeto que continua em seu
  estado principal").

### Preparação para RLS (Sessão 2) — implementada na Sessão 3

> **Atualização da Sessão 3:** todo item desta lista foi implementado em
> `supabase/migrations/20260807000002_rls_isolation.sql`. A seção
> "RLS aplicada (Dia 2, Sessão 3)" logo abaixo documenta o que existe de
> fato; esta lista permanece como registro histórico do planejamento —
> nenhum item foi apagado, mas o texto original ("nenhuma política é
> criada nesta sessão") já não descreve o estado atual do banco.

**Tabelas que precisam de política de RLS (organization-scoped ou
project-scoped):**

| Tabela                  | Escopo de isolamento                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `app_users`             | `organization_id`                                                                                                                  |
| `manager_profiles`      | `organization_id`                                                                                                                  |
| `companies`             | `organization_id`                                                                                                                  |
| `decision_makers`       | via `company_id` → `companies.organization_id` (não tem coluna própria — ver `docs/THREAT_MODEL.md` T-15 sobre o risco de decisão) |
| `projects`              | `organization_id`, e adicionalmente por gestor (ver abaixo)                                                                        |
| `project_assignments`   | via `project_id` → `projects.organization_id`, e por gestor                                                                        |
| `onboarding_records`    | via `project_id`                                                                                                                   |
| `design_brief_versions` | via `project_id`                                                                                                                   |
| `audit_logs`            | `organization_id`, com regra de leitura própria (ver abaixo)                                                                       |
| `user_roles`            | via `user_id` → `app_users.organization_id`                                                                                        |

**Tabelas globais/administrativas (sem isolamento por organização):**

- `organizations` — a linha raiz; visível apenas a quem administra a
  própria organização (hoje, todos, pois só existe uma).
- `roles` — catálogo fixo do sistema, igual para qualquer organização;
  leitura ampla, escrita restrita a migração/administração, não a
  usuários finais.

**Como o Proprietário/Rosa deve enxergar tudo:**

- Não como um bypass hardcoded (`BYPASSRLS` na role de conexão, ou uma
  checagem de e-mail fixo no código) — como uma política RLS baseada no
  papel (`user_roles` com `role.code in ('owner', 'administrator')`),
  testável como qualquer outra. Isso é o que `docs/DOMAIN.md` seção
  5.12 já pede: "isso deve ser modelado como um papel explícito, não
  como exceção hardcoded."
- Toda leitura/exportação sensível feita por Rosa continua exigindo
  registro em `audit_logs` (regra de aplicação, RLS sozinha não obriga
  isso — ver `docs/THREAT_MODEL.md` T-04).

**Como um gestor deve enxergar apenas seus projetos:**

- `SELECT`/`UPDATE` em `projects` permitido quando existir uma linha em
  `project_assignments` com `manager_id` = o `manager_profiles.id` do
  usuário autenticado, `project_id` = o projeto, e `is_current = true`
  (o novo índice `idx_project_assignments_manager_current` foi
  desenhado exatamente para essa consulta).
- Acesso a `onboarding_records`/`design_brief_versions`/
  `project_assignments` (histórico) do mesmo projeto segue o mesmo
  escopo, via `project_id`.

**Como um vendedor deve criar/atualizar dados comerciais permitidos:**

- `INSERT` em `companies`, `decision_makers` e `projects` (criação
  inicial) — mas **não** `UPDATE` de `projects.stage`, `.health`,
  `.current_manager_id`, nem qualquer escrita em `project_assignments`
  ou `audit_logs`. Ver `docs/THREAT_MODEL.md` T-03.

**Como um operacional deve acessar somente tarefas/projetos
atribuídos:**

- Mesma regra de escopo do gestor (via `project_assignments`), já que
  operacional e gestor podem ser o mesmo papel acumulado por uma pessoa
  (`docs/DOMAIN.md` seção 3.1) — a política pode ser compartilhada entre
  os dois papéis, distinguindo apenas o que cada um pode **escrever**,
  não o que pode **ler**.

**Como a auditoria deve ser gravada sem permitir edição comum:**

- `INSERT` liberado para qualquer papel autenticado (é assim que o
  evento é gravado); `UPDATE`/`DELETE` já são **impossíveis para
  qualquer papel**, inclusive Rosa/Proprietário — isso é reforçado por
  trigger, não por RLS, então nem uma política RLS mal escrita
  consegue reabrir essa porta (defesa em profundidade).
- `SELECT` restrito por RLS: Proprietário/Rosa veem tudo da
  organização; um gestor comum só vê eventos relacionados aos seus
  próprios projetos (`related_project_id`) ou aos quais ele é o
  `actor_user_id`.

**Como conversas corporativas devem ser isoladas (Dia 9, quando a
tabela existir):**

- Por usuário (dono da conversa), por projeto (quando aplicável), por
  organização, com uma política adicional de leitura ampla para
  Rosa/Proprietário — o mesmo padrão de papel explícito usado nas
  demais tabelas, não uma exceção própria.

**Testes de isolamento que a Sessão 3 deve criar (contra um Postgres
real, não testes de string):**

- Gestor A não lê/altera projeto de gestor B (T-02).
- Usuário de uma organização não lê/altera dado de outra organização
  (T-01), incluindo em tabelas sem `organization_id` próprio
  (`decision_makers`, `project_assignments`) via o join correto.
- Vendedor não consegue alterar `projects.stage`/`.health`/
  `.current_manager_id` nem escrever em `project_assignments`/
  `audit_logs` (T-03).
- Ninguém — nem Proprietário/Rosa — consegue `UPDATE`/`DELETE` em
  `audit_logs` ou reescrever uma linha histórica de
  `project_assignments` além do fechamento esperado (T-05, T-06; já
  parcialmente coberto por `tests/schema.test.ts` na forma de teste
  estático, mas precisa de teste de integração real).
- Rosa/Proprietário leem qualquer projeto/gestor/conversa da própria
  organização.
- `INSERT` em `audit_logs` funciona para qualquer papel autenticado;
  `SELECT` respeita o escopo por papel descrito acima.

## RLS aplicada (Dia 2, Sessão 3)

> Detalhamento completo em [`docs/RLS.md`](./docs/RLS.md). Esta seção é
> um resumo de onde o schema físico mudou nesta sessão.

- **Coluna nova:** `app_users.auth_user_id uuid unique`, nullable, sem
  chave estrangeira para `auth.users` (preparação para o Dia 3, sem
  login real ainda — ver `docs/RLS.md` seção 7).
- **Oito funções auxiliares** (`current_app_user_id`,
  `current_organization_id`, `current_user_has_role`,
  `current_user_is_owner`, `current_user_is_admin`,
  `current_user_is_owner_or_admin`, `current_user_can_access_project`,
  `current_user_can_manage_project`), todas `security definer` com
  `search_path` vazio e nomes de tabela sempre qualificados com
  `public.` — evita tanto recursão de RLS quanto sequestro de
  `search_path`.
- **RLS habilitada** nas doze tabelas do schema físico
  (`organizations`, `app_users`, `roles`, `user_roles`,
  `manager_profiles`, `companies`, `decision_makers`, `projects`,
  `project_assignments`, `onboarding_records`, `design_brief_versions`,
  `audit_logs`), com políticas explícitas por papel — nenhuma política
  ampla `using (true)` fora de `roles` (catálogo estático, não
  sensível), nenhuma liberação para `anon`.
- **Trigger novo:** `trg_projects_restrict_salesperson_fields` — RLS
  filtra linha, não coluna; este trigger fecha a lacuna específica de
  impedir um vendedor de alterar `stage`/`health`/`current_manager_id`
  mesmo em um projeto que ele pode ver.
- **Tabelas sem coluna própria de `organization_id`**
  (`decision_makers`, `project_assignments`, `onboarding_records`,
  `design_brief_versions`) isolam via `EXISTS` contra a tabela pai —
  decisão já registrada na Sessão 2, aplicada agora nas políticas
  reais.
- **O que não muda:** os triggers de imutabilidade de código (Sessão 1)
  e de histórico append-only (`audit_logs` desde a Sessão 1,
  `project_assignments` desde a Sessão 2) continuam sendo a defesa
  primária contra reescrita/exclusão — RLS nesta sessão não cria
  política alguma de `UPDATE`/`DELETE` para essas duas tabelas,
  precisamente para não abrir uma porta que os triggers já fecham.
- **O que ainda não existe:** conexão com Supabase remoto; validação de
  que as políticas realmente barram o que deveriam (só é possível
  contra um Postgres de verdade); correção da divergência de
  `organization_id` entre um registro e a entidade pai
  (`docs/THREAT_MODEL.md` T-15, RLS não resolve isso sozinha).

## Vínculo `auth.users` ↔ `app_users` (Dia 3, Sessão 1)

> `auth.users` é a tabela interna do Supabase Auth — só existe dentro de
> um projeto Supabase real, nunca em um Postgres simples. Nenhuma
> migration deste repositório referencia `auth.users` diretamente (nem
> com chave estrangeira), para continuar rodando em qualquer Postgres
> local/de teste — mesmo princípio já aplicado desde o Dia 2, Sessão 3.

- **A cadeia de identidade:** `auth.uid()` (JWT da sessão Supabase) →
  `app_users.auth_user_id` (coluna `uuid unique`, nullable, adicionada
  no Dia 2, Sessão 3) → `app_users.id`/`app_users.organization_id` →
  `user_roles` → `roles.code`. Todas as políticas de RLS e o helper
  `src/server/auth/current-user.ts` percorrem exatamente essa cadeia —
  nunca um valor enviado pelo cliente.
- **Preenchimento:** `auth_user_id` continua `null` até alguém rodar,
  manualmente, um `UPDATE` ligando um `app_users.id` existente ao
  `auth.users.id` criado no painel do Supabase (`RUNBOOK.md`). Não há
  fluxo de auto-vínculo — a criação de conta é manual, não há cadastro
  público. **Atualizado no Dia 5, Sessão 1:** esse vínculo foi executado
  de verdade para Caio, contra o projeto Supabase real — ver
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) seção 6.
- **`app_users.assistant_name`** (nova coluna, Dia 3, Sessão 1): nome da
  assistente virtual pessoal de cada usuário (docs/DOMAIN.md glossário
  "Assistente virtual"; REQ-USR-02). Texto livre, nullable — a maioria
  dos funcionários ainda não escolheu um nome. `supabase/seed.sql` já
  define `assistant_name = 'Rosa'` para Caio. Escolhida como uma única
  coluna em `app_users` em vez de uma tabela de preferências separada:
  uma tabela para um único campo nullable seria uma abstração sem uso
  atual (AGENTS.md seção 4) — se um dia existir mais de uma preferência
  por usuário, a extração para uma tabela própria é uma migration
  aditiva simples, não uma decisão que precisa ser antecipada agora.
- **Papéis nunca vêm de `user_metadata`:** o Supabase permite anexar
  `user_metadata` livre a um usuário de Auth, editável pelo próprio
  usuário via API pública — por isso nenhuma política de RLS
  (`docs/RLS.md`) e nenhum helper de aplicação (`current-user.ts`,
  `roles.ts`) o consulta. Toda decisão de papel/permissão vem de
  `user_roles`/`roles`, tabelas internas que só Proprietário/Rosa e
  Administrador conseguem escrever.

## Matriz de permissões (Dia 3, Sessão 2) — sem mudança de schema

O Dia 3, Sessão 2 criou uma matriz de permissões (papel → permissão)
inteiramente em código (`src/lib/permissions/`), sem nenhuma tabela
nova (`permissions`/`role_permissions`) — decisão registrada em
`DECISIONS.md` e justificada em `docs/PERMISSIONS.md` seção 1. `roles`
e `user_roles` (Dia 2, Sessão 1) continuam sendo a única fonte de
verdade sobre **quais papéis** um usuário tem; a matriz em código só
traduz esse conjunto de papéis em permissões concretas de aplicação.
Se uma sessão futura precisar de permissões configuráveis em tempo de
execução (ex.: Rosa alterando a matriz por uma tela, não por deploy),
isso vira uma migration aditiva (`permissions`, `role_permissions`,
seed de permissões padrão) sem quebrar `roles`/`user_roles` existentes.

## Modelo físico — tarefas e contrato do Trello (Dia 6, Sessão 1)

Schema completo em
`supabase/migrations/20260812151301_create_tasks_schema.sql`. Resumo:

- **`tasks`** — fonte da verdade de tarefas. `organization_id` sempre
  obrigatório; `project_id` opcional (tarefa "da organização" quando
  nulo); `status` restrito a `pendente`/`em_andamento`/`concluida`/
  `cancelada` (vocabulário aprovado por Caio nesta sessão —
  `docs/DOMAIN.md` seção 7.6); `archived_at` independente do status;
  `due_date`/`due_time`/`due_timezone` (fixo em `America/Maceio`);
  `source`/`source_reference_id`/`idempotency_key` preparam a entrada de
  tarefas geradas automaticamente (recorrência hoje; transcrição de
  reunião no futuro, sem implementar nada disso agora).
- **`task_recurrence_rules`** / **`task_recurrence_occurrences`** —
  regra determinística diária/semanal/mensal e uma linha por ocorrência
  de fato gerada, com `unique(rule_id, occurrence_date)` como garantia
  real de que a mesma ocorrência nunca gera duas tarefas.
- **`trello_board_links`** / **`task_trello_links`** /
  **`task_trello_outbox`** — contrato de projeção externa (mapeamento
  projeto/tarefa ↔ quadro/card, fila durável de sincronização). Nenhuma
  coluna de credencial em nenhuma das três — identificadores e URLs
  externas são metadado, nunca autorização. Detalhe completo em
  `docs/TASKS_AND_RECURRENCES.md` e `docs/TRELLO_INTEGRATION.md`.

Nenhuma tabela de histórico nova para tarefas — `audit_logs` (Dia 2,
Sessão 1) já cobre todas as transições relevantes, mesmo padrão já usado
por projetos (Dia 5, Sessão 3).

## Extensão do estado Trello para reconciliação e retry (Dia 6, Sessão 3)

A migração
`supabase/migrations/20260812221459_add_trello_reconciliation_and_retry_state.sql`
é aditiva. Ela acrescenta metadados operacionais seguros em
`task_trello_links` e `task_trello_outbox`: última reconciliação,
resultado seguro da reconciliação, contagem de tentativas, próxima
tentativa elegível, categoria segura de erro, lease e último sucesso.
Nenhuma credencial, cabeçalho de autorização, URL com segredo, payload
bruto do Trello ou descrição privada de tarefa é persistida por essa
extensão.

O contrato de ownership de campos fica explícito: a AV controla título,
lista por estado, prazo conforme política configurada, aberto/arquivado,
marcador não secreto, metadado de projeto e descrição somente quando
`TRELLO_SYNC_TASK_DESCRIPTION=true`. Comentários, anexos, checklists,
labels, membros, votos e histórico do Trello continuam dados de
colaboração do Trello e não produzem drift nem são apagados pela
reconciliação.

## Modelo físico — conexão OAuth com o Google Workspace (Dia 7, Sessão 1)

Schema completo em
`supabase/migrations/20260817142759_add_google_workspace_connection.sql`
e `..._20260817154646_add_google_connection_credentials_public_wrapper.sql`.
Detalhe funcional completo em `docs/GOOGLE_WORKSPACE.md`; RLS em
`docs/RLS.md` seção 17. Resumo:

- **`public.google_connections`** — metadados seguros, sem nenhum
  segredo: `organization_id`, conta Google conectada (e-mail +
  identificador estável), escopos concedidos, status
  (`connected`/`needs_reauth`/`disconnected`/`error`), quem conectou/
  reautorizou/desconectou e quando, resultado/categoria de erro da
  última verificação. Índice único parcial garante uma única conexão
  ativa por organização.
- **`private.google_connection_credentials`** — a primeira tabela do
  projeto que guarda um segredo: o refresh token do Google, sempre
  cifrado (AES-256-GCM), em três colunas separadas
  (`encrypted_refresh_token`/`iv`/`auth_tag`) mais `key_version`. Vive em
  `private`, sem nenhum `GRANT` para `authenticated`/`anon` — só três
  funções `security definer` tocam esta tabela.
- Nenhuma coluna de token de acesso — o access token do Google nunca é
  persistido, só existe em memória durante uma requisição.
- Mesmo padrão já usado pelo Trello: identificadores/metadados externos
  não são autorização; a diferença aqui é que o Google exige um segredo
  real persistido (refresh token), o que o par chave+token estático do
  Trello nunca precisou.

## Modelo físico — mapeamento de pastas do Google Drive (Dia 7, Sessão 2)

Schema completo em
`supabase/migrations/20260817175843_add_google_drive_folder_mapping.sql`
(mais duas correções aditivas:
`20260817180544_fix_drive_folder_reserve_nullable_args.sql` e
`20260817182140_fix_drive_folder_reserve_connection_ownership.sql`).
Detalhe funcional completo em `docs/GOOGLE_DRIVE.md`. Resumo:

- **`public.google_drive_folders`** — uma linha lógica por vaga de pasta
  (raiz, coleção de clientes, raiz de projeto, ou uma das sete
  subpastas), reutilizada para sempre — nunca duplicada, mesmo padrão de
  `google_connections`. Colunas: `organization_id`,
  `google_connection_id`, `project_id` (opcional — nulo para raiz/
  coleção), `folder_kind`, `parent_mapping_id` (auto-referência),
  `external_folder_id` (ID do Drive), `application_marker` (opaco, não
  sensível), `expected_name`/`actual_last_known_name`,
  `provisioning_state` (`reserved`/`provisioning`/`active`/`error`/
  `ambiguous`/`missing`/`archived`), `last_verification_status`,
  timestamps externos/de verificação, `last_error_category`,
  `operation_id`/`reservation_expires_at` (lease de provisionamento,
  mesmo padrão de `task_trello_outbox.claim_expires_at`), `created_by`,
  timestamps próprios.
- **Nenhuma coluna de segredo** — token, chave, conteúdo de arquivo e
  corpo bruto de resposta do Google nunca são persistidos aqui.
- Índices únicos parciais garantem, no banco: uma única raiz por conexão;
  uma única coleção "Clientes" por raiz; uma única raiz de projeto por
  projeto; uma única subpasta de cada tipo por raiz de projeto; um único
  `external_folder_id`; um único `application_marker`.
- Três RPCs (`reserve_google_drive_folder`/
  `finalize_google_drive_folder_attempt`/
  `record_google_drive_folder_verification`) implementam o
  provisionamento idempotente em três passos — nunca fazem I/O de rede
  em si, só gravam o que o TypeScript já decidiu/observou.

## Modelo físico — mapeamento de formulários do Google Forms (Dia 7, Sessão 3)

Schema completo em
`supabase/migrations/20260818182812_add_google_forms_onboarding.sql`.
Detalhe funcional completo em `docs/GOOGLE_FORMS.md`. Resumo:

- **`public.google_forms`** — uma linha lógica por **projeto** (vaga
  única de formulário de onboarding, `unique (project_id, form_kind)`,
  índice **não parcial** — diferente de `google_connections`, não existe
  aqui um estado equivalente a "disconnected" que libere a vaga para
  reuso). Colunas: `organization_id`, `google_connection_id`,
  `project_id`, `destination_folder_mapping_id` (FK para
  `google_drive_folders`, deve ser `folder_kind='onboarding'` e
  `provisioning_state='active'`), `form_kind` (`'onboarding'` — único
  valor aceito nesta sessão), `template_key`/`template_version`/
  `template_digest`, `approved_title`, `expected_drive_file_name`/
  `actual_last_known_drive_file_name`, `external_form_id`/
  `external_drive_file_id`, `application_marker` (opaco, não sensível),
  `operation_id`/`reservation_expires_at` (lease, mesmo padrão de
  `google_drive_folders`), `temporary_document_name`,
  `provisioning_state` (`reserved`/`creating`/`created_unverified`/
  `configuring`/`moving`/`active_unpublished`/`error`/`ambiguous`/
  `drifted`/`missing`/`archived`), `publish_state` (`unpublished`/
  `published` — sempre `unpublished` nesta sessão),
  `last_known_revision_id`, `last_verification_status`,
  `last_error_category`, timestamps externos/de verificação,
  `created_by`, timestamps próprios.
- **`public.google_form_items`** — mapeamento estável entre a **chave
  interna do item do template** (`item_key`, nunca o título visível da
  pergunta) e os IDs reais devolvidos pelo Google em `forms.batchUpdate`.
  Colunas: `organization_id`, `google_form_mapping_id`, `item_key`,
  `section_key`, `external_item_id`/`external_question_id`, `item_type`
  (`short_answer`/`paragraph`/`multiple_choice`), `expected_index`,
  `required`, `template_version`, `structural_digest`, timestamps
  próprios. Único por `(google_form_mapping_id, item_key)` — repetir a
  persistência do mesmo item nunca duplica a linha (upsert real).
- **Nenhuma coluna de segredo, resposta, e-mail de respondente ou
  arquivo enviado** — igual ao princípio já seguido por
  `google_drive_folders`.
- Índices únicos garantem, no banco: um único formulário de onboarding
  ativo por projeto (não parcial); um único `external_form_id`; um único
  `external_drive_file_id`; um único `application_marker`; um único
  `operation_id`; uma única `item_key` por formulário.
- Quatro RPCs (`reserve_google_form`/`transition_google_form_state`/
  `record_google_form_verification`/`upsert_google_form_item_mapping`)
  implementam o provisionamento idempotente em passos — nunca fazem I/O
  de rede em si, só gravam o que o TypeScript já decidiu/observou.
  `reserve_google_form` valida, na mesma checagem, que a conexão, o
  projeto e a pasta de destino referenciados pertencem à organização de
  quem chama — desde a migration original desta sessão, não como
  correção posterior (diferente de `google_drive_folders`, cujo gap
  equivalente foi corrigido depois, Dia 7 Sessão 2).
