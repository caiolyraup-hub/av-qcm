-- Adds the six foreign-key indexes flagged by
-- `npx supabase db advisors --linked --type performance` (unindexed_foreign_keys,
-- INFO) against the linked project, verified by reading each constraint
-- directly before adding anything — no index added here is a guess.
--
-- Six advisor findings, five new indexes (one composite index covers two
-- of the six by leftmost-prefix, avoiding a redundant extra single-column
-- index):
--   * audit_logs.related_user_id            -> idx_audit_logs_related_user_id
--   * onboarding_records.confirmed_by       -> idx_onboarding_records_confirmed_by
--   * project_assignments.assigned_by       -> idx_project_assignments_assigned_by
--   * projects.company_id                   -> idx_projects_company_id
--   * projects (decision_maker_id, company_id) [composite FK
--     projects_decision_maker_company_fk]   -> idx_projects_decision_maker_id_company_id
--   * projects.decision_maker_id [single-column FK
--     projects_decision_maker_id_fkey]      -> covered by the same composite
--     index above via its leftmost column (decision_maker_id) — a
--     standalone (decision_maker_id) index would be a pure duplicate
--     prefix of the composite one, so it is intentionally not created.
--
-- No existing index is touched or removed — the operational tables are
-- still empty (docs/SUPABASE_REMOTE.md), so `unused_index` INFO findings
-- have no real workload evidence yet and are left alone (AGENTS.md seção
-- 6: no unrequested cleanup).

create index idx_audit_logs_related_user_id on audit_logs (related_user_id);

create index idx_onboarding_records_confirmed_by on onboarding_records (confirmed_by);

create index idx_project_assignments_assigned_by on project_assignments (assigned_by);

create index idx_projects_company_id on projects (company_id);

create index idx_projects_decision_maker_id_company_id on projects (decision_maker_id, company_id);
