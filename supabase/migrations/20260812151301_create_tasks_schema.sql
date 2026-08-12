-- Day 6, Session 1: task source-of-truth schema, recurrence foundation and
-- Trello projection contract.
--
-- Task lifecycle (PT-BR vocabulary approved by Caio in this session, since
-- docs/DOMAIN.md section 7 defines states for Projeto/Reunião/Conteúdo/
-- Relatório/Integração but never for Tarefa):
--   pendente -> em_andamento -> concluida
--   pendente | em_andamento -> cancelada
--   concluida -> em_andamento (reopen)
-- `archived_at` is a separate, orthogonal flag (same dual-mechanism
-- pattern already used by `projects.archived_at` alongside
-- `projects.stage`) — a task in any status can be archived (hidden from
-- active views) without being deleted or forced into a status Caio did
-- not approve.
--
-- Design principles mirrored from the existing schema (docs/RLS.md,
-- 20260807000002_rls_isolation.sql onward):
--   * organization_id/actor are always re-derived server-side, never
--     trusted from the client.
--   * No hard delete anywhere — append-only audit via the existing
--     `audit_logs` table (no new history table: its shape already covers
--     actor/action/target/previous-new value/timestamp cleanly for every
--     transition this session needs).
--   * RLS is the real boundary; helper functions are `security definer`,
--     `search_path` fixed empty, living in `private`, never exposed to
--     PostgREST.
--   * Idempotency is enforced by database `UNIQUE` constraints, not
--     application-level "check then insert" logic that could race.

-- ---------------------------------------------------------------------------
-- tasks — the AV's task source of truth. Trello (below) is only ever a
-- projection of this table, never the reverse (docs/DOMAIN.md, ARCHITECTURE.md
-- "AV como fonte central da verdade").
-- ---------------------------------------------------------------------------

