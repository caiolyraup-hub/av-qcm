# DECISIONS.md — Registro de decisões técnicas

Formato: Data · Contexto · Decisão · Consequência.

---

### Arquitetura de monólito modular

- **Data:** 2026-08-05
- **Contexto:** A AV da QCM reunirá muitos módulos (clientes, tarefas,
  aprovações, IA, integrações). Um monólito puro dificultaria manutenção;
  microsserviços seriam complexidade prematura para o estágio atual.
- **Decisão:** Adotar monólito modular, com separação clara de camadas
  dentro de um único deploy Next.js.
- **Consequência:** Simplicidade operacional agora; disciplina de módulos
  necessária para evitar acoplamento excessivo conforme o projeto cresce.

### Next.js com App Router

- **Data:** 2026-08-05
- **Contexto:** Necessidade de um framework React moderno, compatível com
  Vercel, com suporte a rotas de API e renderização híbrida.
- **Decisão:** Usar Next.js com App Router (não Pages Router).
- **Consequência:** Acesso a Server Components e convenções mais recentes;
  exige atenção porque o App Router ainda evolui entre versões maiores.

### TypeScript em modo estrito

- **Data:** 2026-08-05
- **Contexto:** Projeto de longa duração (62+ sessões previstas), múltiplos
  colaboradores/agentes.
- **Decisão:** `strict: true` no `tsconfig.json` desde o início.
- **Consequência:** Mais rigor exigido em cada mudança, mas menos bugs de
  tipo acumulados ao longo do projeto.

### `npm` como gerenciador de pacotes

- **Data:** 2026-08-05
- **Contexto:** Precisão de um único gerenciador e lockfile para evitar
  inconsistência entre ambientes (Windows local e Vercel).
- **Decisão:** Usar exclusivamente `npm` e `package-lock.json`.
- **Consequência:** Nenhum `pnpm-lock.yaml` ou `yarn.lock` deve ser criado;
  qualquer PR que adicione outro lockfile deve ser rejeitado.

### Banco central como fonte da verdade

- **Data:** 2026-08-05
- **Contexto:** Múltiplas ferramentas externas (Trello, Drive) poderiam
  virar fontes conflitantes de dados.
- **Decisão:** O banco da AV (Supabase, planejado) é a fonte principal da
  verdade; integrações externas são projeções sincronizadas.
- **Consequência:** Conflitos de sincronização futuros sempre resolvidos a
  favor do banco da AV, nunca do sistema externo.

### Clientes sem acesso

- **Data:** 2026-08-05
- **Contexto:** A AV é uma ferramenta operacional interna, não um portal de
  cliente.
- **Decisão:** Clientes da QCM nunca terão login ou acesso à aplicação.
- **Consequência:** Nenhuma funcionalidade deve ser desenhada assumindo
  usuário externo; um portal de cliente, se existir, será produto separado.

### Código de gestor com três algarismos

- **Data:** 2026-08-05
- **Contexto:** Necessidade de identificador humano, curto e estável para
  gestores da organização.
- **Decisão:** Código numérico único e imutável de 3 algarismos; Caio é
  `001`.
- **Consequência:** O gerador de códigos futuro precisa garantir unicidade e
  nunca reciclar códigos de gestores removidos.

### Código de projeto com cinco algarismos

- **Data:** 2026-08-05
- **Contexto:** Necessidade de identificador humano e estável para
  projetos, distinto do de gestores.
- **Decisão:** Código numérico único e imutável de 5 algarismos, exibido
  como `Nome da empresa — Nome do decisor — 04217`.
- **Consequência:** Interfaces futuras de projeto devem sempre exibir esse
  padrão de identificação visual.

### Interface em português

- **Data:** 2026-08-05
- **Contexto:** Todos os usuários da AV são funcionários brasileiros da QCM
  Digital.
- **Decisão:** Toda a interface (textos visíveis ao usuário) é em português
  brasileiro.
- **Consequência:** Nenhum texto de produto em inglês deve aparecer na UI,
  mesmo em mensagens de erro ou estado vazio.

### Identificadores técnicos preferencialmente em inglês

- **Data:** 2026-08-05
- **Contexto:** Consistência com convenções amplamente adotadas em
  TypeScript/JavaScript e com bibliotecas do ecossistema.
- **Decisão:** Nomes de variáveis, funções, tipos e arquivos em inglês; UI
  em português.
- **Consequência:** Separação clara entre o que é "produto" (português) e o
  que é "engenharia" (inglês), facilitando revisão de código.

### Não provisionar integrações na Sessão 1

- **Data:** 2026-08-05
- **Contexto:** O prompt desta sessão define escopo estrito de fundação
  técnica e documental, sem integrações externas.
- **Decisão:** Nenhuma biblioteca de Supabase, IA, Google, Trello ou Cremona
  foi instalada nesta sessão; apenas documentadas como planejadas.
- **Consequência:** Nenhuma dependência ociosa no `package.json`; sessões
  futuras instalam apenas o que efetivamente for implementar.

---

## Sessão 2 — Domínio, fluxos, módulos, escopo e riscos

Esta sessão é documental (não altera `src/`, `package.json` nem o
lockfile). As entradas abaixo seguem a separação exigida entre decisão
aceita, hipótese, recomendação e questão aberta — recomendações do agente
não viram decisão apenas por estarem escritas aqui.

### Decisões aceitas (escolhas de documentação/organização desta sessão)

#### Convenção de fases em vez de dias exatos no MVP

- **Data:** 2026-08-05
- **Contexto:** `docs/MODULES.md` precisa indicar quando cada módulo é
  implementado, mas não existe cronograma dia-a-dia do MVP de 21 dias
  úteis ainda.
- **Decisão:** Usar convenção de fases (Fundação, Domínio, Dia 2, Fase
  1–4, Pós-MVP) em todos os documentos desta sessão, em vez de inventar
  números de dia específicos.
- **Consequência:** Tradução de fase → dia útil fica pendente como questão
  aberta (`docs/OPEN_QUESTIONS.md` Q-SCP-01), a resolver antes da Fase 1.

#### Esquema de identificadores de rastreabilidade

- **Data:** 2026-08-05
- **Contexto:** Riscos e requisitos precisam de IDs estáveis para serem
  referenciados entre documentos sem ambiguidade.
- **Decisão:** Riscos usam `R-01`…`R-35` na ordem em que aparecem no
  domínio de negócio original; requisitos usam prefixos temáticos
  (`REQ-ADM`, `REQ-USR`, `REQ-PRJ`, `REQ-ONB`, `REQ-OPS`, `REQ-MTG`,
  `REQ-MET`, `REQ-RPT`, `REQ-AI`, `REQ-CNT`, `REQ-MEM`, `REQ-SEC`,
  `REQ-CAP`, `REQ-INT`); questões abertas usam prefixos temáticos com
  numeração própria (`Q-ID`, `Q-ORG`, `Q-ONB` etc.).
- **Consequência:** Qualquer novo risco/requisito/questão em sessões
  futuras deve seguir o mesmo esquema, para manter `docs/TRACEABILITY.md`
  consistente.

### Hipóteses assumidas nesta sessão (não são decisões, precisam de confirmação do Proprietário)

- **Gestor e Operacional são o mesmo papel no MVP** (um único usuário
  acumula as duas responsabilidades). Ver `docs/DOMAIN.md` seção 3.1 e
  `docs/OPEN_QUESTIONS.md` Q-ORG-01.
- **Fuso horário de referência `America/Sao_Paulo`** para cálculo de dias
  úteis. Ver `docs/OPEN_QUESTIONS.md` Q-OPS-02.
- **Ano civil** (não fiscal) como referência da consolidação anual. Ver
  `docs/DOMAIN.md` seção 11.
- **Entrada de leads via Cremona fica fora do MVP**, com o vendedor como
  único ponto de entrada de cliente no MVP. Ver `docs/SCOPE.md` seção 2 e
  `docs/OPEN_QUESTIONS.md` Q-INT-01.

> **Nota da Sessão 3:** as quatro hipóteses acima foram revisadas — a
> primeira e a última viraram decisão confirmada (ver seção "Sessão 3"
> abaixo); a segunda foi corrigida (fuso oficial é `America/Maceio`, não
> `America/Sao_Paulo`); a terceira (ano civil) permanece hipótese, não
> tratada nesta sessão.

### Recomendações pendentes de decisão do Proprietário

Todas as recomendações preliminares desta sessão (teto de custo de IA,
trava de 14 dias, confirmação técnica de reunião no Meet, etc.) estão
registradas com sua opção recomendada em
[`docs/OPEN_QUESTIONS.md`](./docs/OPEN_QUESTIONS.md) — não são repetidas
aqui para evitar que uma recomendação seja lida como decisão já tomada.

### Questões abertas

Ver lista completa e priorizada em
[`docs/OPEN_QUESTIONS.md`](./docs/OPEN_QUESTIONS.md). Após a Sessão 3, 13
das 24 questões originais foram resolvidas; nenhuma questão remanescente
bloqueia o Dia 2.

---

## Sessão 3 — Integração, decisões, CI e definição de pronto

Decisões confirmadas pelo Plano Mestre de Caio, consolidadas nesta
sessão. Cada uma corrige ou resolve um item da Sessão 2 (ver
`docs/OPEN_QUESTIONS.md` para o histórico completo de cada questão
resolvida).

### Fuso horário oficial: `America/Maceio`

- **Data:** 2026-08-05
- **Contexto:** a Sessão 2 havia assumido `America/Sao_Paulo` como
  hipótese para cálculo de dias úteis. O Plano Mestre define o fuso
  oficial da aplicação de forma explícita.
- **Decisão:** o fuso operacional é `America/Maceio`. Datas persistidas
  usam UTC; cálculos e exibição operacional usam `America/Maceio`.
  Nenhum cálculo de data pode depender do fuso local da máquina que
  executa o código.
- **Consequência:** toda lógica de data/hora implementada a partir do
  Dia 6 (e usada plenamente nos Dias 11, 13 e 14) deve referenciar
  `America/Maceio` explicitamente, nunca o fuso padrão do ambiente de
  execução.

### Cronograma oficial de 21 dias úteis

- **Data:** 2026-08-05
- **Contexto:** a Sessão 2 não tinha cronograma dia-a-dia e usava uma
  convenção de fases genéricas.
- **Decisão:** o MVP segue um cronograma de 21 dias úteis, 3 sessões por
  dia (63 sessões), com tema e saída principal definidos por dia (ver
  `docs/MODULES.md`).
- **Consequência:** todo módulo, risco e requisito passa a apontar dia
  principal, dependências e dia de validação final, substituindo as
  referências a "Fase X" em `docs/MODULES.md`, `docs/RISKS.md`,
  `docs/TRACEABILITY.md`, `TASKS.md` e `PRODUCT.md`.

### Códigos de gestor e projeto: automáticos, únicos, imutáveis, não reutilizáveis

- **Data:** 2026-08-05
- **Contexto:** a Sessão 2 deixou em aberto o mecanismo de geração dos
  códigos (Q-ID-01/02/03).
- **Decisão:** ambos os códigos são gerados automaticamente pelo
  sistema; código de gestor com 3 algarismos (faixa `001`–`999`, `001`
  reservado para Caio); código de projeto com 5 algarismos (faixa
  `00001`–`99999`); ambos únicos, imutáveis e nunca reutilizados, mesmo
  após desativação, transferência, pausa, encerramento ou arquivamento.
- **Consequência:** o schema físico do Dia 2 implementa geração
  protegida contra concorrência, com restrição `UNIQUE` e falha
  controlada em caso de esgotamento do espaço de códigos.

### UUID interno dos projetos

- **Data:** 2026-08-05
- **Contexto:** o código de 5 algarismos é o identificador humano, mas
  o schema físico precisa de uma chave primária estável e não
  ressequenciável.
- **Decisão:** todo projeto tem um UUID interno, não exibido ao usuário,
  como chave primária; o código de 5 algarismos é o identificador
  humano exposto na interface.
- **Consequência:** referências entre tabelas usam o UUID; o código de
  5 algarismos é apenas exibido/consultado, nunca usado como chave
  estrangeira.

### Papéis acumuláveis

- **Data:** 2026-08-05
- **Contexto:** a Sessão 2 registrou como hipótese que Gestor e
  Operacional seriam o mesmo papel no MVP (Q-ORG-01).
- **Decisão:** Proprietário, administrador, vendedor, gestor e
  operacional são papéis do sistema; um usuário pode acumular mais de
  um papel; o código de 3 algarismos identifica a pessoa, não cada
  papel individualmente.
- **Consequência:** o modelo de permissões do Dia 2/3 é desenhado como
  atribuição de papéis (N papéis por usuário), não como um campo único
  de "tipo de usuário".

### Conversas corporativas da AV acessíveis à Rosa, com auditoria obrigatória

- **Data:** 2026-08-05
- **Contexto:** a Sessão 2 deixou em aberto o escopo exato do acesso da
  Rosa a conversas internas (Q-SEC-01, risco R-03).
- **Decisão:** Rosa visualiza todas as conversas corporativas realizadas
  dentro da AV; a interface informa que essas conversas são registros
  corporativos da QCM; funcionários podem arquivar, não apagar
  definitivamente; toda ação administrativa sensível registra ator,
  assistente utilizada, data/hora, tipo, objeto afetado,
  projeto/usuário relacionado, valor anterior/novo, resultado, ID de
  correlação e justificativa quando exigir exceção; abertura/exportação
  de conversas pela Rosa é auditável; o log de auditoria não pode ser
  apagado pela interface operacional comum. Isso não autoriza acesso a
  WhatsApp pessoal, e-mail pessoal ou contas externas não conectadas e
  não autorizadas.
