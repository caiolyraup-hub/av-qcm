# ADMIN_EXPERIENCE.md — Experiência administrativa e de Rosa

> Criado no Dia 3, Sessão 2. Documenta **como cada papel deve
> experimentar a AV**, com foco em Rosa (a AV proprietária de Caio) e na
> experiência administrativa inicial. Isto é produto, não é a matriz
> técnica em si — para "quem pode o quê" em detalhe, ver
> [`docs/PERMISSIONS.md`](./PERMISSIONS.md); para "o que o banco barra",
> ver [`docs/RLS.md`](./RLS.md).
>
> **Nada disto é um painel completo.** O Dia 3, Sessão 2 entrega rotas
> mínimas (`/app/admin`, `/app/rosa`) que mostram usuário atual, papéis,
> permissões e uma mensagem de acesso negado quando aplicável — a
> interface real (Dia 4) e o chat com IA (Dia 8+) vêm depois. O Dia 3,
> Sessão 3 provou, com testes por persona, que cada regra descrita
> abaixo já está corretamente amarrada a uma permissão real — ver
> [`docs/ACCESS_TEST_PLAN.md`](./ACCESS_TEST_PLAN.md).

## Atualização do Dia 4, Sessão 1

`/app/rosa` agora usa o shell interno da aplicação, comunica visão
proprietária, acesso global, riscos/carga/custos futuros e modo "ver como
usuário" futuro. A rota continua condicionada a `canUseRosa()` e não consulta
dados reais de projeto, conversa, gestor ou custo.

## Atualização do Dia 4, Sessão 2

`/app/rosa` foi reorganizada como arquitetura proprietária futura: visão geral
da organização, projetos críticos, gestores, capacidade observada, falhas de
automação, custos de IA, conversas corporativas, auditoria, usuários e
permissões, e modo "ver como usuário" somente leitura. A rota continua
condicionada a `canUseRosa()` e nenhuma dessas áreas executa leitura cruzada,
transferência, gestão de usuário, impersonação ou consulta real de custo nesta
sessão.

## 1. Princípio geral: a AV é conversa primeiro, painel depois

Regra de produto obrigatória desta sessão: a AV da QCM deve ser tratada
como uma **interface conversacional central**, parecida com um ChatGPT
interno especializado na operação da QCM. Painéis, cadastros e tabelas
(inclusive `/app/admin` e `/app/rosa`) são apoio — o produto final faz
o gestor **conversar** com a AV para escolher um projeto, pedir
análises, receber tarefas, revisar sugestões e autorizar ações, não
navegar por telas de CRM. Ver `docs/PERMISSIONS.md` seção 7 para como
isso é protegido tecnicamente (domínio de permissões `ai.*`).

## 2. Rosa (Proprietário)

Rosa é a AV de Caio Lyra, proprietário e gestor `001`. Sua experiência,
quando o chat existir (Dia 8+) e a interface completa existir (Dia 4+
e sessões seguintes), deve seguir estas oito regras:

