-- Authentication foundation: give every internal user a place to name
-- their own assistant, and prepare Caio/Rosa as the owner/manager 001
-- pairing once real Supabase Auth exists.
--
-- Scope (Day 3, Session 1): local, reproducible SQL for Supabase/Postgres.
-- No remote Supabase project, no real auth.users row created here — this
-- migration only adds a column the application needs once login is real.
-- `app_users.auth_user_id` (added Day 2, Session 3) already covers the
-- link to Supabase Auth and already has a unique index via its `unique`
-- constraint, so no new index is needed for it here. `app_users.is_active`
-- (added Day 2, Session 1) already covers user status, so no new status
-- column is needed either.

-- ---------------------------------------------------------------------------
-- assistant_name — every internal user names their own AV (docs/DOMAIN.md
-- glossário "Assistente virtual"; REQ-USR-02 in docs/TRACEABILITY.md).
-- Nullable: most employees have not named theirs yet, and naming it is a
-- Day 3+ product feature, not something this migration builds a UI for.
-- Kept as a single column on app_users rather than a new preferences
-- table — one nullable text field does not justify a separate table yet
-- (docs/DEVELOPMENT_WORKFLOW.md/AGENTS.md: no abstraction ahead of need).
-- ---------------------------------------------------------------------------

alter table app_users add column assistant_name text;

comment on column app_users.assistant_name is
  'Nome da assistente virtual pessoal do usuário (ex.: "Rosa" para Caio). Nullable até o usuário escolher um nome; não é usado para autorização.';