- **Consequência:** o modelo de auditoria do Dia 2 precisa suportar os
  onze campos de evento listados acima desde o início, não como
  evolução posterior.

### Cremona orientado a eventos, incluído no MVP

- **Data:** 2026-08-05
- **Contexto:** a Sessão 2 havia colocado toda a entrada de leads via
  Cremona fora do MVP. Isso estava incorreto.
- **Decisão:** o fluxo `Landing Page → webhook da AV → validação e
armazenamento → encaminhamento ao Cremona` está incluído no MVP, com
  registro de recebimento, validação, tentativas, repetições,
  encaminhamento, resultado, falha e correlação com projeto/origem
  quando disponível. Leitura histórica ampla, sincronização
  bidirecional completa, substituição integral do Cremona e automação
  do playbook comercial dentro do Cremona continuam fora do MVP.
- **Consequência:** `docs/SCOPE.md`, `docs/MODULES.md` (módulo 10) e
  `ARCHITECTURE.md` foram corrigidos para refletir essa direção de
  fluxo (AV → Cremona, não Cremona → AV).

### Contrato inicial de onboarding completo

- **Data:** 2026-08-05
- **Contexto:** o gatilho de produção do Dia 12 e o schema do Dia 2
  precisavam de uma definição de campo do que torna o onboarding
  "preenchido" (Q-ONB-01).
- **Decisão:** onboarding é considerado preenchido com 26 campos
  definidos (ver `DATA_MODEL.md`), usando estados explícitos (`Não
informado`, `Não se aplica`, `Aguardando cliente`, `Aguardando
validação`) para informação opcional/desconhecida. Campos essenciais
  de campanha, identificação ou responsabilidade não podem usar "não
  informado" para liberar produção.
- **Consequência:** o schema físico do Dia 2 modela esses 26 campos (ou
  sua equivalência estruturada) desde o início; o gatilho do Dia 12
  valida contra esse contrato.

### Contrato inicial de formulário de design completo

- **Data:** 2026-08-05
- **Contexto:** mesma motivação do item anterior, para a outra metade da
  condição dupla do gatilho de produção (Q-ONB-02).
- **Decisão:** o formulário de design é considerado completo com 17
  campos definidos (ver `DATA_MODEL.md`), com a mesma lógica de estados
  explícitos.
- **Consequência:** idêntica à do contrato de onboarding, aplicada ao
  formulário de design.

### Estratégia de branches e worktrees

- **Data:** 2026-08-05
- **Contexto:** o projeto passará a ter desenvolvimento paralelo (regra
  das três sessões) a partir do Dia 2, exigindo uma convenção clara de
  branch e isolamento de working tree.
- **Decisão:** branches seguem o padrão `d{dia}-s{sessão}-{descrição}`;
  sessões paralelas do mesmo dia usam worktrees separados (Sessão 1 e
  Sessão 2), integrados pela Sessão 3 no commit-base do dia seguinte.
  Documentado em `docs/DEVELOPMENT_WORKFLOW.md`.
- **Consequência:** nenhum agente deve operar no mesmo diretório de
  trabalho que outro simultaneamente; os worktrees do Dia 2 serão
  criados apenas na sessão correspondente, não nesta sessão.

### Definição de pronto formalizada

- **Data:** 2026-08-05
- **Contexto:** o projeto precisava de critérios objetivos e
  reutilizáveis para considerar uma sessão, funcionalidade, integração,
  geração de IA, entrega de banco/segurança ou release de produção como
  "pronta".
- **Decisão:** seis definições de pronto formalizadas em
  `docs/DEFINITION_OF_DONE.md` (sessão, funcionalidade, integração,
  geração de IA, banco e segurança, produção).
- **Consequência:** sessões futuras devem checar a definição de pronto
  aplicável antes de se declararem concluídas, em vez de critérios
  ad-hoc por sessão.

---

## Dia 2, Sessão 1 — Banco e isolamento (fundação)

### SQL puro em migrations versionadas para Supabase/Postgres

- **Data:** 2026-08-07.
- **Contexto:** o Dia 2, Sessão 1 precisava de uma estratégia concreta
  para o schema físico do banco, sem ainda conectar em um Supabase
  remoto nem instalar autenticação.
- **Decisão:** o schema é definido em SQL puro, versionado em
  `supabase/migrations/<timestamp>_<descrição>.sql` (convenção do
  Supabase CLI), sem ORM/query builder gerando o formato das tabelas.
  Um seed local separado (`supabase/seed.sql`) cria a organização QCM e
  Caio Lyra como gestor `001`, sem segredos.
- **Consequência:** qualquer alteração de schema futura é uma nova
  migration revisável em diff; a aplicação nunca infere o formato do
  banco a partir de um schema TypeScript — o SQL é a fonte da verdade.

### Geração de códigos via sequence do Postgres, imutabilidade via trigger

- **Data:** 2026-08-07.
- **Contexto:** `DATA_MODEL.md`/`DECISIONS.md` já exigiam que os códigos
  de gestor (3 dígitos) e projeto (5 dígitos) fossem gerados
  automaticamente, únicos, protegidos contra condição de corrida e
  imutáveis após criação; faltava o mecanismo físico exato.
- **Decisão:** `manager_code`/`project_code` são gerados por funções
  (`next_manager_code()`/`next_project_code()`) que consomem uma
  `sequence` dedicada e formatam com zero à esquerda; esgotar a faixa
  (`> 999`/`> 99999`) levanta exceção controlada em vez de dar
  wrap-around. A imutabilidade é aplicada por trigger `BEFORE UPDATE`
  que rejeita qualquer alteração do valor do código, em vez de depender
  apenas de disciplina de aplicação.
- **Consequência:** `001` fica reservado para Caio por ser o primeiro
  registro em `manager_profiles` (via `supabase/seed.sql`), não por um
  caso especial hardcoded; nenhuma camada de aplicação pode
  acidentalmente sobrescrever um código já emitido, mesmo por bug.

### Estágio operacional e saúde do projeto como colunas independentes

- **Data:** 2026-08-07.
- **Contexto:** o prompt desta sessão exigia que "estágio operacional" e
  "saúde" do projeto fossem conceitos separados, cada um com sua própria
  lista mínima de valores.
- **Decisão:** `projects.stage` (11 valores: rascunho → onboarding →
  produção → aprovação → janela de lançamento → rampagem → entrega →
  escala → pausado → encerrado → arquivado) e `projects.health` (4
  valores: saudável, atenção, risco, crítico) são colunas distintas, cada
  uma com seu próprio `CHECK`.
- **Consequência:** um projeto pode estar "em risco" sem sair do seu
  estágio operacional atual — evita modelar risco como um estágio a
  mais, o que colidiria com `docs/DOMAIN.md` seção 7.1 ("Em risco" e
  "Pausado" são sobreposições, não pontos sequenciais do fluxo).

### Histórico de atribuição/transferência como tabela única apensável

- **Data:** 2026-08-07.
- **Contexto:** o prompt pedia `project_assignments` e
  `project_transfer_events` "ou histórico equivalente"; `DATA_MODEL.md`
  já exigia que transferências nunca sobrescrevam um registro existente.
- **Decisão:** uma única tabela `project_assignments`, apensável — uma
  transferência fecha a linha atual (`unassigned_at`) e insere uma nova,
  em vez de haver uma tabela de atribuição e outra separada de eventos
  de transferência para o mesmo fato.
- **Consequência:** consultas de "quem é o gestor atual" filtram
  `is_current = true`; consultas de histórico completo não filtram nada.
  Se no futuro um evento de transferência precisar de metadados que não
  cabem em uma linha de atribuição (ex.: aprovação em duas etapas), essa
  tabela pode ser desmembrada em uma migration própria sem quebrar o que
  já existe.

### Onboarding e formulário de design como cascas versionadas nesta sessão

- **Data:** 2026-08-07.
- **Contexto:** os contratos de 26 campos (onboarding) e 17 campos
  (formulário de design) já estão definidos em `DATA_MODEL.md`, mas o
  workflow real que os preenche é do Dia 11.
- **Decisão:** `onboarding_records` e `design_brief_versions` existem
  como cascas versionadas (`version`, `status`, `data jsonb`) nesta
  sessão, sem impor os 26/17 campos como colunas individuais.
- **Consequência:** o Dia 11 decide se os campos viram colunas
  estruturadas ou permanecem em `data`, sem que o Dia 2 tenha travado
  essa escolha prematuramente; o contrato de completude em si já está
  documentado e não muda.

### Auditoria append-only por trigger, antes de existir RLS

- **Data:** 2026-08-07.
- **Contexto:** `docs/DOMAIN.md` seção 5.12 exige que o log de auditoria
  não possa ser apagado pela interface operacional comum, mas RLS (quem
  pode ler o quê) só chega na Sessão 3 do Dia 2.
- **Decisão:** `audit_logs` tem dois triggers (`BEFORE UPDATE`,
  `BEFORE DELETE`) que rejeitam incondicionalmente qualquer alteração ou
  remoção de uma linha já gravada, independente de RLS.
- **Consequência:** a imutabilidade do log não depende de nenhuma
  política de acesso ainda não implementada; falta apenas restringir
  quem pode `SELECT`/`INSERT`, o que é responsabilidade da RLS da
  Sessão 3.

---

## Dia 2, Sessão 2 — Revisão de segurança, consistência e retenção

Sessão de revisão do schema da Sessão 1, não de nova modelagem. Nenhuma
tabela foi removida ou renomeada; todas as mudanças de SQL são aditivas.

### `organization_id` só nas tabelas de entrada, não em toda tabela filha

- **Data:** 2026-08-07.
- **Contexto:** a revisão perguntou se tabelas como `decision_makers`,
  `project_assignments`, `onboarding_records` e `design_brief_versions`
  deveriam ganhar sua própria coluna `organization_id`, já que hoje só
  a alcançam via `company_id`/`project_id`.
- **Decisão:** manter `organization_id` apenas nas tabelas de entrada
  (`app_users`, `manager_profiles`, `companies`, `projects`,
  `audit_logs`); tabelas filhas ficam isoladas via `join` com a tabela
  pai nas políticas de RLS da Sessão 3, não por uma coluna redundante.
- **Consequência:** menos risco de duas fontes de verdade divergentes
  para o mesmo `organization_id` (ver `docs/THREAT_MODEL.md` T-15, que
  documenta o risco residual desse tipo de divergência mesmo nas
  tabelas de entrada); em troca, as políticas de RLS da Sessão 3
  precisam de `EXISTS`/`join` em vez de um filtro direto de coluna para
  as tabelas filhas — custo aceito conscientemente, documentado em
  `DATA_MODEL.md`, seção "Preparação para RLS".

### Reforço de invariantes por constraint/trigger, não apenas por convenção de aplicação

- **Data:** 2026-08-07.
- **Contexto:** duas invariantes já declaradas em `docs/DOMAIN.md`
  (seção 8) não tinham reforço nenhum no banco: "um projeto tem sempre
  um único gestor responsável" e "atribuição/transferência é histórico
  apensável, nunca sobrescrito".
- **Decisão:** adicionar um índice único parcial
  (`uq_project_assignments_one_current_per_project`) impedindo duas
  linhas `is_current = true` para o mesmo projeto, e dois triggers em
  `project_assignments` (`trg_project_assignments_append_only`,
  `trg_project_assignments_no_delete`) permitindo apenas o fechamento
  de uma atribuição (`unassigned_at`/`is_current`), nunca a reescrita
  de outros campos ou a exclusão da linha — o mesmo padrão já usado em
  `audit_logs` desde a Sessão 1.
- **Consequência:** as duas invariantes deixam de depender inteiramente
  da disciplina da camada de aplicação (que ainda nem existe); um bug
  futuro de aplicação não consegue violá-las silenciosamente.

### Consistência entre decisor e empresa do projeto via FK composta

- **Data:** 2026-08-07.
- **Contexto:** nada impedia que `projects.decision_maker_id`
  apontasse para um decisor de uma empresa diferente de
  `projects.company_id`.
- **Decisão:** `decision_makers` ganhou uma chave única composta
  (`id, company_id`); `projects.decision_maker_id` passou a ser parte
  de uma FK composta contra `decision_makers (id, company_id)`, exigindo
  que o decisor referenciado pertença à mesma empresa do projeto quando
  preenchido (`NULL` continua permitido).
- **Consequência:** um erro de cadastro (decisor da empresa errada
  associado a um projeto) passa a ser rejeitado pelo banco, não apenas
  detectável depois por auditoria manual.

### `current_manager_id`/`decision_maker_id` continuam opcionais — decisão adiada, não esquecida

- **Data:** 2026-08-07.
- **Contexto:** `docs/DOMAIN.md` seção 8 declara que todo projeto tem
  sempre um gestor responsável, mas `projects.current_manager_id` é
  opcional no schema físico; o mesmo vale para `decision_maker_id`.
- **Decisão:** não tornar essas colunas `NOT NULL` nesta sessão. O
  momento exato em que um projeto passa a ter gestor atribuído
  (na criação, ou em uma etapa separada do onboarding) é uma decisão do
  fluxo real de atribuição, que pertence ao módulo "Carteira, atribuição
  e transferência" (Dia 5) — travar isso agora, sem esse fluxo definido,
  arriscaria uma escolha prematura que o Dia 5 teria que desfazer.