1. **Rosa responde perguntas globais da operação.** Não só mostra um
   painel — Caio pergunta em linguagem natural ("como está a carteira
   do gestor X essa semana?") e Rosa responde com base no banco da AV,
   nunca inventando números (mesmo princípio de `docs/DOMAIN.md` seção
   5.5: cálculo determinístico, IA só interpreta).
2. **Rosa mostra todos os gestores e projetos** da organização —
   tecnicamente, `rosa.overview.view`, `rosa.clients.view_all`,
   `rosa.managers.view_all` (`docs/PERMISSIONS.md`), que só
   Proprietário/Administrador têm.
3. **Rosa transfere projeto entre gestores, sempre com justificativa.**
   Uma transferência é uma ação sensível (`transfer_project`,
   `docs/PERMISSIONS.md` seção 6) — exige confirmação humana explícita
   e grava um evento de auditoria antes/junto do efeito, nunca depois.
   A operação em si (fechar `project_assignments.is_current` e abrir
   uma nova linha) é trabalho do Dia 5; esta sessão só garante que a
   permissão (`rosa.clients.transfer`/`projects.transfer`) e a exigência
   de confirmação já existem no contrato antes da funcionalidade.
4. **Rosa altera permissões com auditoria.** Mudar o papel de um
   usuário (`change_user_roles`) é sensível pela mesma razão — e nunca,
   em hipótese alguma, remove o papel `owner` de quem o tem
   (`isProtectedOwnerRoleRemoval`/`canChangeUserRoles`, ver
   `docs/PERMISSIONS.md` seção 5). Isso vale mesmo que quem tente a
   mudança seja o próprio Proprietário — a proteção não tem exceção por
   identidade, só por regra.
5. **Rosa lê conversas corporativas, com aviso de uso corporativo e
   log.** Toda conversa dentro da AV é um registro corporativo da QCM
   por padrão (`docs/DOMAIN.md` seção 5.12) — a interface deve deixar
   isso explícito antes do primeiro uso de qualquer funcionário. Rosa
   pode abrir a conversa de qualquer pessoa
   (`conversations.view.corporate`), mas isso sempre é uma ação
   auditável (`requiresAuditForConversationAccess` retorna `true` para
   qualquer conversa que não seja da própria Rosa/Caio).
6. **Rosa permite o modo "ver como usuário", somente leitura nesta
   fase.** `canEnterViewAsMode`/`startViewAsSession`
   (`src/server/auth/authorize.ts`) sempre produzem uma sessão
   `readOnly: true` — não existe, nesta sessão nem em código, um
   caminho para o modo "ver como usuário" realizar uma escrita em nome
   de outro usuário. Evoluir para um modo de escrita, se um dia for
   decidido, exige uma decisão de produto explícita registrada em
   `DECISIONS.md`, não uma mudança silenciosa deste contrato.
7. **Rosa destaca riscos, atrasos, carga por gestor e custos.** Isso
   depende de dados que ainda não existem (métricas do Dia 15/16,
   custo de IA do Dia 19) — a permissão `rosa.ai_costs.view` já está
   reservada no catálogo para quando existir.
8. **Rosa nunca envia uma ação destrutiva/sensível sem confirmação
   humana.** Nenhuma das onze ações sensíveis de
   `docs/PERMISSIONS.md` seção 6 é executável de forma autônoma pela
   AV — a conversa prepara e sugere, a pessoa confirma. Isto é a mesma
   regra transversal já registrada em `docs/DOMAIN.md` seção 5.10 e
   `docs/TRACEABILITY.md` REQ-AI-01, agora amarrada a uma lista
   concreta e testável (`isSensitiveAction`).

**Rota mínima desta sessão:** `/app/rosa` mostra o nome da assistente
virtual do usuário (via `app_users.assistant_name`, "Rosa" para Caio),
a lista das oito regras acima como texto (nenhuma delas funcional
ainda) e uma mensagem de acesso negado para quem não é
Proprietário/Administrador.

## 3. Administrador

Mesma permissão bruta que Proprietário/Rosa (`docs/PERMISSIONS.md`
seção 3) — a distinção entre os dois papéis é de responsabilidade de
produto (quem é o dono de fato da operação), não de escopo técnico de
acesso. Um administrador:

- Acessa `/app/admin` e `/app/rosa` normalmente.
- Pode fazer tudo que Rosa faz nesta lista — **exceto** remover o papel
  `owner` de quem o tem, protegido incondicionalmente por
  `canChangeUserRoles` (seção 2, item 4).
- Toda ação sensível que um administrador realizar segue as mesmas
  regras de confirmação/auditoria de Rosa — não existe um caminho "mais
  rápido" para administrador.

## 4. Vendedor

Foco: qualificar cliente e preparar a transição para a operação.

- Cria empresas, decisores e o cadastro inicial de um projeto
  (`projects.create`), e edita esses dados enquanto o projeto está em
  `draft` (`projects.edit.commercial`, `projects.view.draft`).
- **Não** vê a carteira completa da organização, só os projetos ainda
  em cadastro (`projects.view.draft`, não `projects.view.all`).
- **Não** pode mudar estágio operacional, saúde, arquivar, reativar ou
  transferir um projeto — essas ações passam a ser do gestor designado
  ou de Rosa/Administrador assim que o projeto sai do `draft`.
- Pode conversar com a própria AV pedindo apoio comercial e de
  onboarding inicial (`ai.chat.sales_support`) — nunca visão global.

## 5. Gestor

Foco: administrar a própria carteira de projetos.

- Vê e atua apenas nos projetos onde tem atribuição atual
  (`projects.view.assigned`, `project_assignments.is_current` — mesma
  regra que a RLS já aplica desde o Dia 2, Sessão 3).
- Edita estágio operacional e saúde dos próprios projetos
  (`projects.edit.stage`, `projects.edit.health`), e dados comerciais
  quando necessário (`projects.edit.commercial`).
- Cria, edita e versiona onboarding e briefing de design dos próprios
  projetos.
- **Não** tem visão global (`projects.view.all` é só de Rosa/
  Administrador), **não** transfere projeto, **não** arquiva/reativa
  (essas continuam ações administrativas, ver
  `docs/PERMISSIONS.md` seção 3).
- Pode conversar com a própria AV pedindo análises, riscos e sugestões
  sobre a própria carteira (`ai.chat.assigned_projects`).

## 6. Operacional

Foco: executar onboarding, campanhas, conteúdo e relatórios de um
projeto já atribuído.

- Mesmo escopo de leitura de projeto que o gestor
  (`projects.view.assigned`) — no MVP, gestor e operacional podem ser a
  mesma pessoa acumulando papéis (`docs/DOMAIN.md` seção 3.1).
- Cria, edita e versiona onboarding e briefing de design.
- **Não** edita estágio operacional, saúde ou dados comerciais do
  projeto — essas continuam sendo decisão do gestor responsável ou de
  Rosa/Administrador, mesmo que a pessoa também acumule o papel de
  operacional em outro projeto.
- Pode conversar com a própria AV pedindo apoio na execução das
  tarefas atribuídas (`ai.chat.operational_tasks`).

## 7. Usuário comum (qualquer papel)

- Conversa com a própria AV dentro do próprio escopo
  (`ai.chat.own_scope`, `conversations.use`).
- Vê e arquiva as próprias conversas (`conversations.view.own`,
  `conversations.archive.own`) — nunca as apaga definitivamente; isso
  não existe como ação em nenhum papel, nem Proprietário/Rosa
  (`docs/RETENTION.md` seção 6).
- Nunca vê a conversa de outra pessoa, nem apaga um log de auditoria ou
  uma linha de histórico de atribuição — nenhuma dessas ações existe no
  catálogo de permissões para nenhum papel (`docs/PERMISSIONS.md`
  seções 3 e 6), e o banco reforça isso incondicionalmente por trigger
  desde o Dia 2 (`docs/RLS.md` seção 4-5).

## 8. O que esta sessão não faz

- Não implementa o chat com IA (Dia 8+) — as permissões `ai.*` e a
  lista de ações sensíveis são o contrato que o chat vai respeitar
  quando existir, não o chat em si.
- Não implementa a funcionalidade real de transferência de projeto,
  alteração de papéis com efeito no banco, ou leitura de conversas
  corporativas (não existem conversas ainda — chegam no Dia 9) — só a
  permissão, a proteção do proprietário e a exigência de auditoria/
  confirmação que essas funcionalidades vão usar.
- Não implementa o painel visual completo de Rosa nem de administração
  — `/app/admin` e `/app/rosa` mostram usuário, papéis, permissões e
  uma lista textual do que virá, nada além disso (Dia 4 é interface).
- Não conecta Supabase remoto nem cria conta real — mesma situação
  herdada do Dia 3, Sessão 1 (`RUNBOOK.md`).