create table tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  -- Optional: null means an organization-wide task, not tied to a client
  -- project (session prompt: "Optional project association for
  -- organization-wide tasks").
  project_id uuid references projects (id),
  title text not null,
  description text,
  status text not null default 'pendente',
  -- Optional: a task can exist unassigned (mirrors the same nullable
  -- responsibility decision already made for projects.current_manager_id
  -- in Day 5, Session 3 — docs/THREAT_MODEL.md T-16).
  responsible_user_id uuid references app_users (id),
  created_by uuid not null references app_users (id),
  due_date date,
  due_time time without time zone,
  -- Fixed to the single operational timezone today (docs/DOMAIN.md seção
  -- 11) — a real column, not an implicit assumption baked into query code,
  -- so a calculation never silently depends on server-local time. Kept
  -- restrictive on purpose: widening to another timezone is a real future
  -- decision, not something this session should quietly allow.
  due_timezone text not null default 'America/Maceio',
  completed_by uuid references app_users (id),
  completed_at timestamptz,
  archived_at timestamptz,
  -- Origin of the task, for future modules that generate tasks
  -- automatically (session prompt: "Origin or source reference for tasks
  -- created by future modules"). 'meeting_transcription' is included now,
  -- unused, specifically so a future session can prove the canonical model
  -- already accepts that origin without a schema change — not an
  -- implementation of transcription itself (explicitly out of scope here).
  source text not null default 'manual',
  -- Generic pointer whose meaning depends on `source` (e.g. a
  -- task_recurrence_occurrences.id when source = 'recurrence'). Never a
  -- foreign key to a single table on purpose — the whole point is that
  -- future sources can populate it without a migration touching this
  -- table again.
  source_reference_id uuid,
  -- Only meaningful for automatically generated tasks (session prompt:
  -- "An idempotency key for event-generated tasks"). NULL for ordinary
  -- manual tasks; Postgres UNIQUE allows any number of NULLs, so manual
  -- tasks never collide with each other over this column.
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_status_check check (
    status in ('pendente', 'em_andamento', 'concluida', 'cancelada')
  ),
  constraint tasks_source_check check (
    source in ('manual', 'recurrence', 'meeting_transcription')
  ),
  constraint tasks_title_not_blank check (btrim(title) <> ''),
  constraint tasks_due_time_requires_date check (
    due_time is null or due_date is not null
  ),
  constraint tasks_due_timezone_check check (due_timezone = 'America/Maceio'),
  -- Couples status to the completion actor/timestamp so the two can never
  -- disagree about whether a task is actually completed (same pattern as
  -- project_assignments_current_consistency in the core schema).
  constraint tasks_completed_consistency check (
    (status = 'concluida' and completed_at is not null and completed_by is not null)
    or (status <> 'concluida' and completed_at is null and completed_by is null)
  )
);

create index idx_tasks_organization_id on tasks (organization_id);
create index idx_tasks_project_id on tasks (project_id);
create index idx_tasks_responsible_user_id on tasks (responsible_user_id);
create index idx_tasks_created_by on tasks (created_by);
create index idx_tasks_completed_by on tasks (completed_by);
create index idx_tasks_status on tasks (status);
create index idx_tasks_due_date on tasks (due_date);
create index idx_tasks_source_reference_id on tasks (source_reference_id);

comment on table tasks is
  'Fonte da verdade de tarefas da AV (docs/DOMAIN.md). Trello é sempre uma projeção — nunca o contrário. Ver docs/TASKS_AND_RECURRENCES.md.';

-- ---------------------------------------------------------------------------
-- task_recurrence_rules / task_recurrence_occurrences — deterministic
-- daily/weekly/monthly recurrence foundation. No scheduler, cron or queue
-- is deployed by this migration (session prompt: "avoid background jobs...
-- in this session") — this only prepares the data model and the
-- idempotency guarantee that a future scheduler will call into.
-- ---------------------------------------------------------------------------

create table task_recurrence_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  project_id uuid references projects (id),
  title_template text not null,
  description_template text,
  responsible_user_id uuid references app_users (id),
  frequency text not null,
  -- 0 = domingo .. 6 = sábado (ISO-independent, explicit convention
  -- documented in docs/TASKS_AND_RECURRENCES.md), required only for
  -- frequency = 'weekly'.
  day_of_week integer,
  -- 1..31, required only for frequency = 'monthly'. A month without that
  -- day (e.g. 31 in April) is a known, documented limitation — see
  -- docs/TASKS_AND_RECURRENCES.md; not resolved by this migration.
  day_of_month integer,
  is_paused boolean not null default false,
  created_by uuid not null references app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_recurrence_rules_frequency_check check (
    frequency in ('daily', 'weekly', 'monthly')
  ),
  constraint task_recurrence_rules_title_template_not_blank check (
    btrim(title_template) <> ''
  ),
  constraint task_recurrence_rules_day_of_week_check check (
    (frequency = 'weekly' and day_of_week between 0 and 6)
    or (frequency <> 'weekly' and day_of_week is null)
  ),
  constraint task_recurrence_rules_day_of_month_check check (
    (frequency = 'monthly' and day_of_month between 1 and 31)
    or (frequency <> 'monthly' and day_of_month is null)
  )
);

create index idx_task_recurrence_rules_organization_id on task_recurrence_rules (organization_id);
create index idx_task_recurrence_rules_project_id on task_recurrence_rules (project_id);
create index idx_task_recurrence_rules_responsible_user_id on task_recurrence_rules (responsible_user_id);
create index idx_task_recurrence_rules_created_by on task_recurrence_rules (created_by);

comment on table task_recurrence_rules is
  'Regra de recorrência determinística (diária/semanal/mensal), pertence à AV, nunca ao Trello. Pausar (is_paused) preserva o histórico — nunca é apagada. Ver docs/TASKS_AND_RECURRENCES.md.';

create table task_recurrence_occurrences (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid not null references task_recurrence_rules (id),
  occurrence_date date not null,
  task_id uuid not null references tasks (id),
  created_at timestamptz not null default now(),
  -- The actual idempotency guarantee: a second attempt to generate the
  -- same rule on the same date hits this constraint at the database
  -- level, not an application-level race-prone "check then insert"
  -- (session prompt: "Prevent the same scheduled occurrence from creating
  -- two tasks").
  constraint uq_task_recurrence_occurrences_rule_date unique (rule_id, occurrence_date)
);

create index idx_task_recurrence_occurrences_rule_id on task_recurrence_occurrences (rule_id);
create index idx_task_recurrence_occurrences_task_id on task_recurrence_occurrences (task_id);

comment on table task_recurrence_occurrences is
  'Uma linha por ocorrência de fato gerada (rule_id, occurrence_date único) — é essa unicidade, não código de aplicação, que impede duas tarefas para a mesma ocorrência agendada.';

-- ---------------------------------------------------------------------------
-- Trello projection contract (Day 6, Session 1: schema only — no board,
-- list or card is created through the Trello API by this session; that is
-- Day 6, Session 2). No column here ever stores a credential — external
-- ids/URLs are metadata, never authorization (session prompt: "Trello
-- identifiers are metadata, not authorization credentials").
-- ---------------------------------------------------------------------------

create table trello_board_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id),
  -- NULL = an organization-wide board/context, matching tasks.project_id.
  project_id uuid references projects (id),
  external_board_id text,
  external_board_url text,
  -- {"pendente": "<trello list id>", "em_andamento": "...", ...} — filled
  -- in Session 2 once a real board/list structure exists. Never a secret.
  status_list_map jsonb not null default '{}'::jsonb,
  sync_state text not null default 'not_configured',
  last_synced_at timestamptz,
  last_error_category text,
  created_by uuid references app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trello_board_links_sync_state_check check (
    sync_state in ('not_configured', 'pending', 'connected', 'error')
  )
);

-- One board per project, and at most one organization-wide board — two
-- separate partial unique indexes because a plain UNIQUE(organization_id,
-- project_id) would let unlimited NULL project_id rows through (Postgres
-- never treats two NULLs as equal for uniqueness purposes).
create unique index uq_trello_board_links_project
  on trello_board_links (organization_id, project_id)
  where project_id is not null;

create unique index uq_trello_board_links_org_wide
  on trello_board_links (organization_id)
  where project_id is null;

comment on table trello_board_links is
  'Mapeamento projeto/contexto -> quadro Trello. Nenhuma credencial aqui — apenas identificadores externos e estado de sincronização. Board real só é criado no Dia 6, Sessão 2.';

create table task_trello_links (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks (id),
  board_link_id uuid not null references trello_board_links (id),
  external_card_id text,
  external_card_url text,
  sync_state text not null default 'pending',
  last_synced_at timestamptz,
  last_error_category text,
  idempotency_key uuid not null default gen_random_uuid(),
  retry_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_trello_links_sync_state_check check (
    sync_state in ('pending', 'syncing', 'synced', 'error')
  ),
  constraint task_trello_links_retry_count_non_negative check (retry_count >= 0),
  -- At most one active mapping per task, and a card id can never be
  -- claimed by two different task mappings on the same board (session
  -- prompt: "a uniqueness rule preventing multiple active mappings for the
  -- same board or task/card pair").
  constraint uq_task_trello_links_task unique (task_id),
  constraint uq_task_trello_links_board_card unique (board_link_id, external_card_id)
);

create index idx_task_trello_links_board_link_id on task_trello_links (board_link_id);

comment on table task_trello_links is
  'Mapeamento tarefa da AV -> card do Trello. Um card do Trello nunca é a fonte da verdade — ver docs/TRELLO_INTEGRATION.md.';

create table task_trello_outbox (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks (id),
  operation text not null,
  status text not null default 'pending',
  attempt_count integer not null default 0,
  idempotency_key uuid not null default gen_random_uuid(),
  last_attempted_at timestamptz,
  last_error_category text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_trello_outbox_operation_check check (
    operation in ('create_card', 'update_card', 'complete_card', 'archive_card')
  ),
  constraint task_trello_outbox_status_check check (
    status in ('pending', 'processing', 'succeeded', 'failed')
  ),
  constraint task_trello_outbox_attempt_count_non_negative check (attempt_count >= 0),
  constraint uq_task_trello_outbox_idempotency_key unique (idempotency_key)
);

create index idx_task_trello_outbox_task_id on task_trello_outbox (task_id);
create index idx_task_trello_outbox_status on task_trello_outbox (status);

comment on table task_trello_outbox is
  'Fila durável (outbox) de projeções pendentes para o Trello: uma tarefa comitada na AV nunca é perdida só porque o Trello está indisponível. Nenhum worker consome esta fila nesta sessão (Dia 6, Sessão 2/3) — o trigger abaixo só garante que a linha existe.';

-- BEFORE/AFTER task mutation -> outbox row, in the same transaction as the
-- task write itself, so a committed task always has a corresponding
-- pending projection recorded, regardless of whether Trello is reachable
-- at that moment (session prompt: "a durable outbox ... so a committed AV
-- task is not lost merely because Trello is unavailable"). No network
-- call happens here — this only writes a row to `task_trello_outbox`.
create function private.enqueue_task_trello_outbox() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_operation text;
begin
  if TG_OP = 'INSERT' then
    v_operation := 'create_card';
  elsif NEW.archived_at is not null and OLD.archived_at is null then
    v_operation := 'archive_card';
  elsif NEW.status = 'concluida' and OLD.status is distinct from 'concluida' then
    v_operation := 'complete_card';
  elsif NEW.status is distinct from OLD.status
    or NEW.responsible_user_id is distinct from OLD.responsible_user_id
    or NEW.title is distinct from OLD.title
    or NEW.due_date is distinct from OLD.due_date
    or NEW.due_time is distinct from OLD.due_time then
    v_operation := 'update_card';
  else
    return NEW;
  end if;

  insert into public.task_trello_outbox (task_id, operation)
  values (NEW.id, v_operation);

  return NEW;
end;
$$;

comment on function private.enqueue_task_trello_outbox() is
  'Garante uma linha de outbox por mutação relevante de tarefa, na mesma transação. security invoker deliberado (sem elevação necessária: RLS de task_trello_outbox libera o insert para quem já pode mutar a tarefa — ver policy abaixo).';

create trigger trg_tasks_enqueue_trello_outbox
after insert or update on tasks
for each row execute function private.enqueue_task_trello_outbox();

-- ---------------------------------------------------------------------------
-- Authorization helpers (private schema, same pattern as
-- current_user_can_access_project/current_user_can_manage_project).
-- ---------------------------------------------------------------------------

create function private.current_user_can_access_task(target_task_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks
    where public.tasks.id = target_task_id
      and public.tasks.organization_id = private.current_organization_id()
      and (
        private.current_user_is_owner_or_admin()
        or public.tasks.responsible_user_id = private.current_app_user_id()
        or public.tasks.created_by = private.current_app_user_id()
        or (
          public.tasks.project_id is not null
          and private.current_user_can_access_project(public.tasks.project_id)
        )
      )
  );
$$;

comment on function private.current_user_can_access_task(uuid) is
  'Escopo de leitura: owner/admin veem tudo da organização; qualquer usuário vê uma tarefa da qual é responsável ou criador, independente de projeto; e vê uma tarefa vinculada a um projeto que já pode acessar (mesma função de projetos, nunca duplicada).';

create function private.current_user_can_manage_task(target_task_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks
    where public.tasks.id = target_task_id
      and public.tasks.organization_id = private.current_organization_id()
      and (
        private.current_user_is_owner_or_admin()
        or public.tasks.responsible_user_id = private.current_app_user_id()
        or public.tasks.created_by = private.current_app_user_id()
        or (
          public.tasks.project_id is not null
          and private.current_user_can_manage_project(public.tasks.project_id)
        )
      )
  );
$$;

comment on function private.current_user_can_manage_task(uuid) is
  'Escopo de escrita: mesma regra de current_user_can_access_task, mas usando current_user_can_manage_project (não can_access_project) para o caso vinculado a projeto — um gestor só edita tarefas de projetos que gerencia, não apenas vê.';

revoke execute on function private.current_user_can_access_task(uuid) from public;
revoke execute on function private.current_user_can_manage_task(uuid) from public;
grant execute on function private.current_user_can_access_task(uuid) to authenticated;
grant execute on function private.current_user_can_manage_task(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS — tasks
-- ---------------------------------------------------------------------------

alter table tasks enable row level security;

create policy tasks_select_scoped
on tasks
for select
to authenticated
using (private.current_user_can_access_task(id));

-- INSERT only ever happens through public.create_task (next migration),
-- which always sets created_by to the caller's own id — this policy is
-- the RLS-side mirror of that same rule, never trusting a client-supplied
-- created_by.
create policy tasks_insert_scoped
on tasks
for insert
to authenticated
with check (
  organization_id = private.current_organization_id()
  and created_by = private.current_app_user_id()
  and (project_id is null or private.current_user_can_manage_project(project_id))
);

create policy tasks_update_scoped
on tasks
for update
to authenticated
using (private.current_user_can_manage_task(id))
with check (organization_id = private.current_organization_id());

-- No delete policy: tasks are archived/cancelled, never hard-deleted
-- (session prompt: "Ordinary users must not permanently delete tasks or
-- task history").

-- ---------------------------------------------------------------------------
-- RLS — task_recurrence_rules / task_recurrence_occurrences
-- ---------------------------------------------------------------------------

alter table task_recurrence_rules enable row level security;

create policy task_recurrence_rules_select_scoped
on task_recurrence_rules
for select
to authenticated
using (
  organization_id = private.current_organization_id()
  and (
    private.current_user_is_owner_or_admin()
    or (project_id is not null and private.current_user_can_access_project(project_id))
    or project_id is null
  )
);

-- Insert/update restricted to owner/admin or a manager who can manage the
-- rule's project (mirrors tasks.recurrence.manage in the app permission
-- matrix) — never delete, a rule is paused instead (is_paused).
create policy task_recurrence_rules_insert_scoped
on task_recurrence_rules
for insert
to authenticated
with check (
  organization_id = private.current_organization_id()
  and created_by = private.current_app_user_id()
  and (
    private.current_user_is_owner_or_admin()
    or (project_id is not null and private.current_user_can_manage_project(project_id))
  )
);

create policy task_recurrence_rules_update_scoped
on task_recurrence_rules
for update
to authenticated
using (
  organization_id = private.current_organization_id()
  and (
    private.current_user_is_owner_or_admin()
    or (project_id is not null and private.current_user_can_manage_project(project_id))
  )
)
with check (organization_id = private.current_organization_id());

alter table task_recurrence_occurrences enable row level security;

create policy task_recurrence_occurrences_select_scoped
on task_recurrence_occurrences
for select
to authenticated
using (
  exists (
    select 1
    from public.task_recurrence_rules
    where public.task_recurrence_rules.id = task_recurrence_occurrences.rule_id
      and public.task_recurrence_rules.organization_id = private.current_organization_id()
  )
);

create policy task_recurrence_occurrences_insert_scoped
on task_recurrence_occurrences
for insert
to authenticated
with check (
  exists (
    select 1
    from public.task_recurrence_rules
    where public.task_recurrence_rules.id = task_recurrence_occurrences.rule_id
      and public.task_recurrence_rules.organization_id = private.current_organization_id()
      and (
        private.current_user_is_owner_or_admin()
        or (
          public.task_recurrence_rules.project_id is not null
          and private.current_user_can_manage_project(public.task_recurrence_rules.project_id)
        )
      )
  )
);

-- No update/delete policy: an occurrence, once generated, is a permanent
-- historical fact (session prompt: "Preserve the original rule after a
-- generated task is completed").

-- ---------------------------------------------------------------------------
-- RLS — Trello contract tables
-- ---------------------------------------------------------------------------

alter table trello_board_links enable row level security;

create policy trello_board_links_select_scoped
on trello_board_links
for select
to authenticated
using (
  organization_id = private.current_organization_id()
  and (
    private.current_user_is_owner_or_admin()
    or (project_id is not null and private.current_user_can_access_project(project_id))
    or project_id is null
  )
);

-- Connecting a board is an administrative action (creating the real board
-- happens only in Session 2, but the mapping row itself is owner/admin
-- territory even now, same restriction level as project_assignments).
create policy trello_board_links_insert_scoped
on trello_board_links
for insert
to authenticated
with check (
  organization_id = private.current_organization_id()
  and private.current_user_is_owner_or_admin()
);

create policy trello_board_links_update_scoped
on trello_board_links
for update
to authenticated
using (
  organization_id = private.current_organization_id()
  and private.current_user_is_owner_or_admin()
)
with check (organization_id = private.current_organization_id());

alter table task_trello_links enable row level security;

create policy task_trello_links_select_scoped
on task_trello_links
for select
to authenticated
using (private.current_user_can_access_task(task_id));

create policy task_trello_links_insert_scoped
on task_trello_links
for insert
to authenticated
with check (
  private.current_user_is_owner_or_admin()
  and private.current_user_can_manage_task(task_id)
);

create policy task_trello_links_update_scoped
on task_trello_links
for update
to authenticated
using (private.current_user_is_owner_or_admin())
with check (private.current_user_is_owner_or_admin());

alter table task_trello_outbox enable row level security;

-- Only owner/admin can read the operational sync queue — it is internal
-- plumbing, not something an ordinary user needs in their own UI.
create policy task_trello_outbox_select_scoped
on task_trello_outbox
for select
to authenticated
using (
  private.current_user_is_owner_or_admin()
  and exists (
    select 1 from public.tasks
    where public.tasks.id = task_trello_outbox.task_id
      and public.tasks.organization_id = private.current_organization_id()
  )
);

-- Insert is reached only through trg_tasks_enqueue_trello_outbox, firing
-- as whichever role actually mutated the task (security invoker trigger,
-- default) — so the policy must allow anyone who could manage that task,
-- not just owner/admin, or completing a task as a manager would fail here.
create policy task_trello_outbox_insert_via_task_mutation
on task_trello_outbox
for insert
to authenticated
with check (private.current_user_can_manage_task(task_id));

-- No update/delete policy for ordinary roles: this session does not
-- implement a worker that drains the outbox (Day 6, Session 2/3).

-- ---------------------------------------------------------------------------
-- Data API grants — new tables are not auto-exposed on this project since
-- Supabase's 2026-05-30 change (docs/RLS.md seção 11); every grant below
-- mirrors exactly what the RLS policies above already permit for
-- `authenticated`, never broader. `anon` receives nothing, same as every
-- other table in this project.
-- ---------------------------------------------------------------------------

grant select, insert, update on tasks to authenticated;
grant select, insert, update on task_recurrence_rules to authenticated;
grant select, insert on task_recurrence_occurrences to authenticated;
grant select, insert, update on trello_board_links to authenticated;
grant select, insert, update on task_trello_links to authenticated;
grant select, insert on task_trello_outbox to authenticated;

notify pgrst, 'reload schema';