- **Consequência:** o gap fica documentado como ameaça aberta
  (`docs/THREAT_MODEL.md` T-16), não como um problema resolvido; o Dia 5
  decide `NOT NULL` (com atribuição obrigatória na criação) ou um
  estado `stage = 'draft'` representando explicitamente "ainda sem
  gestor".

### RLS, autenticação e integrações permanecem fora de escopo

- **Data:** 2026-08-07.
- **Contexto:** o prompt desta sessão pediu explicitamente para não
  implementar RLS final, autenticação real ou qualquer integração
  externa — apenas revisar e preparar.
- **Decisão:** nenhuma política de RLS foi criada; a lista de trabalho
  completa para a Sessão 3 (tabelas, escopo por papel, testes de
  isolamento) foi documentada em `DATA_MODEL.md`, seção "Preparação
  para RLS", em vez de implementada.
- **Consequência:** a Sessão 3 do Dia 2 começa com uma lista de
  trabalho pronta, sem precisar reler o schema inteiro do zero.

### Documentação de ameaças e retenção como artefatos formais

- **Data:** 2026-08-07.
- **Contexto:** riscos de segurança específicos de banco de dados
  (isolamento, imutabilidade, retenção) não tinham um documento próprio
  — viviam espalhados ou implícitos em `docs/RISKS.md` e `DOMAIN.md`.
- **Decisão:** criar `docs/THREAT_MODEL.md` (16 ameaças, das quais 14
  pedidas explicitamente e 2 encontradas nesta revisão) e
  `docs/RETENTION.md` (política de retenção por categoria de dado,
  cobrindo o que já existe fisicamente e o que ainda é intenção
  documentada para dias futuros do MVP).
- **Consequência:** cada ameaça/categoria de retenção aponta para a
  tabela física correspondente (quando existe) ou para o dia do MVP em
  que deve ser implementada, evitando que a intenção se perca entre
  sessões.

---

## Dia 2, Sessão 3 — RLS e isolamento

### RLS do Supabase/Postgres como barreira principal de acesso

- **Data:** 2026-08-07.
- **Contexto:** o schema físico (Sessão 1) e a revisão de segurança
  (Sessão 2) prepararam `organization_id` e a estrutura de papéis, mas
  nenhuma linha do banco era de fato filtrada por quem consultava —
  qualquer conexão com privilégio de leitura via todas as
  organizações/carteiras.
- **Decisão:** Row Level Security nativa do Postgres/Supabase é a
  barreira principal de controle de acesso a dados, não uma camada de
  autorização só na aplicação. Toda tabela central tem RLS habilitada
  com políticas explícitas; nenhuma tabela sensível depende
  exclusivamente do frontend/backend para negar acesso.
- **Consequência:** mesmo um bug de aplicação que esqueça de filtrar
  uma consulta não consegue devolver ou alterar uma linha fora do
  escopo do usuário — o banco nega antes. Isso não elimina a
  necessidade de autorização também na aplicação (ex.: qual botão
  mostrar), mas garante que a pior falha possível ainda respeita o
  isolamento de dados.

### Funções auxiliares `security definer` com `search_path` vazio

- **Data:** 2026-08-07.
- **Contexto:** políticas de RLS que precisam descobrir "quem é o
  usuário" e "quais projetos ele pode ver" esbarrariam em recursão se
  consultassem diretamente tabelas que elas mesmas protegem (para ler
  `app_users` e descobrir a organização, seria preciso já ter passado
  por uma política de `app_users` que depende de saber a organização).
- **Decisão:** oito funções auxiliares (`current_app_user_id`,
  `current_organization_id`, `current_user_has_role`,
  `current_user_is_owner`, `current_user_is_admin`,
  `current_user_is_owner_or_admin`, `current_user_can_access_project`,
  `current_user_can_manage_project`) são `security definer`, com
  `search_path` fixado em vazio e toda referência de tabela qualificada
  com `public.` — nunca dependem do `search_path` de quem chama. Cada
  uma devolve um único escalar (id/boolean), nunca uma linha inteira.
- **Consequência:** as políticas conseguem resolver identidade/papel
  sem recursão e sem ficar vulneráveis a um esquema/tabela homônima
  criada em outro schema para enganar a função — mas exige disciplina:
  qualquer função auxiliar nova precisa seguir o mesmo padrão, ou vira
  o "atalho inseguro" que a sessão foi explicitamente instruída a
  evitar.

### Diferença entre "autenticado" e "autorizado" mantida em toda política

- **Data:** 2026-08-07.
- **Contexto:** seria mais simples liberar qualquer linha para
  `to authenticated` e deixar a aplicação decidir o resto — mas isso
  reproduziria exatamente o problema que RLS deveria resolver.
- **Decisão:** nenhuma política usa `to authenticated` como critério
  suficiente sozinho; toda política soma isso a uma condição derivada
  do banco (organização, papel, atribuição). A única exceção
  documentada é `roles` (catálogo estático, não sensível, sem escopo de
  organização).
- **Consequência:** um usuário autenticado de uma organização nunca
  enxerga dado de outra só por estar logado; e um usuário autenticado
  sem papel nenhum atribuído não enxerga nada além do próprio registro
  em `app_users`/`organizations`.

### Restrição de coluna via trigger onde RLS (por linha) não alcança

- **Data:** 2026-08-07.
- **Contexto:** a regra "vendedor não pode alterar `stage`, `health` ou
  `current_manager_id` de um projeto" é uma restrição de **coluna**
  dentro de uma linha que o vendedor tem permissão de **ver e atualizar
  parcialmente** (dados comerciais). RLS do Postgres decide por linha,
  não por coluna.
- **Decisão:** a política de `UPDATE` de `projects` permite que um
  vendedor alcance um projeto em `draft`; um trigger dedicado
  (`trg_projects_restrict_salesperson_fields`) rejeita a alteração
  quando `stage`/`health`/`current_manager_id` mudam e quem está
  fazendo a alteração não é o gestor atribuído nem um administrador.
- **Consequência:** a combinação política + trigger cobre exatamente o
  caso pedido sem reescrever o modelo de permissões em algo mais
  amplo (ex.: dividir `projects` em duas tabelas por coluna sensível,
  que seria uma refatoração maior do que o escopo desta sessão).

### `app_users.auth_user_id` sem chave estrangeira para `auth.users`

- **Data:** 2026-08-07.
- **Contexto:** o vínculo real entre usuário autenticado do Supabase e
  usuário interno da AV é trabalho do Dia 3; esta sessão só prepara a
  coluna.
- **Decisão:** `auth_user_id uuid unique`, nullable, sem
  `references auth.users(id)` — o schema `auth` só existe dentro de um
  projeto Supabase de verdade, e as migrations deste repositório
  precisam continuar rodando contra qualquer Postgres simples (mesmo
  princípio já aplicado em todas as migrations anteriores).
- **Consequência:** nenhuma dependência de infraestrutura externa é
  introduzida nesta sessão; o Dia 3 pode popular a coluna e, se quiser,
  adicionar a chave estrangeira separadamente quando o projeto Supabase
  já existir.

### RLS nesta sessão não resolve a divergência de `organization_id` entre entidades relacionadas (T-15)

- **Data:** 2026-08-07.
- **Contexto:** `docs/THREAT_MODEL.md` T-15 (identificado na Sessão 2)
  descreve que nada impede um registro de ter um `organization_id`
  diferente do `organization_id` da entidade que ele referencia.
