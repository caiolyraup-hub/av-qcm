-- Real bug found while testing public.transfer_project_manager against the
-- linked project's real Postgres (npm run verify:rls, Day 5 Session 3):
-- `update public.projects set current_manager_id = ... where id = ...`
-- failed with `42703: record "new" has no field "manager_code"`, raised
-- from inside `prevent_code_update()` — the shared BEFORE UPDATE trigger
-- function (20260807000001_core_schema.sql) attached to both
-- `manager_profiles` and `projects`.
--
-- The original body combined the table check and the field comparison in
-- one boolean expression:
--
--   if TG_TABLE_NAME = 'manager_profiles' and NEW.manager_code is distinct from OLD.manager_code then
--
-- `NEW`/`OLD` are the generic `record` pseudo-type in a trigger function
-- shared across tables with different columns, so `NEW.manager_code` is
-- only a valid field reference when this trigger is actually firing on
-- `manager_profiles`. The mistaken assumption was that Postgres would
-- short-circuit the `AND` and never evaluate the right-hand side once
-- `TG_TABLE_NAME = 'manager_profiles'` is false — but Postgres explicitly
-- does not guarantee left-to-right short-circuit evaluation order for
-- compound boolean expressions (documented under `CASE`: "this is not
-- proper... if you want to ensure that a sub-expression is not evaluated,
-- the safest method is a CASE"); in practice here, the field lookup for a
-- `record`-typed variable is resolved while evaluating the expression as a
-- whole, and fails immediately regardless of the left operand's value.
--
-- This bug already existed for every previous UPDATE on `projects` (e.g.
-- the salesperson-cannot-change-stage assertion in
-- scripts/rls-persona-check.sql) — it went unnoticed because those updates
-- were already *expected* to raise an exception for an unrelated reason
-- (trg_projects_restrict_salesperson_fields), so "an exception was raised"
-- still read as a passing test, masking which trigger actually raised it.
-- It surfaced for real only now, on the first *authorized* UPDATE this
-- project has ever issued against `projects.current_manager_id`
-- (public.transfer_project_manager, 20260812124559_create_project_
-- workflow_functions.sql).
--
-- Fix: replace the single combined boolean expression with two separate,
-- nested `IF ... THEN ... END IF` blocks per table. This is not a
-- stylistic change — nesting turns each field access into its own PL/pgSQL
-- statement, only reached (and only compiled/evaluated) when control flow
-- actually enters that branch, which is the standard, documented way to
-- avoid this exact class of bug in a generic multi-table trigger function.
-- Uses `create or replace function`, which preserves the function's OID —
-- both existing triggers (trg_manager_profiles_immutable_code,
-- trg_projects_immutable_code) keep referencing it unchanged.

create or replace function prevent_code_update() returns trigger
language plpgsql as $$
begin
  if TG_TABLE_NAME = 'manager_profiles' then
    if NEW.manager_code is distinct from OLD.manager_code then
      raise exception 'manager_code is immutable and cannot be changed after creation';
    end if;
    return NEW;
  end if;

  if TG_TABLE_NAME = 'projects' then
    if NEW.project_code is distinct from OLD.project_code then
      raise exception 'project_code is immutable and cannot be changed after creation';
    end if;
    return NEW;
  end if;

  return NEW;
end;
$$;
