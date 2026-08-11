-- Closes an audit-actor spoofing gap in the audit_logs INSERT policy
-- (Day 5, Session 2 threat review).
--
-- The policy from 20260807000002_rls_isolation.sql
-- (audit_logs_insert_scoped) accepted a row when
-- `actor_user_id is null or actor_user_id = current_app_user_id()` — the
-- `is null` branch was meant to leave room for a future system-authored
-- event, but today there is no trusted backend/service-role path that
-- writes audit_logs (docs/RLS.md seção 4, docs/THREAT_MODEL.md T-04) —
-- every INSERT reaching this table goes through this same
-- `to authenticated` policy. That means any ordinary authenticated user
-- could currently insert an event with `actor_user_id = null` and have it
-- read, in the UI, as system/Rosa-authored rather than attributable to
-- them — undermining the audit trail's core guarantee.
--
-- Fix: require actor_user_id to always equal the caller's own
-- current_app_user_id() — the null branch is removed entirely, not
-- special-cased differently. This means, until a dedicated trusted
-- server/database path exists (docs/RLS.md seção 4's already-documented
-- "ideal" design, still not built), every audit event inserted through
-- this policy is attributable to a real person; there is no
-- client-reachable way to write a null-actor row at all. A narrowly
-- scoped, genuinely trusted exception is introduced in the next migration
-- (protect_owner_role_invariants) for owner-role changes specifically —
-- via a SECURITY DEFINER trigger that inserts directly and bypasses this
-- policy by running as `postgres`, never by relaxing this policy itself.
--
-- Attributing an event to a *different* real user was already rejected
-- before this migration (actor_user_id = current_app_user_id() was
-- already required whenever non-null) — that part is unchanged.
--
-- UPDATE/DELETE remain with no policy at all, same as before — the
-- Session 1 triggers (trg_audit_logs_no_update/trg_audit_logs_no_delete)
-- already reject both unconditionally before RLS is even consulted.

drop policy audit_logs_insert_scoped on audit_logs;

create policy audit_logs_insert_scoped
on audit_logs
for insert
to authenticated
with check (
  organization_id = private.current_organization_id()
  and actor_user_id = private.current_app_user_id()
);

comment on policy audit_logs_insert_scoped on audit_logs is
  'Todo INSERT alcançável por um usuário comum precisa vir com actor_user_id igual à própria identidade autenticada — nunca null, nunca de outra pessoa. Ator nulo/sistema só existe hoje pelo caminho interno e confiável descrito em protect_owner_role_invariants (trigger SECURITY DEFINER, não esta policy).';