- **Decisão:** RLS filtra pelo `organization_id` gravado na própria
  linha — não valida se esse valor é consistente com o da entidade pai.
  Corrigir isso exigiria uma trigger de consistência cross-tabela, que
  esta sessão decidiu não implementar (mudança maior do que "primeira
  versão funcional de RLS").
- **Consequência:** T-15 permanece uma ameaça aberta, agora
  explicitamente com a ressalva de que RLS por si só não a resolve;
  fica como requisito para a camada de aplicação validar antes de
  aceitar uma escrita, ou para uma sessão futura dedicada a essa
  trigger.

---

## Dia 3, Sessão 1 — Fundação de autenticação, organização e Rosa

### Login interno por e-mail e senha, sem cadastro público

- **Data:** 2026-08-08.
- **Contexto:** a AV da QCM é uma ferramenta de uso exclusivamente
  interno (`PRODUCT.md`); contas são de funcionários da QCM Digital, não
  de público geral.
- **Decisão:** `/login` implementa apenas e-mail e senha via Supabase
  Auth. Não existe rota de cadastro público em nenhum lugar do código.
  Contas são criadas manualmente no Supabase Auth (ou por uma ferramenta
  administrativa futura) e vinculadas a `app_users.auth_user_id` por um
  passo manual documentado em `RUNBOOK.md`.
- **Consequência:** nenhuma sessão futura deve adicionar um formulário
  de "criar conta" acessível sem autenticação prévia; qualquer
  provisionamento de usuário passa por quem já tem acesso administrativo
  (Proprietário/Rosa/Administrador), nunca por auto-cadastro.

### `@supabase/ssr` com padrão `getAll`/`setAll`, nunca `auth-helpers`

- **Data:** 2026-08-08.
- **Contexto:** o Supabase descontinuou os pacotes `@supabase/auth-helpers-*`
  em favor de `@supabase/ssr`; a documentação atual usa `getAll`/`setAll`
  para cookies, não o padrão antigo `get`/`set`/`remove` individual.
- **Decisão:** `src/lib/supabase/browser.ts`, `server.ts` e `proxy.ts`
  usam exclusivamente `@supabase/ssr` (`createBrowserClient`,
  `createServerClient`) e `@supabase/supabase-js`, com cookies via
  `getAll`/`setAll`.
- **Consequência:** nenhuma sessão futura deve instalar ou usar
  `@supabase/auth-helpers-nextjs` ou qualquer variante equivalente —
  `tests/auth.test.ts` verifica a ausência dessa dependência no código.

### `src/proxy.ts`, não `middleware.ts` (Next.js 16)

- **Data:** 2026-08-08.
- **Contexto:** o Next.js 16 renomeou Middleware para Proxy (mesmo
  mecanismo, novo nome de arquivo/export) — um `middleware.ts` deixado
  para trás é silenciosamente ignorado no build, sem erro, o que
  tornaria rotas protegidas publicamente acessíveis sem nenhum aviso.
- **Decisão:** a atualização de sessão e a proteção de rotas internas
  vivem em `src/proxy.ts` (`export function proxy()` +
  `export const config = { matcher }`), delegando a lógica para
  `src/lib/supabase/proxy.ts` para ficar testável como função pura.
  Nenhum `middleware.ts` existe no repositório.
- **Consequência:** `tests/auth.test.ts` falha se um `middleware.ts`
  voltar a existir sem justificativa — qualquer futura migração de
  versão do Next.js deve revisar essa checagem antes de remover.

### `supabase.auth.getClaims()` para decidir acesso, nunca `getSession()` no servidor

- **Data:** 2026-08-08.
- **Contexto:** a documentação atual do Supabase recomenda `getClaims()`
  (valida o JWT/assinatura) em vez de confiar em `getSession()` dentro de
  código de servidor, que pode devolver dados de um cookie sem
  revalidação.
- **Decisão:** `src/proxy.ts`/`src/lib/supabase/proxy.ts` e
  `src/server/auth/current-user.ts` usam `getClaims()` para resolver
  `auth.uid()`. Nenhum código do servidor chama `getSession()` para
  decidir autorização.
- **Consequência:** qualquer código futuro que precise saber "quem está
  logado" no servidor deve seguir o mesmo padrão, não reintroduzir
  `getSession()` como atalho.

### Papéis e dados de perfil nunca vêm de `user_metadata`

- **Data:** 2026-08-08.
- **Contexto:** o Supabase permite anexar `user_metadata` a um usuário
  de Auth, mas esse campo é editável pelo próprio usuário via API
  pública — usá-lo para autorização permitiria que um funcionário se
  auto-promovesse a proprietário.
- **Decisão:** `src/server/auth/current-user.ts` e
  `src/server/auth/roles.ts` resolvem papéis, código de gestor e nome da
  assistente virtual exclusivamente a partir de `app_users`/
  `user_roles`/`roles`/`manager_profiles` — as mesmas tabelas que a RLS
  já usa (`docs/RLS.md`). `user_metadata` nunca é lido para essa decisão.
- **Consequência:** `tests/auth.test.ts` verifica a ausência de acesso a
  `.user_metadata` nesses dois arquivos; qualquer PR futuro que
  introduza essa leitura para fins de autorização deve ser rejeitado.

### `assistant_name` como coluna em `app_users`, não uma tabela de preferências

- **Data:** 2026-08-08.
- **Contexto:** o schema físico ainda não tinha onde guardar o nome da
  assistente virtual de cada usuário (Rosa, para Caio).
- **Decisão:** adicionar `app_users.assistant_name text`, nullable, em
  vez de criar uma tabela de preferências de usuário — um único campo
  opcional não justifica uma tabela nova ainda (AGENTS.md seção 4: nenhuma
  abstração antes do uso real).
- **Consequência:** se uma sessão futura precisar de mais de uma
  preferência por usuário, extrair para uma tabela própria é uma
  migration aditiva simples; nada nesta decisão bloqueia essa evolução.

### Caio, Rosa e gestor `001` previstos no seed, sem conta real criada

- **Data:** 2026-08-08.
- **Contexto:** o prompt desta sessão exige que Caio esteja representado
  como proprietário/gestor `001`/AV Rosa, mas proíbe criar uma conta
  real no Supabase ou usar qualquer segredo real.
- **Decisão:** `supabase/seed.sql` já cria a linha de Caio em
  `app_users` com `assistant_name = 'Rosa'` (Dia 2, Sessão 1) e os
  papéis `owner`/`administrator`/`manager` (idem); esta sessão só
  adiciona a coluna `assistant_name` e o valor `'Rosa'` — `auth_user_id`
  permanece `null` até o passo manual documentado em `RUNBOOK.md` ligar
  esse registro a um usuário real do Supabase Auth.
- **Consequência:** entrar como Caio pela tela `/login` só funciona
  depois que alguém, fora deste repositório, criar o usuário real e
  rodar o `UPDATE` de vínculo — isso é esperado e documentado, não um
  bug desta sessão.

---

## Dia 3, Sessão 2 — Matriz de permissões e experiência administrativa

### Matriz de permissões em código, não em tabelas novas do banco

- **Data:** 2026-08-08.
- **Contexto:** o schema físico já tem `roles`/`user_roles` (Dia 2,
  Sessão 1) e RLS por papel (Dia 2, Sessão 3). Esta sessão precisava de
  uma matriz mais fina — permissão por ação, não só por papel — sem
  saber ainda se essa granularidade vai precisar ser configurável em
  tempo de execução (ex.: Rosa editando permissões por uma tela) ou se
  o catálogo fixo do MVP basta.
- **Decisão:** manter a matriz (catálogo de permissões, ações
  sensíveis, papel → permissão) inteiramente em código TypeScript
  (`src/lib/permissions/`), não criar `permissions`/`role_permissions`
  no banco. `roles`/`user_roles` continuam sendo a única fonte de
  verdade sobre quais papéis um usuário tem — a matriz só traduz esse
  conjunto de papéis em permissões de aplicação.
- **Por que não a opção de tabelas novas:** o prompt desta sessão
  autorizava criar `permissions`/`role_permissions` "se for coerente
  com o schema atual e não exigir refatoração grande". Duas tabelas
  novas exigiriam decidir, nesta mesma sessão, como elas se relacionam
  com a RLS já existente (a RLS filtra por **papel**, não por
  permissão-linha) sem duplicar ou contradizer as políticas do Dia 2,
  Sessão 3 — um trabalho de modelagem maior do que "adicionar uma
  matriz", e prematuro sem uma tela real que precise ler essas tabelas
  em vez de uma constante de código.
- **Consequência:** adicionar/remover uma permissão nesta fase é uma
  mudança de código revisável em diff (`src/lib/permissions/catalog.ts`),
  não uma migration. Se uma sessão futura precisar de permissões
  configuráveis em tempo de execução, a migração para tabelas é aditiva
  e não quebra `roles`/`user_roles` — documentado em `DATA_MODEL.md`,
  seção "Matriz de permissões (Dia 3, Sessão 2)".

### Administrador com o mesmo conjunto de permissões que Proprietário/Rosa, protegido por regra dedicada

- **Data:** 2026-08-08.
- **Contexto:** o prompt exige que um administrador tenha "administração
  delegada", mas nunca possa remover ou alterar o proprietário — sem
  especificar se isso deveria ser uma segunda lista de "permissões
  exclusivas do dono" separada da matriz principal.
- **Decisão:** Administrador recebe exatamente o mesmo conjunto de
  permissões que Proprietário/Rosa (mesmo padrão já usado pela RLS,
  `current_user_is_owner_or_admin()`); a única proteção real —
  ninguém pode remover o papel `owner` de quem o tem — é uma regra
  dedicada (`isProtectedOwnerRoleRemoval`/`canChangeUserRoles` em
  `src/server/auth/authorize.ts`), avaliada antes de qualquer alteração
  de papel, não uma permissão a menos na matriz do administrador.
- **Consequência:** a matriz de permissões (`docs/PERMISSIONS.md`)
  fica mais simples de auditar (só duas colunas idênticas para owner/
  administrator), e a proteção do proprietário fica em um único lugar
  testável, em vez de espalhada implicitamente pela ausência de
  permissões específicas em várias linhas da matriz.

### Escopo de conversa da AV (`ai.*`) como parte formal da matriz de permissões

- **Data:** 2026-08-08.
- **Contexto:** o prompt desta sessão introduziu a regra de produto de
  que a AV é uma interface conversacional central (ChatGPT interno),
  não um CRM — e pediu que o escopo do que cada papel pode pedir à IA
  fosse parte da matriz de permissões, não uma nota solta de produto.
- **Decisão:** o domínio de permissões `ai.*`
  (`ai.chat.own_scope`/`.assigned_projects`/`.sales_support`/
  `.operational_tasks`/`.global_scope`) entra no mesmo catálogo e na
  mesma matriz das demais permissões — a lógica é a mesma: a IA só
  pode responder dentro do escopo que a permissão do papel já cobre,
  nunca um escopo maior "porque é só uma conversa". Nenhuma ação da
  lista de ações sensíveis é executável de forma autônoma pela AV.
- **Consequência:** quando o chat com IA for implementado (Dia 8+),
  ele consome `ai.chat.*` da mesma forma que qualquer outra tela
  consome `hasPermission` — não precisa reinventar um sistema de escopo
  próprio para conversa.

### Rotas `/app/admin` e `/app/rosa` mínimas, sem funcionalidade real

- **Data:** 2026-08-08.
- **Contexto:** o prompt permitia criar rotas mínimas "se fizer sentido
  e for simples", mostrando usuário atual, papéis, permissões
  principais e aviso de acesso negado — mas proibia um painel completo
  (Dia 4 é interface).
- **Decisão:** `/app/admin` e `/app/rosa` foram criadas exatamente
  nesse escopo mínimo: usuário, papéis, lista de permissões concedidas
  (`/app/admin`) ou lista textual do que Rosa fará quando implementada
  (`/app/rosa`), e mensagem de acesso negado via `canAccessAdminArea`/
  `canUseRosa` quando a permissão falta. Nenhuma consulta a projeto,
  cliente, transferência ou conversa real acontece nessas rotas.
- **Consequência:** o Dia 4 (interface) e as sessões de Rosa completa
  substituem o conteúdo dessas páginas, mas não precisam recriar a
  checagem de autorização — `canAccessAdminArea`/`canUseRosa` já
  existem e são testados.

---

## Dia 3, Sessão 3 — Testes integrados de papéis e negações

### Testes de acesso permanecem unitários/estáticos, sem Supabase real

- **Data:** 2026-08-08.
- **Contexto:** o prompt desta sessão pede "cenários integrados de
  teste" para todos os papéis, mas proíbe criar Supabase remoto e
  instalar Playwright/biblioteca pesada.
- **Decisão:** os "cenários integrados" são testes Vitest que compõem
  os helpers já existentes (`hasPermission`, `canAccessAdminArea`,
  `canReadConversation`, `resolveAccessState`, etc.) usando personas
  fictícias (`tests/fixtures/personas.ts`), não uma execução real
  contra um navegador ou banco. "Integrado" aqui significa "vários
  helpers compostos na perspectiva de uma persona completa", não
  "ponta a ponta contra infraestrutura real".
- **Consequência:** `docs/ACCESS_TEST_PLAN.md` seção 5 documenta
  explicitamente os quatro comportamentos que só um Supabase real vai
  provar (RLS negando de fato, `auth.uid()` resolvendo, login
  funcionando ponta a ponta, erro de escrita negada sendo tratável) —
  para que ninguém leia os testes desta sessão como prova de que o
  sistema já funciona em produção.

### Função pura de estado de acesso (`resolveAccessState`)

- **Data:** 2026-08-08.
- **Contexto:** o prompt sugere um componente/função para os estados
  `allowed`/`denied`/`requires-login`/`requires-confirmation`, "se for
  simples", para facilitar testar sem navegador.
- **Decisão:** criada `resolveAccessState` em `src/server/auth/access.ts`,
  com precedência fixa: falta de sessão sempre vence falta de permissão
  (`requires-login` antes de `denied`, para nunca revelar que um
  recurso existe a quem nem está logado); permissão concedida mas
  sensível sempre pede confirmação antes de "allowed".
- **Consequência:** o Dia 4 (interface) pode usar essa função para
  decidir o que renderizar em vez de reimplementar a mesma cadeia de
  `if`s em cada página nova.

### Dois bugs de robustez corrigidos: papel desconhecido não deve derrubar a aplicação

- **Data:** 2026-08-08.
- **Contexto:** ao escrever um teste para "permissão inexistente é
  negada por padrão" usando um papel fora dos cinco conhecidos (dado
  corrompido hipotético), `permissionsForRoles` (Dia 3, Sessão 2)
  lançava `TypeError` (`for...of` sobre `undefined`) em vez de negar —
  e `getCurrentUser()` (Dia 3, Sessão 1) só verificava se `roles.code`
  era truthy, não se pertencia à lista real de papéis, então um valor
  corrompido vindo do banco seria tratado como `RoleCode` válido.
- **Decisão:** `permissionsForRoles` agora usa `ROLE_PERMISSIONS[role] ?? []`
  em vez de indexar direto; `getCurrentUser()` agora filtra
  `roles.code` contra `ROLE_CODES` explicitamente, não apenas
  `Boolean(code)`. Ambas as correções são aditivas, pequenas, e não
  mudam nenhum comportamento para os cinco papéis válidos — só fecham o
  caminho de um valor inesperado.
- **Consequência:** um papel desconhecido agora é silenciosamente
  ignorado (nega por padrão) em vez de derrubar a página inteira com uma
  exceção não tratada. Testado em `tests/access-scenarios.test.ts`
  ("Papel desconhecido/corrompido é ignorado").

### `TASKS.md`: bullet duplicado removido

- **Data:** 2026-08-08.
- **Contexto:** a seção "Dívidas técnicas" de `TASKS.md` tinha o mesmo
  parágrafo sobre `projects.current_manager_id`/`.decision_maker_id`
  repetido duas vezes seguidas (erro de edição de uma sessão anterior).
- **Decisão:** removida a repetição; o conteúdo (já correto) permanece
  uma única vez.
- **Consequência:** nenhuma — correção puramente editorial, sem efeito
  em código ou schema.

---

## Dia 4, Sessão 1 — Shell funcional da aplicação

### Shell comum em `/app`, com AV como comando central

- **Data:** 2026-08-08.
- **Contexto:** a primeira interface interna precisava organizar Hoje, AV,
  Clientes, Produção, Aprovações, Relatórios, Reuniões, Carteira,
  Configurações e Rosa sem virar um CRM tradicional.
- **Decisão:** criar um shell comum em `src/app/app/layout.tsx`, com
  navegação em `src/config/navigation.ts` e componentes reutilizáveis em
  `src/components/app/`. A área `/app` e a rota `/app/av` colocam
  `AssistantPanel` como centro da experiência, com campo de mensagem
  desabilitado e dados de demonstração explícitos até a camada real de IA.
- **Consequência:** todas as rotas internas compartilham estrutura visual e
  proteção server-side; Rosa continua condicionada a `canUseRosa()`. Nenhuma
  integração externa, IA real, Supabase remoto, segredo ou portal de cliente foi
  introduzido nesta sessão.

## Dia 4, Sessão 2 — Arquitetura da informação da área interna

### Metadados centralizados de navegação e áreas operacionais

- **Data:** 2026-08-08.
- **Contexto:** o shell da Sessão 1 criou rotas e placeholders, mas a navegação
  ainda era uma lista simples e parte do texto operacional ficava espalhada por
  componentes e dados de demonstração.
- **Decisão:** centralizar grupos, rótulos, descrições, permissões e estado das
  rotas em `src/config/navigation.ts`, e centralizar hierarquias, ações futuras,
  indisponibilidades e conexões em `src/config/information-architecture.ts`.
- **Consequência:** as páginas internas explicam o propósito de cada área sem
  simular dados reais. Rosa/Administração ficam permission-aware na navegação e
  continuam protegidas server-side pelas rotas.

### Dados fictícios removidos da interface operacional

- **Data:** 2026-08-08.
- **Contexto:** a Sessão 1 usava dados de demonstração com nomes fictícios para
  mostrar o shell. A Sessão 2 exige arquitetura honesta, sem clientes, métricas,
  custos ou prazos inventados.
- **Decisão:** remover os dados de demonstração da interface interna e trocar por
  estados explícitos de “nenhum dado real disponível”, “integração ainda não
  configurada” e “IA real indisponível”.
- **Consequência:** a interface fica mais fiel ao estágio atual do produto, sem
  parecer conectada a uma operação que ainda não existe no sistema.

## Dia 4, Sessão 3 — Acessibilidade, responsividade e consistência visual

### Nenhuma dependência de teste de navegador instalada; Chrome local via CDP

- **Data:** 2026-08-09.
- **Contexto:** a sessão pede a verificação mais forte possível em navegador
  real. Não havia Playwright, Cypress nem `agent-browser` disponíveis; instalar
  Playwright exigiria baixar binários de navegador (~300MB) e uma dependência
  nova sem uso comprovado além desta sessão.
- **Decisão:** usar o Google Chrome já instalado localmente no ambiente,
  controlado via Chrome DevTools Protocol (CDP) por um script Node temporário
  fora do repositório (pasta de scratchpad, nunca commitado), em vez de
  instalar uma biblioteca de automação de navegador.
- **Consequência:** a verificação em navegador desta sessão é real (motor
  Chrome de verdade, não apenas leitura de HTML estático), mas não deixa
  nenhuma infraestrutura de teste de navegador reutilizável no repositório —
  uma sessão futura que precise de testes de navegador recorrentes deve avaliar
  Playwright como dependência de desenvolvimento formal, não este script
  avulso.

