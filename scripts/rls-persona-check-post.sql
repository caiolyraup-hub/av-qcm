-- Runs as its own, separate `supabase db query` invocation, strictly after
-- scripts/rls-persona-check.sql has already reached its `rollback;` and
-- that connection/transaction is closed (see scripts/verify-rls-remote.mjs)
-- — a genuinely new implicit transaction, reading only already-committed
-- state. Confirms the rollback left zero trace of every fixture row,
-- selected by the same f0000000-... namespace used throughout
-- rls-persona-check.sql. `supabase db query -f` only prints the result of
-- the last statement in a file, which is why this lives in its own file
-- instead of appended after `rollback;` in the same one — that would have
-- silently hidden the main pass/fail/sequence result set instead.

select
  (select count(*) from organizations where id::text like 'f0000000-%') as leftover_organizations,
  (select count(*) from app_users where id::text like 'f0000000-%') as leftover_app_users,
  (select count(*) from manager_profiles where id::text like 'f0000000-%') as leftover_manager_profiles,
  (select count(*) from companies where id::text like 'f0000000-%') as leftover_companies,
  (select count(*) from projects where id::text like 'f0000000-%') as leftover_projects,
  (select count(*) from project_assignments where project_id::text like 'f0000000-%') as leftover_project_assignments,
  -- Dia 6, Sessão 1: nenhuma tarefa/regra de recorrência de fixture pode
  -- sobreviver ao rollback também.
  (select count(*) from tasks where organization_id::text like 'f0000000-%') as leftover_tasks,
  (select count(*) from task_recurrence_rules where organization_id::text like 'f0000000-%') as leftover_task_recurrence_rules,
  (select count(*) from task_recurrence_occurrences where rule_id in (
    select id from task_recurrence_rules where organization_id::text like 'f0000000-%'
  )) as leftover_task_recurrence_occurrences,
  (select count(*) from task_trello_outbox where task_id in (
    select id from tasks where organization_id::text like 'f0000000-%'
  )) as leftover_task_trello_outbox,
  -- Dia 6, Sessão 2: nenhum mapeamento de quadro/card de fixture pode
  -- sobreviver ao rollback também.
  (select count(*) from trello_board_links where organization_id::text like 'f0000000-%') as leftover_trello_board_links,
  (select count(*) from task_trello_links where task_id in (
    select id from tasks where organization_id::text like 'f0000000-%'
  )) as leftover_task_trello_links,
  -- Dia 7, Sessão 1: nenhuma conexão/credencial de fixture do Google
  -- Workspace pode sobreviver ao rollback também.
  (select count(*) from google_connections where organization_id::text like 'f0000000-%') as leftover_google_connections,
  (select count(*) from private.google_connection_credentials where connection_id in (
    select id from google_connections where organization_id::text like 'f0000000-%'
  )) as leftover_google_connection_credentials,
  -- Dia 7, Sessão 2: nenhum mapeamento de pasta do Google Drive de
  -- fixture pode sobreviver ao rollback também.
  (select count(*) from google_drive_folders where organization_id::text like 'f0000000-%') as leftover_google_drive_folders,
  -- Dia 7, Sessão 3: nenhum mapeamento de formulário/item do Google Forms
  -- de fixture pode sobreviver ao rollback também.
  (select count(*) from google_forms where organization_id::text like 'f0000000-%') as leftover_google_forms,
  (select count(*) from google_form_items where organization_id::text like 'f0000000-%') as leftover_google_form_items;
