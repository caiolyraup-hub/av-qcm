-- Follow-up to 20260812125330_fix_prevent_code_update_generic_trigger.sql:
-- `npx supabase db advisors --linked --type security` flagged a new WARN,
-- `function_search_path_mutable`, on `public.prevent_code_update` right
-- after that migration — the `create or replace function` there rewrote
-- the function body to fix the real NEW-field bug but did not carry over
-- an explicit `search_path`, and neither did the original
-- 20260807000001_core_schema.sql definition. This function does not
-- schema-qualify any table (it only reads NEW/OLD pseudo-fields and raises
-- a literal string), so there was never an actual injection risk here —
-- but every other function in this project pins `search_path` regardless
-- of whether the specific body needs it, so the advisor is right that this
-- one was the one inconsistent holdout. Fixed the same way as every other
-- function: `set search_path = ''`, `create or replace` (preserves the
-- OID, both existing triggers keep referencing it unchanged).

create or replace function prevent_code_update() returns trigger
language plpgsql
set search_path = ''
as $$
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