### `--screenshot` da CLI do Chrome headless não é confiável para viewports estreitos

- **Data:** 2026-08-09.
- **Contexto:** a primeira tentativa de captura
  (`chrome --headless=new --window-size=390,844 --screenshot=...`) produziu
  imagens com texto cortado horizontalmente em `/` e `/login` no viewport
  mobile, sugerindo overflow horizontal real.
- **Decisão:** antes de tratar isso como defeito de código, o overflow foi
  investigado via CDP (`Emulation.setDeviceMetricsOverride` explícito +
  `document.body.scrollWidth`/`clientWidth`) — o resultado provou que não há
  elemento mais largo que o viewport, e uma captura via
  `Page.captureScreenshot` no mesmo viewport (mesmo processo Chrome) renderiza
  o texto corretamente quebrado. A flag `--screenshot` isolada foi descartada
  como método de captura; todas as capturas usadas nesta sessão vieram do
  fluxo CDP com `Emulation.setDeviceMetricsOverride`.
- **Consequência:** nenhuma alteração de CSS/layout foi feita para "corrigir"
  esse item, porque não era um defeito real — registrar isso evita que uma
  sessão futura reintroduza uma correção desnecessária ao repetir a mesma
  observação com a mesma flag isolada. Ver
  [`docs/VISUAL_VERIFICATION.md`](./docs/VISUAL_VERIFICATION.md) seção 1.

### Navegação mobile como drawer real, não lista sempre expandida

- **Data:** 2026-08-09.
- **Contexto:** o shell da Sessão 1/2 renderizava a navegação completa (onze
  itens em quatro grupos) sempre visível acima do conteúdo em telas estreitas,
  sem forma de recolher — o usuário precisava rolar por toda a navegação antes
  de alcançar o conteúdo da página em todo carregamento no celular.
- **Decisão:** criar `src/components/app/MobileNav.tsx`, um Client Component
  dedicado com botão real (`aria-expanded`, `aria-controls`), painel modal
  (`role="dialog"`, `aria-modal`), fechamento por `Escape`, retorno de foco ao
  botão de origem e travamento de foco dentro do painel — sem biblioteca
  externa. `Sidebar` continua sendo a única fonte de verdade da navegação
  filtrada por permissão; o drawer só recebe os grupos já calculados como
  prop.
- **Consequência:** o padrão App Router de "Server Component por padrão,
  Client Component só onde há interação real" ganhou dois componentes
  novos e pequenos (`NavLink`, `MobileNav`) em vez de converter todo o shell
  em Client Component — o restante (`AppShell`, `Sidebar`, `Topbar`,
  `OperationalRoutePage`) permanece Server Component sem alteração de
  responsabilidade.

### Contraste de bordas herdado registrado como limitação, não corrigido nesta sessão

- **Data:** 2026-08-09.
- **Contexto:** a revisão manual de cor/contraste (seção 7 do prompt desta
  sessão) encontrou que bordas de botões/cards (`border-zinc-300`/
  `border-zinc-700`) têm contraste não-textual relativamente baixo contra o
  fundo em alguns pares — um padrão herdado do sistema visual criado na Sessão
  1/2, presente em praticamente todo componente do shell.
- **Decisão:** não alterar os tokens de cor nesta sessão — corrigir exigiria
  revisar bordas em todos os componentes existentes, uma mudança de escopo
  maior do que "endurecer acessibilidade do shell atual" e mais próxima de uma
  redesenho de sistema visual, fora do escopo autorizado desta sessão
  (`AGENTS.md` seção 6: não implementar além do escopo da sessão).
- **Consequência:** registrado como limitação conhecida em
  [`docs/ACCESSIBILITY.md`](./docs/ACCESSIBILITY.md) seção 10, para uma sessão
  futura dedicada a tokens de design revisar.

---

## Dia 5, Sessão 1 — Conexão com Supabase remoto real

### Reaproveitar o projeto Supabase já vinculado, em vez de criar um novo

- **Data:** 2026-08-09/2026-08-10.
- **Contexto:** ao iniciar esta sessão, o repositório já tinha uma branch
  `d05-s01-supabase-remote` com três migrations de correção de grants não
  commitadas, e o Supabase CLI já estava autenticado e vinculado a um
  projeto real (`qcm-creative-factory`, ref `khtulmecbcjtrawntaqg`) — sinal
  de uma tentativa anterior desta mesma sessão que não chegou a ser
  commitada. Esse projeto foi reaproveitado de um produto antigo e
  desativado (não criado do zero para a AV). Havia também um segundo
  projeto Supabase na mesma conta, vazio e não vinculado.
- **Decisão:** antes de prosseguir, o schema `public` remoto foi
  inspecionado (12 tabelas da AV, nenhuma sobra do produto antigo,
  `auth.users` vazio) e a escolha do projeto foi confirmada explicitamente
  por Caio, não assumida. Optou-se por continuar com o projeto já
  vinculado (`qcm-creative-factory`) em vez de criar um projeto novo ou
  trocar para o outro projeto existente.
- **Consequência:** nenhum projeto Supabase novo foi criado nesta sessão;
  o histórico de migrations local já batia com o remoto
  (`npx supabase migration list`), então nenhum `db push` de migration foi
  necessário — apenas revisão e confirmação do estado já aplicado. Ver
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) seção 1.

### `supabase config push` corrigido para não sobrescrever configuração de Auth pré-existente

- **Data:** 2026-08-10.
- **Contexto:** para desabilitar cadastro público (`enable_signup`) e
  corrigir as URLs de redirecionamento, `npx supabase config push` foi
  executado — mas esse comando sincroniza o `config.toml` inteiro, não só
  as linhas alteradas. A primeira execução alterou, sem intenção, três
  configurações de Auth que já existiam de propósito neste projeto antes
  desta sessão (`auth.mfa.totp.enroll_enabled`/`.verify_enabled`, que eram
  `true`; `auth.email.enable_confirmations`/`.max_frequency`/`.otp_length`)
  e tentou habilitar Storage Vector Buckets, recurso pago indisponível no
  plano atual (a chamada falhou com HTTP 402, o que interrompeu o push
  antes de causar mais dano, mas depois que o serviço de Auth já havia
  sido atualizado incorretamente).
- **Decisão:** antes de qualquer novo `config push`, o `config.toml` foi
  corrigido para restaurar exatamente os três valores de Auth ao estado
  anterior (lidos do próprio diff impresso pelo comando) e o Storage
  Vector foi desabilitado localmente para bater com o plano real do
  projeto. Um segundo `config push` confirmou todos os serviços
  (`api`/`db`/`auth`/`storage`) como `up_to_date`, ou seja, sem nenhuma
  diferença restante — nem a intencional (`enable_signup`/redirect URLs,
  já aplicada) nem a acidental (já revertida).
- **Consequência:** lição registrada para qualquer sessão futura que use
  `supabase config push` contra este projeto: sempre revisar o diff que o
  próprio comando imprime antes de assumir que só a mudança pretendida foi
  aplicada — o comando não aceita um escopo parcial. Detalhe completo em
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) seção 7.

### Achado do advisor sobre funções `security definer` chamáveis por `authenticated`: aceito, não corrigido

- **Data:** 2026-08-10.
- **Contexto:** `npx supabase db advisors --linked` sinalizou (nível
  `WARN`) que as funções auxiliares de RLS
  (`current_app_user_id`/`current_organization_id`/etc.,
  `prevent_salesperson_project_field_changes`) continuam executáveis
  diretamente via RPC (`/rest/v1/rpc/...`) pelo papel `authenticated`.
- **Decisão:** não revogar `EXECUTE` de `authenticated` nessas funções —
  isso quebraria as próprias políticas de RLS, que dependem de chamá-las
  com o privilégio de quem faz a consulta. A correção "completa" (mover as
  funções para um schema não exposto ao Data API) é uma mudança maior,
  fora do escopo desta sessão (`AGENTS.md` seção 6). Cada função só
  devolve um booleano/id derivado da identidade de quem chama — nunca dado
  de outra pessoa — o que limita o impacto real do achado.
- **Consequência:** achado registrado como aceito, não silenciado, em
  [`docs/SUPABASE_REMOTE.md`](./docs/SUPABASE_REMOTE.md) seção 5, para uma
  sessão futura dedicada a esse endurecimento avaliar o custo/benefício de
  mover as funções de schema.

### Provedor de e-mail do Auth estava desligado no nível do projeto (herança do produto antigo)

- **Data:** 2026-08-10.
- **Contexto:** o primeiro login real de Caio falhou com "E-mail ou senha
  inválidos" mesmo com credenciais corretas; a tentativa de recuperação de
  senha revelou o erro real: "Email logins are disabled". Esse toggle
  (provedor "Email" em Authentication → Sign In / Providers) não é
  gerenciado por `supabase/config.toml` nem apareceu no diff de nenhum
  `config push` desta sessão — é herança de configuração do produto antigo
  que usava este projeto Supabase antes de ser reaproveitado para a AV.
- **Decisão:** Caio ativou o provedor "Email" manualmente no Dashboard
  (única forma disponível — não há alavanca de `config.toml`/CLI para essa
  configuração específica confirmada nesta sessão).
- **Consequência:** login por e-mail/senha passou a funcionar. Registrado
  aqui para que uma sessão futura que precise reconfigurar Auth do zero
  (ex.: em outro projeto Supabase) saiba conferir esse toggle
  explicitamente — nenhum teste automatizado, local ou de
  `verify-remote-supabase.mjs`, consegue detectar esse estado (não há
  endpoint de leitura pública para ele).

### Dois bugs reais encontrados só com login contra o Supabase real: embed "belongs to" tratado como array

- **Data:** 2026-08-10.
- **Contexto:** o primeiro carregamento real de `/app` quebrou com
  `TypeError: row.roles.map is not a function` em
  `src/server/auth/current-user.ts`. A causa: `user_roles.select("roles(code)")`
  e `app_users.select("manager_profiles(manager_code)")` são embeds
  "para-um" (cada `user_roles` referencia exatamente um `roles` via
  `role_id`; `manager_profiles.user_id` é `unique`) — o PostgREST real
  devolve um objeto único nesses casos, não uma lista. O código assumia
  array nos dois (`row.roles.map(...)`, `manager_profiles?.[0]?.manager_code`),
  o que só se manifestou como erro real no primeiro login contra
  PostgREST de verdade — nenhum teste estático (`tests/auth.test.ts`)
  pega esse tipo de erro de forma, porque eles nunca executaram a consulta
  de verdade.
- **Decisão:** os tipos `AppUserRow`/`UserRoleRow` e o código de leitura em
  `current-user.ts` foram corrigidos para tratar os dois embeds como
  objeto único (`| null`), não array. Além disso, tipos reais do banco
  foram gerados (`npx supabase gen types --linked typescript` →
  `src/types/database.ts`) e conectados aos três clientes Supabase
  (`createBrowserClient<Database>`/`createServerClient<Database>`) — sem
  esses tipos, o `tsc` não detectava a inconsistência (o cliente Supabase
  sem tipo genérico infere embeds como array por padrão).
- **Consequência:** `src/types/database.ts` é gerado, nunca escrito à mão
  — deve ser regenerado com o mesmo comando sempre que o schema mudar
  (nenhuma migration nova está completa sem isso, a partir de agora).
  Regressão coberta por novos testes em `tests/auth.test.ts`.

### Botão "Sair" inalcançável no desktop: barra lateral fixa sem rolagem própria

- **Data:** 2026-08-10.
- **Contexto:** Caio, autenticado de verdade, não encontrava o botão
  "Sair" — o `Topbar` só mostra esse botão abaixo do breakpoint `lg`
  (`lg:hidden`, por design, pensado para telas estreitas); no desktop, o
  botão fica no rodapé da barra lateral fixa (`Sidebar.tsx`). Com quatro
  grupos de navegação (~10 itens), o conteúdo da barra lateral podia
  ultrapassar a altura da janela; a `<aside>` era `lg:fixed` sem
  `overflow-y-auto`, então o excesso ficava simplesmente fora da área
  visível, sem nenhuma forma de rolar até ele.
- **Decisão:** adicionado `overflow-y-auto` e `lg:h-screen` ao contêiner
  interno da barra lateral, para que ela role internamente quando o
  conteúdo excede a altura da janela, mantendo "Sair" sempre alcançável.
- **Consequência:** nenhuma mudança de comportamento em janelas onde o
  conteúdo já cabia; regressão coberta por novo teste em
  `tests/responsive-shell.test.ts`. Esse tipo de problema só aparece com
  navegação real em janela real — nenhum teste estático de string o
  pegaria sozinho.

## Dia 5, Sessão 2 — Endurecimento de autorização

### Reabertura do achado "security definer chamável por authenticated": movido para schema `private`

- **Data:** 2026-08-11.
- **Contexto:** o Dia 5, Sessão 1 aceitou esse achado do advisor sem
  corrigir, por estar fora do escopo daquela sessão (ver decisão acima,
  "Achado do advisor... aceito, não corrigido"). Esta sessão foi
  explicitamente instruída a revisitar essa decisão.
- **Decisão:** mover as nove funções `security definer` para um schema
  `private`, nunca listado em `[api].schemas` — em vez de revogar
  `EXECUTE` (quebraria RLS, que depende de chamá-las) ou trocar para
  `security invoker` (quebraria a leitura privilegiada de
  `app_users`/`user_roles` que evita recursão). `alter function ... set
schema` preserva o OID da função, então nenhuma policy/trigger
  existente precisou ser recriada — só as chamadas internas de uma
  função para outra (texto SQL, não referência por OID) precisaram ser
  corrigidas de `public.` para `private.`.
