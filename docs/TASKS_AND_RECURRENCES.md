# TASKS_AND_RECURRENCES.md — Modelo de tarefas e recorrência

> Criado no Dia 6, Sessão 1. A AV é a fonte da verdade de tarefas
> (`docs/DOMAIN.md`); o Trello, quando conectado (Dia 6, Sessão 2), é
> sempre uma projeção — ver `docs/TRELLO_INTEGRATION.md`. Este documento
> cobre o modelo implementado nesta sessão: schema físico, ciclo de vida,
> permissões/RLS e a fundação de recorrência.

## 1. Por que não havia vocabulário de estados

`docs/DOMAIN.md` seção 7 já definia máquinas de estado para Projeto,
Reunião, Conteúdo, Relatório e Integração — nunca para Tarefa. Em vez de
inventar um vocabulário, esta sessão perguntou a Caio antes de escrever a
migration. Decisão dele:

```
pendente → em_andamento → concluida
pendente | em_andamento → cancelada
concluida → em_andamento (reabrir)
```

Nenhuma outra transição é aceita — nem por RLS, nem pela função de
transação (`public.update_task_status`,
`supabase/migrations/20260812151304_create_task_workflow_functions.sql`).
Uma transição fora desse grafo (ex.: `pendente → concluida` direto,
`cancelada → concluida`) é rejeitada com uma mensagem controlada em PT-BR.

## 2. `archived_at` é independente do status

Mesmo padrão já usado por `projects.archived_at` ao lado de
`projects.stage`: uma tarefa em qualquer status pode ser arquivada
(`public.archive_task`), sem precisar de um quinto status que Caio não
aprovou. Arquivar não é excluir — a linha permanece, só sai das listas
ativas por padrão (`listAccessibleTasks` filtra `archived_at is null` a
menos que peça o contrário).

## 3. Modelo físico (`tasks`)

Colunas principais (schema completo em
`supabase/migrations/20260812151301_create_tasks_schema.sql`):

| Coluna                           | Notas                                                                                                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                             | UUID interno, nunca exibido como identificador principal na URL.                                                                                                              |
| `organization_id`                | Sempre derivado do servidor, nunca aceito do formulário.                                                                                                                      |
| `project_id`                     | Opcional — `null` é uma tarefa "da organização", não vinculada a um cliente.                                                                                                  |
| `title` / `description`          | `title` obrigatório e não-branco; `description` opcional.                                                                                                                     |
| `status`                         | `pendente` \| `em_andamento` \| `concluida` \| `cancelada` (seção 1).                                                                                                         |
| `responsible_user_id`            | Opcional — tarefa pode existir sem responsável definido ainda.                                                                                                                |
| `created_by`                     | Sempre o autor real, nunca aceito do formulário.                                                                                                                              |
| `due_date` / `due_time`          | Ambos opcionais; `due_time` exige `due_date` (constraint no banco).                                                                                                           |
| `due_timezone`                   | Fixo em `America/Maceio` (`docs/DOMAIN.md` seção 11) — nunca o fuso do servidor.                                                                                              |
| `completed_by` / `completed_at`  | Preenchidos só quando `status = 'concluida'`, sempre juntos (constraint).                                                                                                     |
| `archived_at`                    | Independente do status (seção 2).                                                                                                                                             |
| `source` / `source_reference_id` | Origem da tarefa (`manual`, `recurrence`, `meeting_transcription` — o último reservado, não usado ainda) e um ponteiro genérico (ex.: para `task_recurrence_occurrences.id`). |
| `idempotency_key`                | Só para tarefas geradas por evento; `NULL` para tarefas manuais (não colide entre si).                                                                                        |

## 4. Como criação, edição e conclusão funcionam

Cinco funções `security invoker` (nunca `security definer` — mesmo
raciocínio já registrado duas vezes nesta base para não neutralizar a
própria checagem de autorização):

- `create_task` — insert + evento de auditoria, atômico.
- `update_task_status` — só aceita o grafo da seção 1; bloqueia a linha
  (`select ... for update`) antes de checar a transição, para segurança de
  concorrência.
- `update_task_assignment` — muda o responsável; rejeita alguém de outra
  organização.
- `update_task_due_date` — muda data/hora do prazo.
- `archive_task` — marca `archived_at`; rejeita arquivar duas vezes.

Todas resolvem organização e ator do lado do servidor
(`private.current_app_user_id()`/`current_organization_id()`), nunca de um
campo de formulário, e gravam um evento em `audit_logs` na mesma
transação do efeito.

**Bug real corrigido durante esta sessão:** as três funções que faziam
`insert ... returning id into ...` numa tabela cuja política de `SELECT`
se autorreferencia (`tasks`/`projects`, via
`current_user_can_access_task`/`current_user_can_access_project`) falhavam
com `"new row violates row-level security policy"` — `RETURNING` reavalia
a política de `SELECT` sobre a linha recém-criada, e essa reavaliação não
enxergava a própria linha quando a política precisa de uma sub-consulta
que lê a mesma tabela pelo `id`. Isso afetava **`create_client_project`
(Dia 5, Sessão 3, já em produção)** além do `create_task`/
`generate_task_occurrence` novos. Corrigido gerando o `id` explicitamente
antes do insert (`gen_random_uuid()`), sem depender de `RETURNING` —
detalhe completo em
`supabase/migrations/20260812154843_fix_returning_rls_recheck_self_referential_policy.sql`.

