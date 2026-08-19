# THREAT_MODEL.md — Modelo de ameaças do banco de dados

> Criado no Dia 2, Sessão 2, como parte da revisão de segurança do schema
> físico produzido na Sessão 1
> (`supabase/migrations/20260807000001_core_schema.sql`). Foco: ameaças
> específicas de banco de dados e isolamento — não substitui
> [`docs/RISKS.md`](./RISKS.md), que cobre o risco do produto como um
> todo. Onde uma ameaça aqui já tem um risco correspondente em
> `RISKS.md`, o ID é referenciado em vez de duplicar a descrição.
>
> IDs estáveis `T-01`…`T-17` (`T-17` adicionada no Dia 3, Sessão 2, ao
> lado da matriz de permissões da aplicação). **Atualização da Sessão 3
> (Dia 2):** a
> primeira versão funcional de RLS foi aplicada em
> `supabase/migrations/20260807000002_rls_isolation.sql`, documentada em
> [`docs/RLS.md`](./RLS.md). Isso muda o status de T-01 a T-04 (de
> "preparado, RLS pendente" para "mitigado por política, validação real
> pendente de Postgres/autenticação") — ver cada entrada abaixo e o
> resumo de responsabilidade ao final. As mitigações "no MVP" listadas
> nas ameaças ainda não citadas (T-05 a T-16) continuam sendo o que
> **já existe hoje** (constraints, triggers, índices) ou o que está
> **planejado e documentado** para sessões futuras — nenhuma alegação de
> que o problema está resolvido em produção, já que não há autenticação
> real (Dia 3) nem Postgres conectado nesta sessão.

---

### T-01 — Vazamento entre organizações

- **Descrição:** um usuário autenticado de uma organização consegue ler
  ou alterar dados de outra organização (hoje só existe a QCM Digital,
  mas o schema já foi desenhado para múltiplas).
- **Impacto:** Alto — exposição de dados de clientes/projetos entre
  operações que deveriam ser independentes.
- **Probabilidade inicial:** Baixa hoje (single-tenant, sem autenticação
  real, sem acesso externo), mas se torna real assim que houver uma
  segunda organização e usuários autenticados.
- **Mitigação prevista no MVP:** `organization_id` presente em toda
  tabela de entrada (`app_users`, `manager_profiles`, `companies`,
  `projects`, `audit_logs`) desde a Sessão 1; RLS por `organization_id`
  é o item central da Sessão 3 (ver "Preparação para RLS" em
  `DATA_MODEL.md`).
- **O que deve ser testado depois:** consulta/alteração cross-org
  negada por RLS, para cada tabela isolada; teste de que uma tabela
  filha (ex.: `decision_makers`, sem `organization_id` próprio) também
  fica isolada pela política aplicada via `company_id`.
- **Status (Sessão 3):** políticas de RLS aplicadas em todas as tabelas
  centrais, sempre ancoradas em `current_organization_id()` (nunca em
  valor enviado pelo cliente) — ver `docs/RLS.md` seção 6. Validação
  real (uma consulta cross-org de fato sendo negada) só é possível
  contra um Postgres real com autenticação, ainda não conectados.
- **Status (Dia 5, Sessão 1):** um projeto Supabase real agora existe e
  está conectado, e o acesso _não autenticado_ a dados operacionais foi
  confirmado negado contra o serviço real (erro de permissão, não lista
  vazia — ver `docs/SUPABASE_REMOTE.md`). Ainda **não validado**: uma
  segunda organização real com usuário autenticado próprio não existe
  neste projeto (single-tenant hoje) — o teste cross-org de fato
  continua pendente de fixtures futuras.
- **Status (Dia 5, Sessão 2):** isolamento cross-org testado contra o
  Postgres remoto real com fixtures de duas organizações e claims de JWT
  simuladas (`docs/RLS.md` seção 12.6) — um owner da organização fixture
  2 não lê nem projetos nem usuários da organização fixture 1. Isso **não
  é** um segundo login real do Supabase Auth (nenhuma conta de Auth
  criada) — continua pendente uma segunda conta real de teste para
  validar ponta a ponta pelo navegador.
- **Risco relacionado:** `docs/RISKS.md` R-01, R-35.

### T-02 — Gestor vendo projeto que não é dele

- **Descrição:** um gestor consulta ou altera um projeto fora da sua
  carteira atual.
- **Impacto:** Alto — quebra de confidencialidade comercial entre
  carteiras de gestores distintos.
- **Probabilidade inicial:** Média (é o cenário de acesso indevido mais
  fácil de ocorrer por erro de implementação, não por má-fé).
- **Mitigação prevista no MVP:** `project_assignments` mantém histórico
  apensável com no máximo uma linha `is_current = true` por projeto
  (`uq_project_assignments_one_current_per_project`, adicionado nesta
  sessão); `projects.current_manager_id` aponta o responsável atual. RLS
  da Sessão 3 deve restringir `SELECT`/`UPDATE` de `projects` ao gestor
  cujo `manager_profiles.user_id` corresponde ao usuário autenticado e
  que tem uma atribuição `is_current` para aquele projeto.
- **O que deve ser testado depois:** gestor A não consegue ler/alterar
  projeto atribuído a gestor B; gestor recém-transferido perde acesso ao
  projeto antigo assim que a transferência é registrada.
- **Status (Sessão 3):** mitigado por política —
  `current_user_can_access_project()` só libera um projeto para
  proprietário/administrador ou para quem tem uma linha `is_current`
  em `project_assignments` apontando para ele; a política de `SELECT`/
  `UPDATE` de `projects` usa exatamente essa função (`docs/RLS.md`
  seção 2-3). Teste de comportamento real fica para quando houver
  Postgres conectado.
- **Risco relacionado:** `docs/RISKS.md` R-01.

### T-03 — Vendedor alterando dados que não deveria

- **Descrição:** o papel Vendedor (responsável por cadastro inicial de
  cliente/decisor) consegue alterar dados fora do seu escopo — ex.:
  mudar o estágio operacional de um projeto, reatribuir um gestor, ou
  editar dados de auditoria.
- **Impacto:** Médio-Alto — dados operacionais alterados por quem não
  tem autoridade de negócio para isso, sem ser necessariamente má-fé.
- **Probabilidade inicial:** Média — sem RLS por papel, qualquer usuário
  autenticado teria acesso de escrita irrestrito hoje.
- **Mitigação prevista no MVP:** papéis já modelados como N-para-N
  (`user_roles`), permitindo políticas RLS diferentes por papel na
  Sessão 3; o vendedor deve ter `INSERT`/`UPDATE` limitado a
  `companies`/`decision_makers`/criação inicial de `projects`, sem
  `UPDATE` em `stage`, `health`, `current_manager_id` ou em qualquer
  tabela de auditoria/atribuição.
- **O que deve ser testado depois:** tentativa de um usuário só com
  papel `salesperson` de alterar `projects.stage` ou
  `project_assignments` é negada.
- **Status (Sessão 3):** mitigado por política + trigger — vendedor
  ganha `INSERT`/`UPDATE` em `companies`/`decision_makers`/`projects`
  (projeto ainda em `draft`), mas o trigger
  `trg_projects_restrict_salesperson_fields` rejeita qualquer alteração
  de `stage`, `health` ou `current_manager_id` que não venha do gestor
  atribuído ou de um administrador — RLS filtra linha, o trigger fecha
  a lacuna de coluna que RLS sozinha não cobre (`docs/RLS.md` seção 3).
  `project_assignments` continua sem `INSERT`/`UPDATE`/`DELETE` para
  vendedor em nenhuma hipótese.
- **Risco relacionado:** nenhum risco dedicado em `docs/RISKS.md` —
  ameaça nova identificada nesta revisão.

### T-04 — Rosa com poder alto demais sem auditoria

- **Descrição:** a conta Rosa (assistente do Proprietário, acesso
  administrativo total) executa uma ação sensível sem deixar rastro
  auditável.
- **Impacto:** Alto — poder administrativo não verificável é o oposto do
  que `docs/DOMAIN.md` seção 5.12 exige.
- **Probabilidade inicial:** Média se a auditoria não for obrigatória a
  nível de aplicação (o banco por si só não obriga que toda ação de Rosa
  gere um evento — ele só impede que o evento, uma vez criado, seja
  apagado ou alterado).
- **Mitigação prevista no MVP:** `audit_logs` já é append-only por
  trigger (`trg_audit_logs_no_update`, `trg_audit_logs_no_delete`) desde
  a Sessão 1 — nenhuma interface operacional comum apaga ou reescreve um
  evento já gravado. O que falta (Sessão 3/Dia 3): a camada de aplicação
  **obrigar** a gravação do evento antes de qualquer efeito da ação de
  Rosa (não é algo que uma constraint de banco consiga garantir sozinha
  para uma ação arbitrária).
  - Como o acesso administrativo da Rosa é uma exceção real e
    esperada, deliberadamente não deve implementar isso como
    exceção hardcoded na aplicação; deve ser um papel (`owner`/
    `administrator`) com política RLS própria, testável como as
    demais.
- **O que deve ser testado depois:** toda ação administrativa simulada
  (atribuição, transferência, alteração de papel) só é aceita se
  acompanhada de um evento de auditoria correspondente na mesma
  transação.
- **Status (Sessão 3):** parcialmente mitigado — `audit_logs` ganhou
  política de `INSERT` que impede forjar `actor_user_id` de outra
  pessoa, e continua sem política alguma de `UPDATE`/`DELETE` (os
  triggers da Sessão 1 já bloqueiam isso incondicionalmente, para
  qualquer papel, inclusive Proprietário/Rosa). O que ainda falta —
  obrigar a gravação do evento antes/junto do efeito de toda ação
  administrativa — continua sendo responsabilidade da camada de
  aplicação (Dia 3+), não algo que RLS resolva sozinha (`docs/RLS.md`
  seção 4).
- **Status (Dia 5, Sessão 2):** mais mitigado — a alternativa de
  `actor_user_id is null`, que qualquer usuário comum conseguia usar
  para simular um evento "de sistema", foi removida da política de
  `INSERT` (`docs/RLS.md` seção 12.3): todo evento inserido por esse
  caminho agora exige ator real. A única exceção com ator
  potencialmente nulo é um caminho interno estreito e novo (mudança de
  papel `owner`, seção 12.4), não um endpoint genérico. A obrigatoriedade
  de toda ação administrativa sensível gravar um evento continua
  pendente da camada de aplicação — inalterado.
- **Risco relacionado:** `docs/RISKS.md` R-03.

### T-05 — Apagamento indevido de histórico

- **Descrição:** um registro de histórico (atribuição/transferência de
  projeto, evento de auditoria) é apagado ou reescrito, destruindo a
  trilha que deveria ser permanente.
- **Impacto:** Alto — quebra a garantia de rastreabilidade que sustenta
  toda a seção 5.12 de `docs/DOMAIN.md`.
- **Probabilidade inicial:** Baixa a partir desta sessão (ver
  mitigação), mas era **real e não coberta** antes desta revisão —
  `project_assignments` não tinha proteção alguma contra `UPDATE`/
  `DELETE` até agora.
- **Mitigação prevista no MVP:** `audit_logs` já era append-only desde a
  Sessão 1. Nesta sessão, `project_assignments` ganhou a mesma proteção:
  `trg_project_assignments_no_delete` bloqueia qualquer `DELETE`, e
  `trg_project_assignments_append_only` permite apenas o `UPDATE`
  esperado (fechar uma atribuição via `unassigned_at`/`is_current`),
  rejeitando qualquer tentativa de reescrever `project_id`, `manager_id`,
  `assigned_by`, `assigned_at` ou `reason` de uma linha já existente.
- **O que deve ser testado depois:** tentativa de `DELETE` em
  `project_assignments`/`audit_logs` falha; tentativa de `UPDATE` que
  altere um campo além de `unassigned_at`/`is_current` em
  `project_assignments` falha; o `UPDATE` legítimo de fechamento
  continua funcionando.
- **Risco relacionado:** `docs/RISKS.md` R-03, R-26, R-32.

### T-06 — Alteração indevida de códigos imutáveis

- **Descrição:** o código de gestor (3 dígitos) ou de projeto (5
  dígitos) de um registro existente é alterado, quebrando a garantia de
  imutabilidade exigida pelo domínio.
- **Impacto:** Alto — o código é a identidade pública e permanente de
  gestor/projeto; alterá-lo invalida referências externas e histórico.
- **Probabilidade inicial:** Baixa — protegido por trigger desde a
  Sessão 1.
- **Mitigação prevista no MVP:** `trg_manager_profiles_immutable_code` e
  `trg_projects_immutable_code` (função `prevent_code_update()`)
  rejeitam qualquer `UPDATE` que altere `manager_code`/`project_code`.
  Formato também é reforçado por `CHECK` (`^[0-9]{3}$`/`^[0-9]{5}$`) além
  do `UNIQUE`.
- **O que deve ser testado depois:** tentativa de `UPDATE` alterando
  `manager_code`/`project_code` falha, inclusive quando feita por um
  papel com privilégio administrativo — a imutabilidade não deve ter
  exceção, nem para o Proprietário/Rosa.
- **Risco relacionado:** nenhum risco dedicado — coberto pelas
  invariantes de `docs/DOMAIN.md` seção 8; ver `tests/schema.test.ts`.

### T-07 — Seed com dado sensível

- **Descrição:** o arquivo de seed local (`supabase/seed.sql`) passa a
  conter, por engano, uma senha, token, chave de API ou dado pessoal de
  cliente/decisor real.
- **Impacto:** Crítico se acontecer — segredo versionado em texto plano
  no repositório é irreversível sem rotação de credencial.
- **Probabilidade inicial:** Baixa (revisado nesta sessão, sem nenhum
  segredo encontrado), mas é um erro fácil de introduzir em uma edição
  futura sem revisão.
- **Mitigação prevista no MVP:** `supabase/seed.sql` revisado nesta
  sessão — contém apenas a organização QCM Digital, os cinco papéis do
  sistema e Caio Lyra como usuário/gestor `001`, com um e-mail já
  documentado como dado de ambiente (não uma credencial). Nenhuma senha,
  token ou chave. `tests/schema.test.ts` ganhou um teste estático que
  varre o seed em busca de padrões óbvios de segredo (`password`,
  `secret`, `token`, `api_key`, blocos `-----BEGIN`).
- **O que deve ser testado depois:** o mesmo teste estático deve
  continuar rodando em toda sessão que editar o seed; regra de revisão
  manual antes de qualquer commit que toque `supabase/seed.sql`.
- **Risco relacionado:** `docs/RISKS.md` R-06.

### T-08 — Prompt ou IA recebendo segredo, senha ou dado que não precisa

- **Descrição:** quando a camada de IA existir (Dia 8+), um prompt
  construído a partir de dados do banco inclui, sem necessidade,
  credenciais, tokens ou dados pessoais sensíveis (ex.: todo o
  `previous_value`/`new_value` de um `audit_logs` que por acaso contém
  um segredo de integração).
- **Impacto:** Alto — segredo exposto a um provedor de IA externo não é
  recuperável (mesmo com zero-retention, o dano de exposição já ocorreu).
- **Probabilidade inicial:** Baixa hoje (nenhuma IA integrada ainda), mas
  é uma ameaça que precisa de uma regra de design antes do Dia 8, não
  depois.
- **Mitigação prevista no MVP:** nenhuma tabela desta migration guarda
  segredo (nenhuma coluna de senha/token/chave existe hoje). Regra a
  aplicar a partir do Dia 8: nenhum builder de contexto de prompt deve
  serializar `audit_logs.previous_value`/`new_value` ou qualquer coluna
  de uma futura tabela de credenciais diretamente — sempre por
  allow-list de campos, nunca por serialização genérica de linha.
- **O que deve ser testado depois:** teste de que o builder de contexto
  da IA (quando existir) nunca inclui nomes de coluna de uma lista de
  bloqueio (senha, token, secret, key, credential) no prompt final.
- **Risco relacionado:** `docs/RISKS.md` R-06, R-07.

### T-09 — Conversas corporativas confundidas com conversas pessoais

- **Descrição:** um funcionário trata uma conversa com sua assistente
  virtual dentro da AV como um espaço pessoal/privado, quando ela é, por
  definição, um registro corporativo visível à Rosa.
- **Impacto:** Médio-Alto — expectativa de privacidade violada, mesmo
  que o comportamento do sistema esteja correto conforme decidido em
  `docs/DOMAIN.md` seção 5.12.
- **Probabilidade inicial:** Média — é mais um risco de expectativa/UX
  do que de falha técnica, mas a modelagem de dados precisa deixar o
  escopo explícito.
- **Mitigação prevista no MVP:** nenhuma tabela de conversas existe
  ainda (chega no Dia 9). Regra de design já registrada para quando
  existir: toda conversa é corporativa por padrão, sem um estado "modo
  privado"; a interface deve informar isso de forma explícita antes do
  primeiro uso (decisão já tomada na Sessão 3 do Dia 1, ver
  `DECISIONS.md`).
- **O que deve ser testado depois:** quando a tabela de conversas for
  criada, teste garantindo que toda linha é visível a Rosa/Proprietário
  por padrão e que arquivar (não apagar) é a única ação destrutiva
  disponível a um funcionário comum.
- **Risco relacionado:** `docs/RISKS.md` R-02, R-04.

### T-10 — Upload futuro de planilhas com dados sensíveis

- **Descrição:** a planilha semanal do Meta Ads (Dia 15) contém, além
  das métricas esperadas, dados sensíveis não previstos (ex.: nomes de
  clientes finais, números de telefone) por vir de uma exportação mais
  ampla do que o necessário.
- **Impacto:** Médio — dado pessoal de terceiros armazenado sem
  finalidade declarada.
- **Probabilidade inicial:** Média — exportações de plataformas de
  anúncio frequentemente incluem mais colunas do que o estritamente
  necessário.
- **Mitigação prevista no MVP:** nenhuma tabela de planilha/métrica
  bruta existe ainda. Regra de design a aplicar no Dia 15: validar e
  normalizar apenas os campos esperados (contrato de formato mínimo,
  já previsto em `docs/RISKS.md` R-15); nunca persistir a planilha bruta
  além do necessário para o trimestre operacional (ver
  `docs/RETENTION.md`).
- **O que deve ser testado depois:** parser rejeita/ignora colunas fora
  do contrato esperado em vez de persistir tudo às cegas.
- **Risco relacionado:** `docs/RISKS.md` R-15, R-05.

### T-11 — Transcrições de reunião contendo dados delicados

- **Descrição:** a transcrição de uma reunião (Dia 10) registra
  informações sensíveis — financeiras, pessoais, ou de um conflito com o
  cliente (ver `docs/RISKS.md` R-18) — sem controle de visibilidade
  diferenciado.
- **Impacto:** Médio-Alto — exposição de conteúdo delicado a quem não
  precisa dele para o trabalho.
- **Probabilidade inicial:** Média — é o tipo de dado mais propenso a
  conter algo sensível não antecipado, por vir de fala livre.
- **Mitigação prevista no MVP:** nenhuma tabela de reunião/transcrição
  existe ainda. Regra de design a aplicar no Dia 10: transcrição
  associada ao projeto (visível a quem tem acesso ao projeto, mais
  Rosa/Proprietário) e não pública a toda a organização; sinalização de
  sensibilidade (`docs/RISKS.md` R-18) deve ser um campo explícito, não
  inferido silenciosamente.
- **O que deve ser testado depois:** isolamento de leitura de
  transcrição segue o mesmo escopo de projeto que os demais dados do
  projeto.
- **Risco relacionado:** `docs/RISKS.md` R-17, R-18.

### T-12 — Webhooks futuros do Cremona recebendo payload falso ou duplicado

- **Descrição:** o endpoint de webhook de leads (Dia 5) recebe um evento
  duplicado (reenvio) ou forjado (não originado da landing page real).
- **Impacto:** Médio — lead duplicado no funil comercial, ou dado falso
  poluindo o cadastro inicial de cliente.
- **Probabilidade inicial:** Alta para duplicação (comportamento padrão
  de provedores de webhook, entrega at-least-once); baixa a média para
  forjamento, dependendo do mecanismo de assinatura escolhido no Dia 5.
- **Mitigação prevista no MVP:** nenhuma tabela de webhook/lead existe
  ainda. Regra de design a aplicar no Dia 5: chave de idempotência por
  evento (`docs/TESTING.md` seção Idempotência,
  `docs/TRACEABILITY.md` REQ-INT-02) e validação de assinatura/origem
  antes de qualquer gravação.
- **O que deve ser testado depois:** reenvio do mesmo webhook não cria
  um segundo registro; payload sem assinatura válida é rejeitado e
  registrado como falha, não como lead válido.
- **Risco relacionado:** `docs/RISKS.md` R-13, R-11.

### T-13 — Integrações futuras com Trello/Drive criando divergência entre sistemas

- **Descrição:** o mesmo dado (ex.: estágio de uma tarefa) diverge entre
  a AV e sua projeção externa (Trello, Drive) por atraso de sincronização
  ou edição direta no sistema externo.
- **Impacto:** Médio — decisão tomada com base em dado desatualizado em
  um dos dois lados.
- **Probabilidade inicial:** Média — inerente a qualquer sistema com
  projeções externas assíncronas.
- **Mitigação prevista no MVP:** princípio já registrado em
  `ARCHITECTURE.md` ("AV como fonte central da verdade") — todo conflito
  se resolve a favor do banco da AV. Nenhuma tabela de projeção externa
  existe ainda; quando existir, deve carregar um campo de
  origem/sincronização (já recomendado em `DATA_MODEL.md`, seção
  "Observações de modelagem para o Dia 2").
- **O que deve ser testado depois:** teste de reconciliação corrigindo
  uma divergência simulada a favor da AV.
- **Risco relacionado:** `docs/RISKS.md` R-35, R-14.

### T-14 — Erro humano em ações críticas sem confirmação

- **Descrição:** um gestor ou o Proprietário executa uma ação crítica
  (transferência de projeto, exclusão/condensação de memória, aumento de
  verba) sem uma etapa de confirmação clara, por erro de clique ou
  automação apressada.
- **Impacto:** Alto — ações administrativas sensíveis são difíceis de
  reverter sem deixar rastro de "correção", mesmo com auditoria.
- **Probabilidade inicial:** Média — é o tipo de erro mais comum em
  qualquer interface administrativa, independente de má-fé.
- **Mitigação prevista no MVP:** `audit_logs.justification` já existe
  para registrar a justificativa quando uma ação exigir exceção (Sessão
  1). A exigência de confirmação explícita antes de qualquer ação
  sensível é regra transversal já decidida em `docs/DOMAIN.md` seção
  5.10 — falta apenas a interface (fora de escopo desta sessão, que não
  implementa UI).
- **O que deve ser testado depois:** quando a UI existir, teste de que
  toda ação da lista da seção 5.10 exige uma confirmação explícita antes
  do efeito, e que o evento de auditoria é gravado antes/junto do efeito,
  nunca depois.
- **Risco relacionado:** `docs/RISKS.md` R-30, R-23.

---

## Ameaças adicionais encontradas nesta revisão

Não estavam na lista original da sessão, mas surgiram da leitura linha a
linha do schema físico.

### T-15 — Divergência de `organization_id` entre um registro e a entidade que ele referencia

- **Descrição:** nada no schema impede, por exemplo, que
  `manager_profiles.organization_id` seja diferente do
  `organization_id` do `app_users` referenciado por `user_id` — ou que
  `projects.organization_id` divirja do `organization_id` de
  `companies.company_id`. Hoje isso é inofensivo porque só existe uma
  organização (a inserção manual seria necessária para causar o
  problema), mas deixa de ser inofensivo assim que houver uma segunda
  organização.
- **Impacto:** Alto — se ocorrer, é exatamente o tipo de inconsistência
  que uma política de RLS por `organization_id` **não detectaria**: a
  política filtraria corretamente pelo `organization_id` do próprio
  registro, mesmo que ele esteja "errado" em relação à entidade pai.
- **Probabilidade inicial:** Baixa nesta fase (não há caminho de
  aplicação que permita esse erro ainda, pois não há aplicação
  consumindo o schema); passa a depender inteiramente da disciplina da
  camada de aplicação que for escrita a partir do Dia 3.
- **Mitigação prevista no MVP:** documentada aqui em vez de corrigida
  por trigger nesta sessão — uma trigger de consistência cross-tabela
  para toda tabela filha seria uma mudança maior do que o escopo desta
  revisão permite ("não fazer refatoração grande fora do escopo"). Fica
  como requisito explícito para a Sessão 3: a camada de aplicação (ou
  RLS com `WITH CHECK`) deve validar que `organization_id` de um
  registro novo/alterado sempre bate com o da entidade pai antes de
  aceitar a escrita.
- **O que deve ser testado depois:** teste de integração tentando criar
  um `manager_profiles`/`projects` com `organization_id` diferente do
  da entidade referenciada é rejeitado, uma vez que a Sessão 3 implemente
  a validação.
- **Risco relacionado:** `docs/RISKS.md` R-01 (nova nuance específica de
  banco, não coberta pelo risco original).

### T-16 — `current_manager_id`/`decision_maker_id` opcionais apesar da invariante "todo projeto tem gestor/decisor"

- **Descrição:** `docs/DOMAIN.md` seção 8 declara que "um projeto tem
  sempre um único gestor responsável em um dado instante", mas
  `projects.current_manager_id` é uma coluna opcional
  (`references manager_profiles (id)`, sem `not null`) — o mesmo vale
  para `decision_maker_id` em relação ao decisor do cliente.
- **Impacto:** Médio — um projeto pode existir temporariamente "sem
  dono" no banco, contrariando a invariante declarada, sem que nenhuma
  constraint acuse o problema.
- **Probabilidade inicial:** Baixa hoje (nenhuma aplicação escreve nesta
  tabela ainda), mas é uma decisão de modelagem em aberto, não um
  detalhe de implementação.
- **Decisão tomada (Dia 5, Sessão 3):** `current_manager_id` permanece
  opcional — a segunda opção listada acima. Um projeto é criado sem
  gestor (`stage = 'draft'`, `current_manager_id = null`) por
  `public.create_client_project`; a atribuição é um passo separado e
  explícito por `public.transfer_project_manager`, restrito a
  Proprietário/Administrador (mesma regra de
  `project_assignments_insert_owner_or_admin`). Isso combina com o
  desenho já existente de `project_assignments` (histórico apensável,
  Dia 2 Sessão 1) e com o Fluxo 17 (`docs/FLOWS.md`): o cadastro inicial é
  feito pelo vendedor, o repasse à operação (com gestor) é uma decisão
  humana posterior, nunca automática. `decision_maker_id` também
  permanece opcional no schema, mas `create_client_project` sempre o
  preenche no fluxo "novo cliente" (não há caminho de criação que deixe
  esse campo nulo nesta sessão).
- **O que ficou testado:** `/app/carteira` mostra explicitamente uma
  seção "Projetos sem gestor" para Proprietário/Administrador — o estado
  "sem dono" não é escondido nem tratado como erro, é uma situação normal
  e visível até que alguém o atribua.
- **Risco relacionado:** nenhum risco dedicado em `docs/RISKS.md` —
  ameaça identificada no Dia 5, Sessão 2, resolvida no Dia 5, Sessão 3.

### T-17 — Matriz de permissões da aplicação divergindo da RLS (Dia 3, Sessão 2)

- **Descrição:** a matriz de permissões em código
  (`src/lib/permissions/`) concede, por engano, uma permissão que a
  política de RLS correspondente negaria — por exemplo, se uma sessão
  futura adicionar `projects.transfer` à lista de um gestor sem
  perceber que `project_assignments_insert_owner_or_admin`/
  `project_assignments_update_owner_or_admin` continuam restritas a
  Proprietário/Administrador. A interface mostraria um botão que a
  chamada ao banco rejeitaria — um bug de UX, não uma falha de
  segurança, porque a RLS ainda barra a escrita real.
- **Impacto:** Baixo a médio — a pior consequência é uma ação que
  parece disponível na interface e falha ao ser executada (erro do
  Postgres repassado à aplicação), nunca um dado sendo exposto ou
  alterado indevidamente, porque a RLS (T-01 a T-03) continua sendo a
  barreira real.
- **Probabilidade inicial:** Média ao longo do tempo — é o tipo de
  drift natural entre duas camadas mantidas por pessoas/sessões
  diferentes, se nenhuma delas checar a outra antes de conceder uma
  permissão nova.
- **Mitigação prevista no MVP:** regra explícita registrada em
  `docs/RLS.md` seção 9 e `docs/PERMISSIONS.md` seção 1 — "a matriz de
  permissões pode ser igual ou mais restritiva que a RLS, nunca mais
  permissiva"; `RUNBOOK.md` orienta conferir a política de RLS da
  tabela envolvida antes de conceder uma permissão nova a um papel.
  Não há verificação automática cruzando os dois lados nesta sessão.
- **O que deve ser testado depois:** um teste de integração real (Dia
  3+, quando houver Postgres conectado) que, para cada permissão
  concedida a um papel na matriz de aplicação, confirme que a política
  de RLS correspondente também permitiria a operação — hoje só a
  disciplina de revisão manual (`RUNBOOK.md`) previne o drift.
- **Status (Dia 3, Sessão 3):** parcialmente mitigado — os pontos onde
  a matriz é conhecidamente mais estrita que a RLS agora estão
  explicitamente testados (`tests/access-scenarios.test.ts`, ex.:
  "gestor nunca recebe `projects.view.all`"), o que reduz a chance de
  alguém remover essa restrição sem perceber. Isso ainda não é a
  verificação automática cruzando cada permissão contra a policy SQL
  correspondente descrita acima — essa continua pendente para quando
  houver Postgres conectado.
- **Risco relacionado:** nenhum risco dedicado em `docs/RISKS.md` —
  ameaça nova identificada nesta sessão.

---

## Ameaças da conexão OAuth com o Google Workspace (Dia 7, Sessão 1)

### T-18 — Vazamento de credencial OAuth do Google (client secret, chave de criptografia, refresh token, log)

- **Descrição:** exposição de `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_ENCRYPTION_KEY`
  ou um refresh token — em commit, log, print, resposta de API ou chat —
  permitiria a um atacante trocar tokens em nome da AV ou decifrar
  credenciais já armazenadas.
- **Impacto:** Alto — acesso ao Drive/Forms com o escopo `drive.file` da
  conta conectada até a revogação manual.
- **Probabilidade inicial:** Baixa, se a disciplina de `.env.local` for
  seguida; Alta se algum código futuro logar um erro bruto do Google.
- **Mitigação prevista no MVP:** `GoogleApiError`/`TrelloApiError` nunca
  carregam o corpo bruto da resposta; nenhuma função em
  `src/server/google/*` loga `console.*`; a UI nunca renderiza token,
  segredo, IV, auth tag ou valor de variável de ambiente
  (`tests/google-app-layer.test.ts`); o refresh token é limpo da variável
  local logo após o uso (`connection.ts`); `.env.example` só documenta
  categorias vazias.
- **O que deve ser testado depois:** varredura de segredo em CI (regex
  sobre diffs) antes de cada push, quando essa automação existir.
- **Status:** mitigado por disciplina de código e teste estático; sem
  varredura automática de CI ainda.

### T-19 — CSRF via `state`, sequestro de redirect URI e phishing de consentimento

- **Descrição:** um atacante induz a vítima a completar um fluxo OAuth
  forjado (CSRF sem `state`), registra um `redirect_uri` extra para
  interceptar o código de autorização, ou cria uma tela de consentimento
  do Google visualmente parecida para roubar credenciais da conta Google
  da vítima (fora do controle da AV).
- **Impacto:** Alto — código de autorização interceptado poderia ser
  trocado por um refresh token de uma conta não autorizada.
- **Probabilidade inicial:** Baixa — exige múltiplos controles falhando ao
  mesmo tempo.
- **Mitigação prevista no MVP:** `state` aleatório de 32 bytes + PKCE S256
  (`src/server/google/state.ts`), cookie `HttpOnly`/`SameSite=Lax`/
  `Secure` fora de dev, TTL de 600s, comparação exata de `state` antes de
  qualquer troca de código, validação de que a sessão atual (usuário +
  organização) confere com quem iniciou o fluxo (`session_mismatch`);
  `GOOGLE_REDIRECT_URI` é uma variável configurada explicitamente, nunca
  derivada do host da requisição; o Google exige correspondência exata do
  `redirect_uri` registrado no Cloud Console. Phishing da própria tela do
  Google está fora do controle da AV — mitigação é orientar Caio a só
  autorizar a partir do fluxo iniciado pela própria tela
  `/app/configuracoes/google`.
- **O que deve ser testado depois:** nenhum item pendente identificado
  além de manutenção da disciplina acima.
- **Status:** mitigado.

### T-20 — Escopo excessivo concedido ou conta Google errada conectada

- **Descrição:** o Google concede um escopo mais amplo do que o
  solicitado (erro de configuração do consent screen, ou um usuário
  autoriza por engano com uma conta diferente da esperada).
- **Impacto:** Médio a alto — um escopo mais amplo do que `drive.file`
  ampliaria o que a AV pode acessar sem que ninguém tenha decidido isso
  explicitamente; a conta errada quebraria a premissa de que Caio é o
  dono do conteúdo.
- **Probabilidade inicial:** Baixa.
- **Mitigação prevista no MVP:** `checkGrantedScopes` rejeita qualquer
  escopo além de `drive.file`, tanto na conexão inicial quanto em cada
  verificação (`unexpected_scope`); a identidade confirmada por
  `about.get` é comparada contra a conta já registrada
  (`identity_mismatch`) nas verificações seguintes; o checklist manual
  (seção 12, "Manual real validation") exige confirmar a conta e o escopo
  exibido antes de autorizar.
- **O que deve ser testado depois:** nenhum item pendente.
- **Status:** mitigado.

### T-21 — Concessão revogada/expirada e conexões ativas duplicadas

- **Descrição:** o Google revoga o grant do lado dele (usuário revoga
  manualmente, política de segurança do Google expira o token) sem a AV
  saber; ou um bug de aplicação tenta criar uma segunda conexão ativa
  para a mesma organização.
- **Impacto:** Médio — uma credencial revogada não detectada levaria a
  falhas silenciosas em operações futuras de Drive/Forms; duas conexões
  ativas criariam ambiguidade sobre qual credencial é a real.
- **Probabilidade inicial:** Média para revogação (fora do controle da
  AV); baixa para duplicação (protegida por constraint).
- **Mitigação prevista no MVP:** `record_google_verification` mapeia
  `invalid_grant` do Google para o estado seguro `needs_reauth`, exibido
  na UI; `uq_google_connections_active_per_org` (índice único parcial)
  impede duas linhas `status <> 'disconnected'` para a mesma organização
  no banco, testado contra o Postgres remoto real (`npm run verify:rls`).
- **O que deve ser testado depois:** nenhum item pendente.
- **Status:** mitigado.

### T-22 — Acesso cross-organização à credencial e administrador comprometido

- **Descrição:** um owner de outra organização tenta ler/gerenciar a
  conexão Google de uma organização alheia; ou a conta de um
  administrador é comprometida e tenta usar `google.view` para alcançar o
  envelope cifrado (que `google.view` nunca concede).
- **Impacto:** Alto se bem-sucedido — vazamento de credencial entre
  organizações ou escalonamento de administrador para acesso de owner.
- **Probabilidade inicial:** Baixa — exige múltiplas camadas falhando.
- **Mitigação prevista no MVP:** toda função privilegiada
  (`private.get_google_credential_envelope` e as demais) revalida owner +
  `organization_id` por conta própria, nunca confiando no chamador;
  `google.manage` nunca é concedido a `administrator` (única exceção
  deliberada à regra geral da matriz, `src/lib/permissions/matrix.ts`).
  Validado contra o Postgres remoto real: owner de outra organização
  rejeitado em SELECT, INSERT, leitura do envelope e todos os RPCs de
  gestão; administrator rejeitado ao tentar ler o envelope cifrado mesmo
  tendo `google.view` (`npm run verify:rls`, 34 asserções novas).
- **O que deve ser testado depois:** nenhum item pendente.
- **Status:** mitigado e validado contra o banco real.

### T-23 — Desconexão insegura (acidental, sem confirmação, ou que apaga histórico)

- **Descrição:** um clique acidental desconecta a integração sem intenção;
  ou uma implementação futura apaga a linha de metadados/auditoria em vez
  de só marcar como desconectada.
- **Impacto:** Médio — perda de acesso operacional (recuperável
  reconectando) versus perda de histórico auditável (não recuperável).
- **Probabilidade inicial:** Baixa.
- **Mitigação prevista no MVP:** caixa de confirmação explícita obrigatória
  no formulário de desconexão (`required`, testado em
  `tests/google-app-layer.test.ts`); `disconnect_google_connection` nunca
  executa `DELETE` em `google_connections`, só `UPDATE status =
'disconnected'`; o histórico de `audit_logs` permanece imutável
  (triggers append-only desde o Dia 2).
- **O que deve ser testado depois:** nenhum item pendente.
- **Status:** mitigado.

### T-24 — Conteúdo do Google entrando em prompt de IA sem necessidade

- **Descrição:** uma sessão futura de IA (Dia 8+) passa conteúdo de
  arquivo/formulário do Drive/Forms para um prompt de modelo sem que isso
  seja necessário para a tarefa, ampliando a superfície de dado sensível
  exposta a um provedor externo de IA.
- **Impacto:** Médio a alto, dependendo do conteúdo do arquivo/formulário
  em questão — dado de cliente poderia chegar a um provedor de IA sem
  necessidade.
- **Probabilidade inicial:** Não aplicável ainda — nenhuma camada de IA
  existe nesta sessão.
- **Mitigação prevista no MVP:** nenhuma implementação de IA existe
  nesta sessão; registrado aqui como lembrete para quando a camada de IA
  (Dia 8+) e a leitura real de conteúdo do Drive/Forms (Dia 7+
  operacional) existirem ao mesmo tempo — a regra geral já registrada em
  `docs/PERMISSIONS.md` seção 7 ("a IA só pode falar sobre o que aquele
  papel já poderia ver/fazer") deve se aplicar também a conteúdo do
  Google, minimizando o que entra no prompt ao estritamente necessário.
- **O que deve ser testado depois:** quando a camada de IA existir, um
  teste que confirme que o prompt nunca inclui conteúdo de arquivo/
  formulário além do estritamente necessário para a tarefa pedida.
- **Status:** identificado preventivamente, não mitigável ainda (não há
  o que mitigar sem a funcionalidade existir).

---

## Ameaças do provisionamento de pastas no Google Drive (Dia 7, Sessão 2)

### T-25 — Conta Google errada, árvore duplicada ou colisão de nome

- **Descrição:** a conexão aponta para a conta Google errada; um bug faz
  o provisionamento criar uma segunda árvore para o mesmo projeto; ou uma
  pasta manual com o mesmo nome esperado é confundida com a pasta
  gerenciada pela AV.
- **Impacto:** Médio — confusão operacional, arquivos no lugar errado;
  nunca vazamento de dado de outra organização (isolado por RLS).
- **Probabilidade inicial:** Baixa.
- **Mitigação prevista no MVP:** identidade da conta confirmada por
  `about.get` na conexão (Dia 7, Sessão 1); nome **nunca** é usado como
  identidade de pasta — só `external_folder_id` + `application_marker`
  opaco; índices únicos parciais (`uq_google_drive_folders_root_per_connection`/
  `..._project_root_per_project`/`..._subfolder_per_project_kind`)
  impedem duas linhas ativas para a mesma vaga lógica no banco; uma pasta
  manual com o mesmo nome nunca é adotada (o marcador nunca confere).
- **O que deve ser testado depois:** nenhum item pendente.
- **Status:** mitigado.

### T-26 — Adulteração de marcador, ID externo desatualizado ou ambiguidade de rede

- **Descrição:** o `application_marker`/`external_folder_id` gravado
  diverge do real (edição manual do banco, bug); ou uma falha de rede
  durante `files.create` deixa o resultado real ambíguo (pode ou não ter
  criado a pasta no Google).
- **Impacto:** Médio — na pior hipótese, uma pasta duplicada seria criada
  sem a proteção correta.
- **Probabilidade inicial:** Baixa para adulteração (exige acesso direto
  ao banco, já protegido por RLS); média para ambiguidade de rede (falha
  transitória comum).
- **Mitigação prevista no MVP:** toda finalização revalida ID, `mimeType`,
  pai e marcador (`verifyCreatedFolder`) antes de marcar `active`; uma
  falha ambígua nunca cria uma segunda pasta — sempre verifica pelo ID
  pré-gerado, depois por marcador, antes de desistir
  (`recoverAmbiguousCreate`, `src/server/google/driveProvisioning.ts`);
  um marcador duplicado encontrado na busca vira `ambiguous`, nunca
  resolvido automaticamente.
- **O que deve ser testado depois:** nenhum item pendente — coberto por
  `tests/google-drive-app-layer.test.ts` e validação real (seção
  "Repetir o provisionamento" do relatório final).
- **Status:** mitigado.

### T-27 — Pasta movida, renomeada ou apagada manualmente no Drive real

- **Descrição:** alguém com acesso à conta Google move, renomeia ou
  apaga/envia para a lixeira uma pasta que a AV está gerenciando, fora do
  controle da AV.
- **Impacto:** Baixo a médio — a AV detecta a divergência (`drift_detected`/
  `missing`), mas não corrige sozinha; o dado real da AV (banco) nunca é
  afetado.
- **Probabilidade inicial:** Média ao longo do tempo — Drive continua
  editável diretamente por quem tem acesso à conta.
- **Mitigação prevista no MVP:** `checkFolderDrift`
  (`src/server/google/driveDrift.ts`) compara nome/pai/`mimeType`/
  marcador/`trashed` contra o estado real a cada verificação
  (`npm run verify:drive`, botão "Verificar árvore") e registra o
  resultado — nunca renomeia, move, restaura ou recria automaticamente.
- **O que deve ser testado depois:** um fluxo de recuperação explícito
  (recriar pasta ausente, adotar pasta renomeada) fica para uma sessão
  futura, fora de escopo aqui.
- **Status:** detectado, correção manual por decisão (não uma lacuna —
  é o comportamento pedido explicitamente pela sessão).

### T-28 — Exposição herdada de compartilhamento

- **Descrição:** a documentação oficial do Drive confirma que permissões
  de uma pasta propagam para os filhos — uma pasta criada dentro de uma
  hierarquia com compartilhamento amplo herdaria esse acesso, mesmo sem a
  AV nunca chamar a API de Permissions.
- **Impacto:** Médio a alto, dependendo de quem já tinha acesso à raiz
  "Meu Drive" da conta conectada.
- **Probabilidade inicial:** Baixa nesta sessão (conta pessoal de Caio,
  sem compartilhamento amplo conhecido).
- **Mitigação prevista no MVP:** `ignoreDefaultVisibility=true` em toda
  chamada de criação (defesa contra um padrão de visibilidade de
  organização); a AV nunca chama a API de Permissions, nunca compartilha
  proativamente; nenhum link de pasta é mostrado a gestor/vendedor nesta
  sessão (só owner/administrator, e só depois de `active`).
- **O que deve ser testado depois:** quando um modelo de compartilhamento
  real existir (sessão futura), revisar explicitamente o que cada pasta
  herda antes de conceder acesso a mais alguém.
- **Status:** mitigado parcialmente; dependente da configuração real da
  conta Google conectada, fora do controle direto da AV.

### T-29 — Provisionamento parcial (falha no meio da árvore)

- **Descrição:** uma falha ocorre depois de criar algumas pastas da
  árvore (ex.: raiz e coleção ativas, mas a pasta do projeto falha).
- **Impacto:** Baixo — a árvore fica parcialmente provisionada, visível
  como tal na interface, nunca um estado inconsistente escondido.
- **Probabilidade inicial:** Baixa a média (depende da estabilidade da
  rede/API durante o provisionamento).
- **Mitigação prevista no MVP:** cada pasta só é tentada depois que sua
  pasta-mãe está confirmada `active` (`parent_not_ready` bloqueia a
  ordem errada); repetir o provisionamento retoma exatamente de onde
  parou, sem recriar o que já está `active`.
- **O que deve ser testado depois:** nenhum item pendente.
- **Status:** mitigado.

### T-30 — Credencial revogada ou refresh token expirado (Testing, 7 dias)

- **Descrição:** o refresh token da conexão é revogado do lado do Google
  ou expira (comportamento padrão de 7 dias enquanto o app estiver em
  status Testing — ver `docs/RISKS.md` R-39).
- **Impacto:** Baixo — operações de Drive ficam bloqueadas até
  reautorizar; nenhum dado é perdido, nenhuma credencial antiga
  reutilizada indevidamente.
- **Probabilidade inicial:** Alta enquanto o app permanecer em Testing
  (é o comportamento esperado do próprio Google).
- **Mitigação prevista no MVP:** `obtainDriveAccessToken` classifica
  `invalid_grant` como `revoked`, propagado como categoria segura de erro
  na interface; reautorizar (`/app/configuracoes/google`) resolve sem
  perder nenhum mapeamento já provisionado.
- **O que deve ser testado depois:** nenhum item pendente — decisão de
  publicar o app fica com Caio (`docs/RISKS.md` R-39).
- **Status:** mitigado por UX; a causa raiz (status Testing) é uma
  decisão de produto pendente, não um bug.

### T-31 — Acesso cross-organização a mapeamento de pasta, vazamento de ID ou mutação indevida de administrador

- **Descrição:** um owner de outra organização tenta ler/gerenciar
  mapeamentos de pasta de uma organização alheia; um ID de pasta do Drive
  vaza para fora do escopo esperado; ou um administrador tenta provisionar/
  verificar pastas (ação restrita a `owner`).
- **Impacto:** Alto se bem-sucedido.
- **Probabilidade inicial:** Baixa — exige múltiplas camadas falhando.
- **Mitigação prevista no MVP:** RLS escopada por `organization_id` em
  toda política de `google_drive_folders`; `reserve_google_drive_folder`
  valida explicitamente que a conexão, a pasta-mãe e o projeto
  referenciados pertencem à mesma organização de quem chama — **bug real
  encontrado e corrigido nesta sessão** (a versão inicial só gravava
  `organization_id` do chamador, sem validar a conexão referenciada; ver
  `DECISIONS.md` e `supabase/migrations/20260817182140_fix_drive_folder_reserve_connection_ownership.sql`);
  `google.manage` continua exclusivo de `owner` (mesma exceção deliberada
  do Dia 7, Sessão 1). O link de pasta no Drive só é mostrado a
  owner/administrator da própria organização, nunca a outros papéis.
- **O que deve ser testado depois:** nenhum item pendente — validado
  contra o Postgres remoto real (`npm run verify:rls`, 20 asserções
  novas, incluindo owner de outra organização rejeitado ao referenciar a
  conexão/pasta-mãe/projeto de org1 especificamente).
- **Status:** mitigado e validado contra o banco real.

## Ameaças do provisionamento de formulários do Google Forms (Dia 7, Sessão 3)

### T-32 — Formulário duplicado após criação ambígua, órfão temporário ou colisão de nome

- **Descrição:** uma falha de rede durante `forms.create` deixa o
  resultado real ambíguo (pode ou não ter criado o Form); diferente de
  pastas do Drive, Forms não aceita ID pré-gerado, então não há como
  verificar diretamente por ID — só por busca de marcador
  (`docs/GOOGLE_FORMS.md` seção 5-6). Um Form "órfão" (criado mas nunca
  finalizado, ex.: processo caiu entre `forms.create` e a reserva ser
  atualizada) poderia ficar invisível; um Form manual com o mesmo nome
  esperado poderia ser confundido com o gerenciado pela AV.
- **Impacto:** Médio — confusão operacional, formulário real no lugar
  errado ou duplicado; nunca vazamento entre organizações (isolado por
  RLS).
- **Probabilidade inicial:** Baixa para duplicação real (a reserva é
  gravada **antes** de `forms.create`, então mesmo um processo que cai
  deixa rastro retomável); baixa para colisão de nome (nome nunca é
  identidade).
- **Mitigação prevista no MVP:** nome não é identidade — só
  `external_form_id`/`external_drive_file_id` + `application_marker`
  opaco gravado em `appProperties`; uma criação ambígua nunca dispara um
  segundo `forms.create` — busca por marcador único primeiro
  (`recoverAmbiguousFormCreate`); zero candidatos mantém `ambiguous`
  (retomável); mais de um candidato (marcador duplicado) também vira
  `ambiguous`, nunca resolvido automaticamente nem apaga nenhum dos
  dois; índice único `uq_google_forms_project_kind` (não parcial) impede
  duas linhas ativas para o mesmo projeto no banco.
- **O que deve ser testado depois:** nenhum item pendente — coberto por
  `tests/google-forms-app-layer.test.ts` e, contra o banco real, pelas
  asserções de idempotência de `scripts/rls-persona-check.sql`
  (`docs/RLS.md` seção 19). Validação real completa (repetir
  provisionamento contra o Google real e confirmar o mesmo ID) depende
  da ativação real — ver relatório final da sessão.
- **Status:** mitigado.

### T-33 — Publicação acidental ou coleta de resposta antes da aprovação

- **Descrição:** o Form criado por engano aceita respostas (publicação
  acidental, coleta de e-mail habilitada, pergunta de upload de arquivo
  criada) antes de qualquer decisão de produto/privacidade sobre
  ingestão de resposta.
- **Impacto:** Alto se uma resposta real (potencialmente com dado
  sensível de cliente) fosse coletada sem que a AV tivesse qualquer
  pipeline de ingestão, retenção ou revisão pronto.
- **Probabilidade inicial:** Baixa — nenhum código desta sessão chama
  `setPublishSettings`, define `emailCollectionType`, ou cria
  `fileUploadQuestion`.
- **Mitigação prevista no MVP:** `forms.create` sempre usa
  `unpublished=true` (`tests/google-forms-scope-boundary.test.ts`
  prova isso por ausência real, não por convenção); nenhuma configuração
  de resposta é enviada em nenhuma chamada; detecção de drift marca
  `unexpectedly_published` se um humano publicar manualmente pelo Google
  Forms — nunca corrigido automaticamente (decisão fica com Caio); aviso
  de minimização de dados na descrição do próprio Form
  (`docs/GOOGLE_FORMS.md` seção 3) reduz o que um respondente humano
  colocaria mesmo que o Form fosse publicado por engano.
- **O que deve ser testado depois:** publicação real e ingestão de
  resposta exigem decisão futura explícita de produto/privacidade
  (`docs/OPEN_QUESTIONS.md`) — fora de escopo aqui por design, não uma
  lacuna.
- **Status:** mitigado por design (a capacidade simplesmente não existe
  nesta sessão).

### T-34 — Edição manual quebrando o mapeamento de item/pergunta

- **Descrição:** alguém com acesso à conta Google edita, reordena ou
  apaga uma pergunta diretamente no Google Forms, fora do controle da
  AV — o `external_item_id`/`external_question_id` salvo pode não
  corresponder mais ao que existe de verdade; títulos visíveis nunca são
  uma identidade confiável (podem ser reutilizados/editados).
- **Impacto:** Baixo a médio — a AV detecta a divergência (drift), mas
  não corrige sozinha nem reescreve perguntas; o mapeamento interno
  (`item_key`, nunca dependente do título) permanece consistente mesmo
  que o Google mude a ordem/ID externo.
- **Probabilidade inicial:** Média ao longo do tempo — o Form continua
  editável diretamente por quem tem acesso à conta.
- **Mitigação prevista no MVP:** `google_form_items` identifica cada
  pergunta pela `item_key` interna do template, nunca pelo título
  visível (`docs/GOOGLE_FORMS.md` seção 4); reconciliação de um
  `batchUpdate` com resposta perdida compara a **contagem** de itens
  contra o plano completo antes de reaplicar — uma estrutura
  parcial/conflitante fica bloqueada (`conflict`/`ambiguous`), nunca
  reescrita automaticamente; detecção de drift (`checkFormDrift`)
  compara título/nome/pai/marcador/publicação a cada verificação, sem
  corrigir.
- **O que deve ser testado depois:** um fluxo de recuperação explícito
  para reconciliar item/pergunta individualmente (não só o Form inteiro)
  fica para uma sessão futura.
- **Status:** detectado, correção manual por decisão (mesmo padrão da
  T-27 do Drive).

### T-35 — Exposição herdada de compartilhamento no arquivo do Form

- **Descrição:** mesma classe de risco da T-28 (Drive) — o arquivo do
  Form recém-criado poderia herdar visibilidade ampla se a raiz "Meu
  Drive" da conta conectada já tivesse compartilhamento amplo, mesmo sem
  a AV chamar a API de Permissions.
- **Impacto:** Médio a alto, dependendo da configuração real da conta.
- **Probabilidade inicial:** Baixa nesta sessão (conta pessoal de Caio,
  sem compartilhamento amplo conhecido); mitigada adicionalmente porque
  o Form é movido para dentro de `01 — Onboarding` (Drive, Sessão 2),
  cuja política de compartilhamento já está sob a mesma disciplina.
- **Mitigação prevista no MVP:** a AV nunca chama a API de Permissions
  para o Form; nenhum compartilhamento proativo; nenhum link de Form é
  mostrado a papel algum além de owner/administrator.
- **O que deve ser testado depois:** mesmo item pendente da T-28 — só
  quando um modelo de compartilhamento real existir.
- **Status:** mitigado parcialmente; dependente da configuração real da
  conta Google conectada.

### T-36 — Segredo enviado por um respondente ou injeção de prompt em resposta livre futura

- **Descrição:** um respondente humano (numa sessão futura, quando
  publicação/resposta existir) poderia colar uma senha/token por engano
  num campo de texto livre; um texto de resposta livre poderia conter
  uma tentativa de injeção de prompt se um processamento por IA sobre
  respostas existir no futuro.
- **Impacto:** Alto se acontecesse sem mitigação — mas **nenhuma
  resposta é coletada nesta sessão** (T-33), então o risco é
  inteiramente preventivo aqui.
- **Probabilidade inicial:** Não aplicável nesta sessão (capacidade não
  existe); alta relevância para o design de uma sessão futura de
  ingestão de resposta.
- **Mitigação prevista no MVP:** o aviso de minimização de dados na
  descrição do Form já instrui o respondente a não incluir senha, token,
  dado bancário ou credencial (`docs/GOOGLE_FORMS.md` seção 3); nenhum
  código desta sessão lê, processa ou envia resposta de formulário para
  um LLM.
- **O que deve ser testado depois:** quando ingestão de resposta e
  processamento por IA existirem, tratar toda resposta livre como
  entrada não confiável (mesma disciplina já aplicada a dados externos
  em outras integrações) — decisão de produto/privacidade explícita
  registrada em `docs/OPEN_QUESTIONS.md`.
- **Status:** identificada preventivamente, sem funcionalidade real a
  mitigar ainda (mesmo padrão da T-24 do Dia 7, Sessão 1).

### T-37 — Credencial revogada ou refresh token expirado (Testing, 7 dias)

- **Descrição:** mesma causa raiz da T-30 (Drive) — o refresh token da
  conexão compartilhada é revogado ou expira (Testing, 7 dias).
- **Impacto:** Baixo — operações de Forms ficam bloqueadas até
  reautorizar; nenhum dado é perdido.
- **Probabilidade inicial:** Alta enquanto o app permanecer em Testing.
- **Mitigação prevista no MVP:** `obtainDriveAccessToken` (reutilizado
  de Sessão 2) classifica `invalid_grant` como `revoked`, propagado como
  categoria segura de erro; reautorizar resolve sem perder nenhum
  mapeamento de Form já provisionado.
- **O que deve ser testado depois:** nenhum item pendente — mesma
  decisão pendente de publicar o app (`docs/RISKS.md` R-39).
- **Status:** mitigado por UX; causa raiz é decisão de produto pendente.

### T-38 — Acesso cross-organização a mapeamento de Form ou mutação indevida de administrador

- **Descrição:** um owner de outra organização tenta ler/gerenciar
  mapeamentos de Form de uma organização alheia; ou um administrador
  tenta provisionar/verificar um Form (ação restrita a `owner`).
- **Impacto:** Alto se bem-sucedido.
- **Probabilidade inicial:** Baixa — exige múltiplas camadas falhando.
- **Mitigação prevista no MVP:** RLS escopada por `organization_id` em
  toda política de `google_forms`/`google_form_items`;
  `reserve_google_form` valida explicitamente que a conexão, o projeto e
  a pasta de destino referenciados pertencem à mesma organização de
  quem chama — **desde a migration original desta sessão**, não como
  correção posterior (diferente da T-31/Drive, onde esse gap foi
  encontrado depois); `google.manage` continua exclusivo de `owner`.
- **O que deve ser testado depois:** nenhum item pendente — validado
  contra o Postgres remoto real (`npm run verify:rls`, 19 asserções
  novas, incluindo owner de outra organização rejeitado ao referenciar a
  conexão/projeto de org1 especificamente — `docs/RLS.md` seção 19).
- **Status:** mitigado e validado contra o banco real.

---

## Resumo de responsabilidade

| Ameaça      | Status (Sessão 2)                                                                                                               | Status (Sessão 3 — Dia 2)                                                                                                                                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01        | Preparado (organization_id), RLS pendente                                                                                       | Mitigado por política (`current_organization_id()` em toda tabela); validação real pendente de Postgres/auth                                                                                                                                                                                                                                                                                    |
| T-02        | Preparado (histórico com um único gestor atual), RLS pendente                                                                   | Mitigado por política (`current_user_can_access_project()`); validação real pendente de Postgres/auth                                                                                                                                                                                                                                                                                           |
| T-03        | Preparado (papéis N-para-N), políticas por papel pendentes                                                                      | Mitigado por política + trigger (`trg_projects_restrict_salesperson_fields`)                                                                                                                                                                                                                                                                                                                    |
| T-04        | Preparado (auditoria append-only), obrigatoriedade de escrita pendente                                                          | Parcialmente mitigado — INSERT não pode forjar autor; obrigatoriedade continua na aplicação (Dia 3+)                                                                                                                                                                                                                                                                                            |
| T-05        | Corrigido (`project_assignments` agora append-only)                                                                             | Sem mudança — RLS acrescenta política de escrita restrita a owner/admin sobre a mesma base                                                                                                                                                                                                                                                                                                      |
| T-06        | Já mitigado desde a Sessão 1                                                                                                    | Sem mudança                                                                                                                                                                                                                                                                                                                                                                                     |
| T-07        | Revisado, sem achado; teste estático adicionado                                                                                 | Sem mudança                                                                                                                                                                                                                                                                                                                                                                                     |
| T-08 a T-13 | Documentado como requisito de design para a sessão do dia correspondente                                                        | Sem mudança                                                                                                                                                                                                                                                                                                                                                                                     |
| T-14        | Regra de domínio já decidida; aguarda UI                                                                                        | Sem mudança                                                                                                                                                                                                                                                                                                                                                                                     |
| T-15        | Identificado, documentado, correção adiada                                                                                      | Ainda não mitigado — RLS filtra pelo `organization_id` gravado na linha, não valida se ele bate com o da entidade pai (`docs/RLS.md` seção 6)                                                                                                                                                                                                                                                   |
| T-16        | Resolvido (Dia 5, Sessão 3) — `current_manager_id` permanece opcional, atribuição é passo separado (`transfer_project_manager`) | `/app/carteira` mostra "Projetos sem gestor" a Proprietário/Administrador                                                                                                                                                                                                                                                                                                                       |
| T-17        | Não existia — matriz de permissões da aplicação criada nesta sessão                                                             | Identificada e documentada (Dia 3, Sessão 2); mitigação por disciplina de revisão, sem checagem automática ainda. Parcialmente reforçada no Dia 3, Sessão 3 por testes de cenário cobrindo os pontos conhecidos onde a matriz é mais estrita que a RLS (ver ameaça acima)                                                                                                                       |
| T-18 a T-24 | Não existiam — conexão OAuth com o Google Workspace criada no Dia 7, Sessão 1                                                   | Mitigadas nesta sessão (vazamento de credencial, CSRF/redirect/phishing, escopo/conta errada, revogação/duplicação, cross-organização/admin comprometido, desconexão insegura); T-24 (dado do Google em prompt de IA) identificada preventivamente, sem funcionalidade a mitigar ainda                                                                                                          |
| T-25 a T-31 | Não existiam — provisionamento de pastas do Google Drive criado no Dia 7, Sessão 2                                              | Mitigadas nesta sessão (conta errada/árvore duplicada/colisão de nome, marcador/ID ambíguo, drift manual, compartilhamento herdado, provisionamento parcial, token expirado em Testing, cross-organização — inclui um bug real de posse cross-organização encontrado e corrigido)                                                                                                               |
| T-32 a T-38 | Não existiam — fundação de provisionamento de formulários do Google Forms criada no Dia 7, Sessão 3                             | Mitigadas nesta sessão (Form duplicado/órfão/colisão de nome, publicação acidental/resposta antes da aprovação, edição manual quebrando mapeamento de item/pergunta, compartilhamento herdado, segredo/injeção de prompt em resposta futura — identificada preventivamente, token expirado em Testing, cross-organização — correção de posse já nasce aplicada, não é um bug encontrado depois) |