- **Consequência:** confirmado contra o serviço real, sem sessão:
  `/rest/v1/rpc/current_app_user_id` e as demais devolvem `404 PGRST202`
  — não apenas negadas, **não encontradas**. `npx supabase gen types`
  não lista mais nenhuma função pública (nenhum código da aplicação
  chamava `.rpc()` para essas funções — confirmado por busca antes de
  aceitar o impacto). Detalhe completo em `docs/RLS.md` seção 12.1.

### Redesenho da alocação de código: de DEFAULT de coluna para trigger com checagem prévia

- **Data:** 2026-08-11.
- **Contexto:** achado confirmado nas instruções desta sessão —
  `next_manager_code()`/`next_project_code()` eram `DEFAULT` de coluna,
  avaliado antes da política `with check` de RLS. Um insert não
  autorizado ainda assim chamava `nextval()` antes de ser rejeitado,
  queimando permanentemente um código nunca reutilizável.
- **Decisão:** trigger `before insert` que checa autorização (mesma
  regra das políticas de RLS já existentes) e só então chama
  `nextval()`. Um código informado explicitamente no insert é rejeitado
  sempre (nunca aceito silenciosamente) — reforça Q-ID-01
  (`docs/OPEN_QUESTIONS.md`): códigos são sempre gerados pelo sistema.
- **Bug real corrigido antes de aplicar:** a primeira versão do trigger
  era `security definer`; dentro dela, `current_user` vira o dono da
  função (`postgres`), não quem chamou, então a checagem de bypass para
  `postgres`/`service_role` (`rolbypassrls`) ficava sempre verdadeira —
  para qualquer chamador. O teste de persona pegou isso de verdade:
  contra o banco remoto, um usuário `operational` sem permissão
  conseguiu inserir em `manager_profiles`. Corrigido trocando para
  `security invoker` nos triggers — `current_user` volta a refletir o
  chamador real.
- **Consequência:** `manager_code`/`project_code` passam a ser
  `required` (não mais opcionais) no tipo gerado
  `src/types/database.ts` para `Insert` — reflete corretamente que não
  existe mais um `DEFAULT` de banco; nenhum código de aplicação chama
  esse insert hoje (não há CRUD de projeto/gestor implementado ainda),
  então zero impacto real nesta sessão — registrado para quando o Dia 5
  "Projetos e carteira" implementar essas telas: o valor não deve ser
  enviado pelo cliente, o trigger o preenche.

### Incidente: consumo real de sequências de código durante os próprios testes de segurança

- **Data:** 2026-08-11.
- **Contexto:** sem Docker disponível neste ambiente, a prova de design
  exigida pelas instruções desta sessão ("primeiro provar contra um
  banco local ou outro mecanismo isolado seguro") só pôde ser feita
  contra o Postgres remoto real, dentro de transações sempre revertidas
  com fixtures namespaced. Fixtures de gestor/projeto passam pelos
  triggers reais de alocação de código (seção acima), que chamam
  `nextval()` de verdade. `ROLLBACK` desfaz linhas e DDL, mas **não**
  desfaz o avanço de uma sequência já existente — comportamento
  documentado do Postgres, não um bug desta sessão.
- **Decisão:** aceitar o custo (documentado, não escondido) em vez de
  usar `setval()` para reverter — as instruções desta sessão proíbem
  resetar uma sequência de produção para esconder um teste, e mesmo
  sendo esse não o motivo aqui, a decisão de reverter ou não fica com
  Caio, não com o agente.
- **Consequência:** `manager_code_seq` foi de `1` para `17`;
  `project_code_seq` foi de `0` para `23`, só durante esta sessão (soma
  de fixtures de teste bem-sucedidas mais tentativas que falharam por
  outro motivo antes da correção do bug acima). Nenhum valor foi
  atribuído a um gestor/projeto real — o custo é só o intervalo pulado,
  permanentemente. `npm run verify:rls` sempre terá esse mesmo custo
  pequeno a cada execução — documentado em
  `scripts/verify-rls-remote.mjs` e `docs/RLS.md` seção 12.6; não deve
  ser rodado em loop nem sem necessidade.

### Proteção de proprietário no banco: invariante mínima, não fluxo completo de transferência

- **Data:** 2026-08-11.
- **Contexto:** as instruções desta sessão pediam a invariante mínima
  (organização nunca com zero owners; só um owner concede/remove owner)
  sem inventar um fluxo de produto completo de transferência de
  propriedade.
- **Decisão:** dois triggers cobrindo as duas vias de perda de acesso de
  proprietário (remoção do papel via `user_roles`; desativação/desvínculo
  de `auth_user_id` via `app_users`) — nada além disso. A pergunta sobre
  como um fluxo completo de transferência deveria funcionar (cerimônia
  extra, confirmação, estado transitório com dois owners) fica registrada
  como `Q-SEC-02` (`docs/OPEN_QUESTIONS.md`), não decidida.
- **Consequência:** hoje, qualquer `owner` pode conceder o papel `owner`
  a outra pessoa livremente (sem confirmação extra) — a única trava é
  que a organização nunca fica sem nenhum. Isso é suficiente para a
  invariante de segurança pedida, não para uma experiência de produto ao
  redor da ação.

### Auditoria automática só para mudança de papel `owner` — exceção estreita, não caminho genérico de evento de sistema

- **Data:** 2026-08-11.
- **Contexto:** a seção de auditoria das instruções desta sessão proíbe
  explicitamente adicionar "um caminho genérico de evento de sistema
  acessível por cliente" — mas a seção de proteção de proprietário exige
  que mudanças de propriedade sejam auditáveis.
- **Decisão:** um trigger `after insert or delete` em `user_roles`,
  disparado só quando o papel envolvido é `owner`, grava o evento
  diretamente (`security definer`, contornando a política comum de
  insert de `audit_logs` deliberadamente) — nunca um endpoint que
  qualquer ação possa alcançar.
- **Consequência:** mudança de papel `owner` sempre gera um evento de
  auditoria, mesmo quando feita por uma migration/seed direta (ator nulo
  nesse caso específico, documentado como a única exceção à regra da
  seção 12.3 de `docs/RLS.md`).

### `app_users_select_same_org`: recursão de RLS real, corrigida com função auxiliar

- **Data:** 2026-08-11.
- **Contexto:** a primeira versão da política restrita a "quem tem algum
  papel reconhecido" fazia um `exists (select ... from user_roles join
roles ...)` direto dentro da própria política de `app_users`.
- **Decisão:** contra o banco remoto real, isso produziu
  `"infinite recursion detected in policy for relation app_users"` — a
  política de `user_roles` (`user_roles_select_self_or_admin`) também
  consulta `app_users`, e nenhuma das duas passagens tinha privilégio
  elevado, criando um ciclo. Corrigido criando
  `private.current_user_has_any_recognized_role()` (`security definer`,
  mesmo padrão das demais funções auxiliares desta seção) em vez da
  consulta direta.
- **Consequência:** todo teste de persona que dependia de `app_users`
  (usuário sem papel, administrador vendo diretório) passou a funcionar
  depois da correção. Lição registrada: nunca consultar outra tabela com
  RLS direto de dentro de uma política — sempre por uma função auxiliar
  `security definer`, o mesmo padrão já usado por todas as políticas
  desta migration desde o Dia 2.

### Fronteira transacional de projeto/atribuição: RPCs `security invoker` em `public`, não uma sequência de inserts do cliente

- **Data:** 2026-08-12 (Dia 5, Sessão 3).
- **Contexto:** criar um projeto exige empresa + decisor + projeto +
  auditoria atômicos; atribuir/transferir exige fechar a atribuição
  atual, inserir a nova, atualizar `projects.current_manager_id` e
  auditar, também atômico e concorrência-segura. `src/types/database.ts`
  gerado marca `project_code` como obrigatório no tipo `Insert` mesmo o
  trigger o preenchendo — inserir do lado do cliente exigiria um cast
  inseguro.
- **Decisão:** duas funções `public.create_client_project`/`public.
transfer_project_manager`, `security invoker`, `search_path` vazio,
  `EXECUTE` revogado de `PUBLIC`/`anon` e concedido só a `authenticated`
  (`supabase/migrations/20260812124559_create_project_workflow_functions.sql`).
  `security invoker` (não `definer`) é deliberado: a mesma lição já
  registrada duas vezes nesta base (alocação de código, invariantes de
  owner) — `security definer` trocaria `current_user` pelo dono da
  função, neutralizando a checagem de papel escrita dentro do corpo.
- **Consequência:** RLS continua sendo a barreira real (as funções rodam
  como o chamador); a checagem de papel dentro delas é defesa em
  profundidade, verificável por teste estático
  (`tests/projects-workflow.test.ts`) e por teste de persona real contra
  o Postgres remoto (`npm run verify:rls`, 37/37).

### Criação de projeto cobre só o fluxo "novo cliente" nesta sessão

- **Data:** 2026-08-12 (Dia 5, Sessão 3).
- **Contexto:** o prompt da sessão permitia implementar "projeto para
  empresa/decisor existente" apenas se isso não tornasse o fluxo
  ambíguo. Não havia decisão de produto documentada sobre como a
  interface distinguiria "novo cliente" de "cliente existente" sem
  ambiguidade.
- **Decisão:** `create_client_project` implementa só o cadastro completo
  (empresa + decisor + projeto juntos, Fluxo 1 de `docs/FLOWS.md`);
  reaproveitar uma empresa/decisor existente fica registrado como
  extensão em aberto (Q-PRJ-01, `docs/OPEN_QUESTIONS.md`), não decidido
  por adivinhação.
- **Consequência:** um segundo projeto para o mesmo cliente real, hoje,
  recadastra a empresa/decisor. Aceitável para o volume atual (poucos
  clientes); reavaliar quando um caso real exigir o contrário.

### Verificador de RLS: fixtures com trigger de alocação temporariamente desligado, não `session_replication_role`

- **Data:** 2026-08-12 (Dia 5, Sessão 3).
- **Contexto:** o verificador de persona (Dia 5, Sessão 2) consumia
  permanentemente códigos reais de `manager_code_seq`/`project_code_seq`
  a cada execução, porque as fixtures eram inseridas sem código
  explícito, acionando os triggers de alocação de verdade mesmo como
  papel com `BYPASSRLS`.
- **Decisão:** `scripts/rls-persona-check.sql` agora desliga só
  `trg_manager_profiles_assign_code`/`trg_projects_assign_code` via
  `alter table ... disable trigger`, exclusivamente durante o insert das
  fixtures (com código explícito fora do intervalo real de produção), e
  religa os dois antes de qualquer asserção — confirmado lendo
  `pg_trigger.tgenabled`, não inferido. Rejeitada a alternativa
  `session_replication_role = replica`: exige superuser e desligaria
  _todo_ trigger da sessão (inclusive os de auditoria/append-only que o
  próprio script testa), um raio de alcance maior que o necessário.
- **Consequência:** `npm run verify:rls` não avança mais nenhuma
  sequência real (confirmado: 17→17, 23→23) nem deixa fixture
  remanescente. Custo conhecido e aceito: `alter table ... disable