## 5. Histórico e auditoria

Nenhuma tabela de histórico nova — `audit_logs` (já existente) cobre
`task_created`, `task_responsible_changed`, `task_due_date_changed`,
`task_status_changed`, `task_completed`, `task_reopened`,
`task_cancelled`, `task_archived`, cada uma com `previous_value`/
`new_value` estruturados (nunca o payload inteiro do formulário). Nenhum
usuário comum pode apagar uma tarefa: `authenticated` nunca recebeu
`GRANT DELETE` em `tasks` (só `select, insert, update`) — a tentativa
falha na camada de permissão do Postgres, antes mesmo de RLS ser
consultada.

## 6. Permissões e RLS

Domínio `tasks` novo em `src/lib/permissions/catalog.ts`:
`tasks.view.own`, `tasks.view.assigned`, `tasks.view.all`, `tasks.create`,
`tasks.edit`, `tasks.complete`, `tasks.archive`,
`tasks.recurrence.manage`. Concedidas em `src/lib/permissions/matrix.ts`
seguindo o mesmo padrão já usado para projetos — vendedor só tarefas
próprias; gestor/operacional têm o mesmo escopo de projeto de
`projects.view.assigned`; owner/administrador têm tudo.

A barreira real é RLS (`private.current_user_can_access_task`/
`current_user_can_manage_task`, mesmo padrão de
`current_user_can_access_project`): owner/admin veem tudo da organização;
qualquer usuário vê/gerencia uma tarefa da qual é responsável ou criador,
independente de projeto; e vê/gerencia uma tarefa vinculada a um projeto
que já pode acessar/gerenciar. Validado contra o Postgres remoto real
(`npm run verify:rls`) — ver `docs/RLS.md` seção 14 para o resultado
exato.

## 7. Fundação de recorrência

`task_recurrence_rules` (regra determinística diária/semanal/mensal) +
`task_recurrence_occurrences` (uma linha por ocorrência de fato gerada).
**Nenhum agendador roda nesta sessão** — `public.generate_task_occurrence`
existe para provar que a garantia de idempotência é real, não para ser
chamada por um cron desta sessão.

- **Unicidade real, não só código de aplicação:**
  `uq_task_recurrence_occurrences_rule_date unique (rule_id,
occurrence_date)` — chamar `generate_task_occurrence` duas vezes para o
  mesmo `(rule_id, occurrence_date)` sempre devolve a mesma tarefa. Testado
  contra o Postgres remoto real.
- **Pausa preserva histórico:** `is_paused = true` bloqueia novas
  ocorrências (`generate_task_occurrence` rejeita) sem apagar a regra nem
  as ocorrências já geradas.
- **`day_of_week`/`day_of_month`:** convenção documentada aqui (não em
  código disperso) — `day_of_week` 0 = domingo .. 6 = sábado; `day_of_month`
  1–31. Um mês sem esse dia (ex. 31 em abril) é uma limitação conhecida,
  não resolvida nesta sessão.

### 7.1 O que Q-OPS-02 ainda bloqueia

`docs/OPEN_QUESTIONS.md` Q-OPS-02 (lista de feriados) continua **aberta**.
Isso significa, nesta sessão:

- Prazo explícito (`due_date`/`due_time`) é suportado normalmente.
- **Nenhum cálculo de "empurrar prazo para o próximo dia útil" existe** —
  se um prazo cair num feriado, nada na AV ajusta isso automaticamente.
- Nenhuma lista de feriados brasileiros foi inventada nesta sessão.
- Quando Caio decidir Q-OPS-02, o cálculo de dia útil entra como lógica
  determinística separada (não neste modelo de dados), consumida pelo
  futuro agendador (Dia 11/13/14).

## 8. Fronteira com transcrição de reunião (futuro)

O fluxo futuro é `transcrição de reunião → extração estruturada de tarefa
→ revisão humana → tarefa da AV → projeção no Trello`. Esta sessão não
implementa transcrição, nem chama nenhum provedor de IA — só garante que
o modelo (`source = 'meeting_transcription'`, `source_reference_id`,
`idempotency_key`) já aceita esse tipo de origem sem precisar de uma
migration nova quando esse dia chegar. Coberto por teste (ver
`TESTING.md`).

## 9. UI real (`/app/producao`, "Hoje")

- `/app/producao`: lista real (`listAccessibleTasks`), formulário de
  criação (só para quem tem `tasks.create`), ações inline de transição de
  estado (só as próximas transições válidas, conforme seção 1), arquivar,
  e um formulário compacto de edição de responsável/prazo.
- "Hoje" (`/app/page.tsx`): seção "Tarefas de hoje" com dados reais
  (`listTasksDueToday`, usando `America/Maceio` via `Intl.DateTimeFormat`,
  nunca o fuso do servidor) — separada das seções ainda estruturais
  (`TODAY_SECTIONS`), que continuam honestas sobre o que não está
  conectado.