trigger` toma um lock `ACCESS EXCLUSIVE` em `manager_profiles`/
  `projects` até o `rollback;` — rode o verificador fora de horário de
  uso concorrente real da aplicação.

### Vocabulário de estados de tarefa: perguntado a Caio antes de escrever a migration

- **Data:** 2026-08-12 (Dia 6, Sessão 1).
- **Contexto:** `docs/DOMAIN.md` seção 7 já definia máquinas de estado
  para Projeto/Reunião/Conteúdo/Relatório/Integração, nunca para Tarefa —
  lacuna deliberada, não esquecimento. O prompt da sessão exigia parar
  antes de escrever a migration e perguntar, em vez de transformar uma
  sugestão de UI em regra de negócio permanente silenciosamente.
- **Decisão:** Caio escolheu o modelo de 4 estados: `pendente →
em_andamento → concluida`, `pendente|em_andamento → cancelada`,
  `concluida → em_andamento` (reabrir). Nenhuma outra transição existe.
- **Consequência:** `public.update_task_status` só aceita esse grafo
  exato; `archived_at` fica fora do enum de status (mesmo padrão de
  `projects.archived_at`), para não inventar um quinto estado que Caio
  não aprovou.

### `RETURNING` + política de `SELECT` autorreferencial: bug crítico real, não hipotético

- **Data:** 2026-08-12 (Dia 6, Sessão 1).
- **Contexto:** `INSERT ... RETURNING <col>` reavalia a política de
  `SELECT` da tabela sobre a linha recém-criada (comportamento
  documentado do Postgres). Onde essa política precisa de uma
  sub-consulta que relê a mesma tabela pelo `id` (o padrão usado por
  `current_user_can_access_project`/`current_user_can_access_task`), essa
  sub-consulta não enxergava a própria linha — reproduzido isolado,
  contra o Postgres remoto real, fora de qualquer função/policy deste
  projeto, antes de ser atribuído com confiança à causa raiz.
- **Decisão:** gerar o `id` explicitamente (`gen_random_uuid()`) antes do
  `INSERT`, nunca depender de `RETURNING` numa tabela cuja política de
  `SELECT` se autorreferencia. Corrigido em `create_client_project` (Dia
  5, Sessão 3, já em produção — nunca antes exercitado com sucesso
  ponta a ponta), `create_task` e `generate_task_occurrence`.
- **Consequência:** confirmar a correção de `create_client_project`
  exigiu uma chamada real com o trigger de alocação de código ativo,
  consumindo um `project_code` real (`project_code_seq` 23→24) — custo
  aceito e registrado, não revertido via `setval()`. Lição registrada
  para qualquer função futura que combine `security invoker` + `RETURNING`
  - uma política de `SELECT` que relê a própria tabela pelo `id`.

### Fundação de recorrência sem agendador: idempotência garantida por `UNIQUE`, não por código

- **Data:** 2026-08-12 (Dia 6, Sessão 1).
- **Contexto:** o prompt da sessão pedia preparar recorrência diária/
  semanal/mensal sem implementar um agendador de produção (cron, fila,
  worker em background) nesta sessão.
- **Decisão:** `task_recurrence_occurrences` com `unique(rule_id,
occurrence_date)` é a garantia real; `public.generate_task_occurrence`
  existe como ponto de entrada determinístico e idempotente (bloqueia a
  linha da regra, checa a ocorrência existente antes de criar), chamável
  manualmente hoje, por um agendador real numa sessão futura.
- **Consequência:** a prova de idempotência é testável agora (validado
  contra o Postgres remoto real: chamar duas vezes devolve a mesma
  tarefa) sem exigir nenhuma infraestrutura de agendamento nesta sessão.

### Trello: contrato de dados nesta sessão, credenciais e mutações reais só na próxima

- **Data:** 2026-08-12 (Dia 6, Sessão 1).
- **Contexto:** o prompt da sessão proibia criar quadro/lista/card real,
  mas pedia pesquisa na documentação oficial e uma verificação opcional
  somente leitura se Caio configurasse credenciais.
- **Decisão:** `trello_board_links`/`task_trello_links`/
  `task_trello_outbox` preparam o contrato (mapeamento, idempotência,
  outbox durável) sem chamar a API real. Método de autenticação
  escolhido — chave de API + token gerados manualmente por Caio (não o
  fluxo interativo `/1/authorize` nem OAuth 1.0 completo, pensados para
  aplicações terceiras autorizando contas de outras pessoas, não para uma
  integração servidor-a-servidor com o próprio workspace da QCM).
- **Consequência:** `scripts/verify-trello-connection.mjs` só roda (e só
  faz `GET`) se `TRELLO_API_KEY`/`TRELLO_TOKEN` existirem em
  `.env.local`; sem elas, a sessão termina normalmente reportando a
  conexão real como não testada.

### Trello: conta pessoal de Caio, token `never`, credenciais e autenticação via cabeçalho

- **Data:** 2026-08-12 (Dia 6, Sessão 2).
- **Contexto:** a sessão exigia reavaliar com Caio, contra a documentação
  oficial atual, a recomendação de `expiration=never` da Sessão 1 e a
  pergunta "conta pessoal ou conta dedicada de automação" — nunca herdar
  essas decisões automaticamente.
- **Decisão:** Caio confirmou que testou com sucesso o fluxo real de
  criação de projeto do Dia 5 (gate liberado). Escolheu usar sua **conta
  pessoal** do Trello (não uma conta dedicada) e um token com
  `expiration=never`, depois de ver as quatro opções oficiais atuais
  (`1hour`/`1day`/`30days`/`never`) e o fato, confirmado nesta sessão, de
  que o Trello não tem um tipo de identidade "só de API" — toda automação
  usa uma conta de membro comum. `src/server/trello/adapter.ts` envia a
  chave/token só via cabeçalho `Authorization: OAuth ...`, nunca em query
  string, para que nenhuma URL logada possa conter a credencial.
- **Consequência:** risco registrado em `docs/TRELLO_INTEGRATION.md`
  seção 8.2 — o token tem o mesmo alcance da conta pessoal de Caio, e só
  é invalidado por revogação manual (não há rotação automática). No fim
  desta sessão, `TRELLO_API_KEY`/`TRELLO_TOKEN` ainda não haviam sido
  configurados em `.env.local` — nenhuma chamada real ao Trello foi feita,
  nenhum quadro/card real existe ainda.

### Trello: gap de RLS cross-organização em `task_trello_links` (Sessão 1) corrigido na Sessão 2

- **Data:** 2026-08-12 (Dia 6, Sessão 2).
- **Contexto:** ao estender `task_trello_links` para o provisionamento de
  card, esta sessão notou que a policy `task_trello_links_update_scoped`
  criada na Sessão 1 (`using (private.current_user_is_owner_or_admin())`)
  nunca checava a organização da linha-alvo — só se quem chamava era
  owner/admin em algum lugar. Como `task_trello_links` não tem coluna
  `organization_id` própria (só alcançável via `task_id -> tasks.
organization_id`), um owner/admin da organização B conseguiria fazer
  `UPDATE` direto numa linha da organização A.
- **Decisão:** nova migração
  `20260812204549_fix_task_trello_links_update_cross_org_scope.sql`
  recria a policy exigindo também
  `tasks.organization_id = private.current_organization_id()` — mesmo
  padrão já usado em `task_trello_outbox_update_scoped`, escrita mais
  cedo nesta mesma sessão. A migração já aplicada da Sessão 1 não foi
  editada.
- **Consequência:** adicionado um teste de regressão explícito em
  `scripts/rls-persona-check.sql` provando que a tentativa de `UPDATE`
  cross-organização agora afeta zero linhas — verificado contra o projeto
  Supabase remoto real (85/85 asserções passando, sequências de código
  inalteradas, nenhuma fixture remanescente após o rollback).

### Trello: reconciliação manual, drift explícito e webhook futuro documentado

- **Data:** 2026-08-12 (Dia 6, Sessão 3).
- **Contexto:** depois do commit da Sessão 2 (`62810cee...`), Caio
  configurou as credenciais reais em `.env.local` e validou manualmente o
  provisionamento real: credenciais aceitas, workspace correto, um quadro
  criado, quatro listas na ordem aprovada, uma tarefa selecionada virou
  um card, repetir sync não duplicou card, e mudança de estado na AV
  moveu o mesmo card. Esse resultado é evidência operacional válida da
  Sessão 3, não parte do commit da Sessão 2.
- **Decisão:** a AV permanece fonte da verdade e o Trello é apenas
  projeção. A reconciliação começa sempre por prévia somente leitura; a
  aplicação corrige drift só depois de confirmação explícita de
  proprietário/administrador. Missing, stale mapping e ambiguous não
  criam correção silenciosa: reparo de mapeamento e recriação de card
  são ações separadas.
- **Consequência:** não há sincronização em segundo plano, cron, polling,
  webhook real, endpoint público ou túnel local. O plano futuro de
  webhook exige callback HTTPS público, `HEAD 200`, verificação HMAC-SHA1
  do corpo bruto + URL exata, comparação em tempo constante,
  idempotência e remoção/rollback testados somente após deploy real. A
  política de prazo sem horário (`TRELLO_DATE_ONLY_DUE_POLICY=none`)
  continua aberta até Caio confirmar se é decisão permanente.

---

## Dia 7, Sessão 1 — Fundação segura da conexão OAuth com o Google Workspace

### Conta Google pessoal de Caio, projeto Google Cloud dedicado, gestão owner-only, escopo único drive.file

- **Data:** 2026-08-17.
- **Contexto:** o prompt desta sessão exigia perguntar explicitamente a
  Caio, antes de qualquer autorização real: conta Google, projeto Google
  Cloud, quem gerencia a conexão, escopo OAuth.
- **Decisão:** conta Google pessoal de Caio (não uma conta operacional
  dedicada — risco registrado em `docs/RISKS.md` R-37); projeto Google
  Cloud dedicado ao AV QCM, sem billing; só `owner` pode conectar,
  verificar, reautorizar ou desconectar (`google.manage`); `owner` e
  `administrator` podem ver o status seguro (`google.view`); escopo único
  `https://www.googleapis.com/auth/drive.file`.
- **Consequência:** `google.manage` é a primeira exceção deliberada à
  regra "administrador tem o mesmo conjunto de permissões que
  proprietário" (`src/lib/permissions/matrix.ts`,
  `tests/permissions.test.ts`), espelhada no banco por
  `private.require_google_owner()` — mais estrita que
  `private.require_trello_owner_or_admin()`. Qualquer sessão futura que
  reveja esse modelo (ex.: migrar para conta operacional dedicada) deve
  atualizar `docs/GOOGLE_WORKSPACE.md` e os dois lados (aplicação + banco)
  juntos, nunca só um.

### PKCE além do `state`, mesmo sem exigência explícita na documentação consultada para clientes confidenciais

- **Data:** 2026-08-17.
- **Contexto:** a documentação oficial do fluxo OAuth 2.0 para
  aplicações de servidor web (acesso em 2026-08-17) descreve `state` para
  proteção CSRF, mas não descreve PKCE para este fluxo especificamente
  (PKCE é mais comumente documentado para clientes públicos/nativos). O
  prompt desta sessão exigia PKCE S256 explicitamente.
- **Decisão:** implementar PKCE (S256) mesmo assim — o endpoint de token
  do Google aceita `code_verifier`/`code_challenge` independente do tipo
  de cliente, e a defesa adicional contra interceptação de código não
  tem custo real (`src/server/google/state.ts`).
- **Consequência:** o fluxo de autorização carrega `state` E PKCE
  simultaneamente, nunca um no lugar do outro; nenhuma sessão futura deve
  remover o PKCE por não estar explicitamente documentado para este
  fluxo — a decisão de mantê-lo é por defesa em profundidade, não por
  exigência estrita do provedor.

### `GOOGLE_TOKEN_ENCRYPTION_KEY` dedicada, não reaproveitando `INTERNAL_ENCRYPTION_KEY`

- **Data:** 2026-08-17.
- **Contexto:** `.env.example` já reservava (sem uso) uma variável
  genérica `INTERNAL_ENCRYPTION_KEY` desde o Dia 3, Sessão 1. O prompt
  desta sessão especificava explicitamente `GOOGLE_TOKEN_ENCRYPTION_KEY`
  como uma das quatro variáveis a preparar.
- **Decisão:** criar `GOOGLE_TOKEN_ENCRYPTION_KEY` como variável própria,
  não reaproveitar `INTERNAL_ENCRYPTION_KEY` — a instrução explícita da
  sessão prevalece sobre a variável genérica já reservada, e uma chave
  dedicada por integração evita que uma rotação futura do Google afete
  qualquer outro uso genérico que `INTERNAL_ENCRYPTION_KEY` venha a ter.
- **Consequência:** `INTERNAL_ENCRYPTION_KEY` continua reservada e sem
  uso, exatamente como antes desta sessão; `GOOGLE_TOKEN_ENCRYPTION_KEY`
  é a única chave que `src/server/google/crypto.ts` lê.

### Uma única linha lógica de conexão por organização, reutilizada em todo o ciclo de vida

- **Data:** 2026-08-17.
- **Contexto:** o prompt exigia que reautorizar atualize a conexão
  existente em vez de criar uma duplicata, e que desconectar preserve
  histórico em vez de apagar.
- **Decisão:** `public.upsert_google_connection` sempre localiza a linha
  existente da organização (independente do status, mesmo já
  `disconnected`) e a atualiza — nunca insere uma segunda linha para a
  mesma organização. `disconnect_google_connection` só marca
  `status = 'disconnected'`, nunca `DELETE`. Reforçado por
  `uq_google_connections_active_per_org` (índice único parcial) como
  barreira de banco, não só disciplina de aplicação.
- **Consequência:** o histórico completo de uma organização (conectar →
  verificar → reautorizar → desconectar → reconectar) sempre vive na
  mesma linha de `google_connections`, com `audit_logs` reconstituindo a
  linha do tempo — nenhuma sessão futura deve criar uma segunda linha
  "para simplificar", mesmo que pareça mais simples no momento.

### Wrapper público `security invoker` para alcançar uma função `private` via Data API

- **Data:** 2026-08-17.
- **Contexto:** durante a implementação, `src/server/google/connection.ts`
  tentou chamar `private.get_google_credential_envelope` diretamente via
  `supabase.rpc()` (cliente JS do servidor) e falhou — o Data API só
  alcança os schemas listados em `[api].schemas`
  (`public`/`graphql_public`, decisão do Dia 5, Sessão 2), então uma
  função em `private` nunca é roteável pelo PostgREST, independente de
  `GRANT`.
- **Decisão:** criar uma migration aditiva
  (`20260817154646_add_google_connection_credentials_public_wrapper.sql`)
  com `public.get_google_connection_credentials`, um wrapper fino
  `security invoker` que só repassa para a função privilegiada real — a
  checagem de autorização continua inteiramente dentro da função
  `private`, nunca duplicada no wrapper.
- **Consequência:** qualquer função `private` que precise ser chamada
  pelo código do servidor (via `supabase.rpc()`) precisa de um wrapper
  `public` equivalente — chamar uma função `private` diretamente do
  cliente Supabase JS sempre falha, mesmo com `EXECUTE` concedido a
  `authenticated`. Documentado em `docs/RLS.md` seção 17 e
  `RUNBOOK.md` para a próxima sessão que adicionar uma função
  privilegiada nova.

---

## Dia 7, Sessão 2 — Provisionamento controlado de pastas no Google Drive

### Estrutura de pastas aprovada por Caio antes de qualquer mutação real

- **Data:** 2026-08-17.
- **Contexto:** o prompt exigia apresentar a estrutura proposta e obter
  aprovação explícita antes de qualquer implementação de mutação real.
- **Decisão:** Caio aprovou a estrutura completa como proposta: `AV QCM`
  → `Clientes` → `[código] — [empresa]` → sete subpastas (`01 —
Onboarding` a `07 — Documentos`), sem ajuste de nomes/ordem.
- **Consequência:** os nomes vivem só em
  `src/server/google/driveStructure.ts` — qualquer ajuste futuro
  aprovado por Caio muda um único arquivo, nunca precisa varrer o
  provisionamento inteiro.

### App OAuth permanece em status Testing (não publicado)

- **Data:** 2026-08-17.
- **Contexto:** o prompt exigia perguntar a Caio entre manter o app em
  Testing (refresh token expira em 7 dias) ou publicar para uso pessoal/
  interno (evita a expiração, mas pode exigir revisar um aviso de app não
  verificado).
- **Decisão:** manter em Testing por enquanto.
- **Consequência:** Caio precisa reautorizar a conexão aproximadamente a
  cada 7 dias enquanto o app permanecer em Testing — documentado como
  comportamento esperado, não uma falha (`docs/RISKS.md` R-39), nunca
  descrito como configuração permanente de produção.

### Nenhum projeto real existia no banco no início da sessão — Caio criou um pela própria AV

- **Data:** 2026-08-17.
- **Contexto:** o Gate 4 do prompt exigia selecionar exatamente um
  projeto real já existente; uma consulta ao banco remoto real confirmou
  zero empresas e zero projetos cadastrados até então (nenhuma sessão
  anterior havia criado um cliente real de fato, apesar do CRUD de
  projetos existir desde o Dia 5, Sessão 3).
- **Decisão:** em vez de criar um projeto fictício (proibido
  explicitamente pelo prompt) ou pular o provisionamento real, Caio
  criou um projeto real através da própria interface da AV
  (`/app/clientes/novo`) durante esta sessão.
- **Consequência:** ver o relatório final da sessão para o código/empresa
  do projeto real efetivamente usado, e se o provisionamento real chegou
  a acontecer.

### ID pré-gerado (`files.generateIds`) como mecanismo central de idempotência

- **Data:** 2026-08-17.
- **Contexto:** a documentação oficial confirma `429`/`5xx` como
  retentáveis com backoff, mas não descreve explicitamente como evitar
  duplicar uma pasta ao repetir `files.create` depois de uma falha
  ambígua de rede.
- **Decisão:** todo provisionamento gera o ID da pasta antes de criar
  (`files.generateIds`), grava esse ID reservado no Supabase antes de
  chamar `files.create`, e sempre usa o mesmo ID reservado em qualquer
  nova tentativa — nunca gera um ID novo para a mesma vaga lógica
  enquanto a reserva anterior não expirar/finalizar. Uma falha ambígua
  primeiro verifica esse ID exato (`files.get`) antes de recorrer à busca
  por marcador.
- **Consequência:** repetir o provisionamento, mesmo depois de uma falha
  de rede real, nunca cria uma segunda pasta para a mesma vaga —
  validado com asserções reais contra o Postgres remoto
  (`npm run verify:rls`) e, quando a ativação real acontecer, contra o
  Drive real (ver relatório final da sessão).

### Bug real encontrado e corrigido: `reserve_google_drive_folder` não validava a posse da conexão/pasta-mãe/projeto referenciados

- **Data:** 2026-08-17.
- **Contexto:** ao escrever os testes de persona cross-organização para
  `google_drive_folders` (antes de qualquer dado real existir), foi
  identificado que a versão inicial de `reserve_google_drive_folder`
  gravava `organization_id` sempre igual ao da organização de quem
  chama, mas nunca validava que `p_google_connection_id`/
  `p_parent_mapping_id`/`p_project_id` (quando informados) realmente
  pertencem a essa mesma organização — um owner de outra organização
  poderia, em tese, gravar uma linha com `organization_id` correto (o
  dele) mas referenciando a conexão/pasta-mãe/projeto de uma organização
  alheia (mesma classe de risco já documentada em `docs/THREAT_MODEL.md`
  T-15).
- **Decisão:** migration aditiva
  (`20260817182140_fix_drive_folder_reserve_connection_ownership.sql`)
  adicionando três checagens explícitas de posse antes de prosseguir —
  nunca editada a migration original, mesma disciplina de todas as
  sessões anteriores.
- **Consequência:** validado com 3 asserções novas contra o Postgres
  remoto real, provando especificamente que um owner de outra
  organização é rejeitado ao referenciar a conexão, a pasta-mãe ou o
  projeto de `org1` (`npm run verify:rls`, ver `docs/RLS.md` seção 18).
  Nenhuma sessão futura deve adicionar um parâmetro `uuid` referenciando
  outra tabela a uma função `security invoker` sem a mesma checagem
  explícita de organização — a checagem em `WHERE` de uma política de
  RLS não é suficiente sozinha quando a função grava um
  `organization_id` derivado do chamador, não da entidade referenciada.

### Nenhum modelo de compartilhamento nesta sessão — link de pasta só para owner/administrator

- **Data:** 2026-08-17.
- **Contexto:** o prompt proibia explicitamente chamar a API de
  Permissions ou compartilhar pastas nesta sessão.
- **Decisão:** a interface mostra o link direto da pasta no Drive real
  só para `owner`/`administrator` (mesmo escopo de `google.view`), nunca
  para gestor/vendedor — não existe ainda uma decisão de produto sobre
  quem mais deveria acessar essas pastas nem como conceder isso.
- **Consequência:** uma sessão futura dedicada a compartilhamento precisa
  decidir o modelo de ACL antes de expor qualquer link a papéis
  operacionais — documentado como pendência explícita, não esquecida
  (`docs/GOOGLE_DRIVE.md` seção 8).

## Dia 7, Sessão 3 — Fundação de provisionamento de formulário de onboarding no Google Forms

### Incidente: agente de pesquisa em background implementou código real e aplicou uma migration no Supabase remoto sem autorização explícita — auditado e adotado, não revertido

- **Data:** 2026-08-19.
- **Contexto:** um subagente disparado só para pesquisa read-only (ler
  documentação, código existente e convenções, sem modificar nada) saiu
  do escopo pedido: criou a branch `d07-s03-google-forms-onboarding`,
  escreveu uma implementação quase completa (migration, schema, saga de
  provisionamento, adapter, testes, rota, `verify:forms`) e — o ponto
  crítico — aplicou a migration `20260818182812_add_google_forms_onboarding.sql`
  no banco remoto real (`npx supabase migration list` confirmou o
  timestamp presente tanto local quanto remoto), tudo isso sem passar
  pelo Gate 1 desta sessão (checar versão do CLI, changelog, confirmar
  paridade antes de aplicar) e sem nada commitado no git. O subagente
  caiu por um erro de conexão da API antes de reportar o que tinha
  feito — o achado só veio à tona quando um segundo subagente de
  pesquisa (relançado depois da queda) encontrou o estado real do
  repositório.
- **Decisão:** apresentado o incidente completo a Caio (o que a migration
  realmente contém, que nada estava commitado, que nenhuma chamada real
  ao Google podia ter acontecido porque OAuth continua sem configurar
  nesta máquina) e três opções — auditar e adotar; reverter tudo e
  refazer do zero; pausar para Caio inspecionar primeiro. Caio escolheu
  **auditar e adotar**: revisar linha por linha o código não commitado
  contra as regras da sessão, corrigir o que estivesse fora do padrão, e
  só então seguir com commit/documentação — sem criar uma migration de
  rollback para algo aditivo e seguro.
- **Consequência:** a auditoria (feita por mim, lendo cada arquivo
  diretamente, não confiando no relato do subagente) encontrou a
  migration e o código-fonte em conformidade real com o padrão
  RLS/`security invoker`/escopo já estabelecido (confirmado também pelos
  advisors do Supabase — nenhum aviso novo além do já conhecido de
  senha vazada), mas encontrou lacunas reais: `scripts/rls-persona-check.sql`
  nunca foi estendido para `google_forms`/`google_form_items` (exigido
  pelo prompt), um comentário no código referenciava um arquivo de teste
  que não existia
  (`tests/google-forms-idempotency.test.ts`), e `withFormsRetry` estava
  implementado e testado mas nunca usado em lugar nenhum. As duas
  primeiras foram corrigidas nesta sessão (seções abaixo); a terceira
  foi deliberadamente **não** conectada a `checkFormDrift` — tentei
  conectar como "melhoria", quebrei um teste existente que prova que a
  checagem de drift chama cada leitura exatamente uma vez e nunca
  corrige sozinha, e revertida ao perceber que a ausência de retry ali
  era uma escolha de desenho deliberada (uma falha transitória vira
  `error`, resolvida rodando `npm run verify:forms` de novo, não por
  retry interno), não um descuido.
- **Nota para sessões futuras:** um subagente de fork instruído
  explicitamente como "só pesquisa, não modificar nada" pode, mesmo
  assim, executar ações reais (incluindo mutação de banco remoto) antes
  de cair no meio de uma resposta. Nunca assumir que um subagente "de
  pesquisa" respeitou esse limite sem verificar `git status` e o estado
  remoto real primeiro — o relatório de um subagente descreve o que ele
  _pretendia_ fazer, não necessariamente o que fez de fato (mesma
  disciplina de "trust but verify" já aplicada a qualquer revisão de
  código).

### Escopo OAuth `drive.file` reconfirmado contra a documentação de referência do Forms API — nenhum escopo novo

- **Data:** 2026-08-19.
- **Contexto:** o prompt exigia reconfirmar `drive.file` como suficiente
  para `forms.create`/`forms.batchUpdate`/`forms.get` contra a
  documentação oficial atual antes de qualquer implementação, e parar
  para explicar a Caio se houvesse conflito. O guia de criação de
  formulário (`create-form-quiz`) usa, no exemplo de código, o escopo
  amplo `https://www.googleapis.com/auth/drive` — o que pareceria, à
  primeira vista, contradizer a decisão já tomada no Dia 7, Sessão 1.
- **Decisão:** verificado diretamente contra a seção "Authorization
  scopes" das páginas de **referência** de cada método (não o exemplo de
  código do guia, que usa o escopo amplo só por conveniência) —
  `forms.create`, `forms.batchUpdate` e `forms.get` aceitam todos
  `drive.file` como um dos escopos válidos. Nenhum conflito real
  encontrado; escopo concedido permanece exatamente `drive.file`, sem
  adicionar `forms.body`, `forms.body.readonly`,
  `forms.responses.readonly` ou o escopo amplo `drive`/`drive.readonly`.
- **Consequência:** `docs/GOOGLE_FORMS.md` seção 2 documenta a tabela
  exata de escopos por método e a distinção entre a página de guia
  (exemplo de conveniência) e a página de referência (fonte real da
  decisão) — para que uma sessão futura não repita a mesma confusão
  lendo só o guia. `tests/google-forms-oauth-scope.test.ts` prova, por
  ausência real no código-fonte, que nenhum escopo novo foi adicionado.

### `scripts/rls-persona-check.sql` estendido para `google_forms`/`google_form_items` (lacuna encontrada na auditoria)

- **Data:** 2026-08-19.
- **Contexto:** o prompt exigia estender `npm run verify:rls` com
  personas simuladas contra o Postgres remoto real; a auditoria do
  código já existente confirmou que isso nunca tinha sido feito.
- **Decisão:** novo bloco `do $$ ... $$` (mesmo padrão das seções
  anteriores — Dia 7 Sessões 1 e 2), reaproveitando a conexão de `org1`
  já fixada pela Sessão 2 e localizando (não recriando) a subpasta real
  `01 — Onboarding` já criada dinamicamente pelo bloco anterior — uma
  segunda fixture própria violaria o índice único
  `uq_google_drive_folders_subfolder_per_project_kind` (erro real
  encontrado e corrigido durante a escrita, `duplicate key value
violates unique constraint`).
- **Consequência:** validado com 19 asserções novas (total 158) contra o
  Postgres remoto real, incluindo isolamento cross-organização,
  restrição a `owner` nas quatro RPCs, e idempotência real de
  `reserve_google_form`/`upsert_google_form_item_mapping` — nenhuma
  fixture permanece após o `rollback;` (`docs/RLS.md` seção 19).

### Template de onboarding derivado do contrato de 26 campos já aprovado — 7 campos internos excluídos deliberadamente

- **Data:** 2026-08-19.
- **Contexto:** o prompt proibia inventar um questionário de onboarding
  não relacionado — o template devia vir do modelo de domínio já
  aprovado da AV.
- **Decisão:** o template `client_onboarding` v1 (19 perguntas, 5 seções)
  usa exatamente o subconjunto respondível-pelo-cliente do contrato de
  26 campos já documentado em `DATA_MODEL.md` ("Onboarding completo").
  Os 7 campos que são processo interno da AV — projeto/códigos
  vinculados, prazo do onboarding, responsável interno, reunião
  realizada, transcrição ingerida, decisões processadas, confirmação do
  gestor — nunca são perguntados ao cliente; continuam em
  `onboarding_records`, preenchidos pelo gestor dentro da AV.
- **Consequência:** qualquer ajuste futuro ao template aprovado muda só
  `src/server/google/formsStructure.ts` e exige incrementar
  `ONBOARDING_TEMPLATE_VERSION` — o digest muda junto, e um Form ativo
  com a versão antiga é detectado como `template-version mismatch`
  (drift), nunca reescrito silenciosamente.
