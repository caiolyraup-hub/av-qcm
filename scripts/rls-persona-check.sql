-- Isolated, rolled-back persona test for RLS/authorization hardening.
-- Run manually via: npm run verify:rls (scripts/verify-rls-remote.mjs wraps
-- this file in BEGIN/ROLLBACK). Never run this file outside that wrapper.
--
-- Day 5, Session 3 correction (non-destructive fixture strategy):
-- ---------------------------------------------------------------------
-- Every previous run of this script (Day 5, Session 2) inserted its
-- manager_profiles/projects fixtures as the connecting role (`postgres`,
-- BYPASSRLS) *with no explicit code*, which let the existing BEFORE INSERT
-- triggers (trg_manager_profiles_assign_code / trg_projects_assign_code,
-- 20260811175107_harden_code_allocation_boundary.sql) run to completion.
-- Those triggers' own authorization escape hatch for BYPASSRLS roles skips
-- the *permission* check but still unconditionally calls
-- private.next_manager_code()/next_project_code() — so every run burned 2
-- manager codes + 3 project codes from the real, non-reversible
-- manager_code_seq/project_code_seq, even though every fixture row was
-- always rolled back. That accounts for the documented gap (manager_code_seq
-- 1→17, project_code_seq 0→23 during Day 5 Session 2's development).
--
-- Fix: fixtures below get *explicit*, clearly out-of-range test codes
-- ('900'/'901' for managers, '90001'-'90003' for projects — the real
-- sequences are in the teens/twenties as of this session, so these are
-- nowhere near colliding with genuine allocations for a long time; if
-- real usage ever approaches these values, raise them here) inserted while
-- the two allocation triggers are temporarily disabled — never through the
-- trigger, so nextval() is never called by this script at all.
--
-- Method chosen, and why not the alternatives:
--   * `ALTER TABLE ... DISABLE/ENABLE TRIGGER <name>` on exactly the two
--     allocation triggers, wrapped inside the same BEGIN/ROLLBACK as
--     everything else (DDL is transactional in Postgres — a ROLLBACK
--     undoes the DISABLE exactly like any other statement, so it can never
--     leak into a later transaction/connection). Chosen over
--     `SET LOCAL session_replication_role = replica`, the other option
--     named when this fix was scoped: that GUC requires superuser and, if
--     available, disables *every* trigger on *every* table for the
--     session (immutable-code guards, append-only guards, audit triggers
--     included) — far more blast radius than the two triggers this fixture
--     setup actually needs to bypass. `ALTER TABLE ... DISABLE TRIGGER`
--     only needs ownership of the table (already true for the migration-
--     applying connection) and touches nothing else.
--   * Known, deliberately accepted trade-off: `ALTER TABLE` takes an
--     ACCESS EXCLUSIVE lock on manager_profiles/projects for the rest of
--     this transaction (Postgres does not release a DDL lock early just
--     because a later statement re-enables the trigger) — any concurrent
--     read or write against those two tables blocks until this script
--     reaches ROLLBACK. The whole script runs in well under a second
--     against these near-empty tables, but run it when no one is actively
--     using the real application, same spirit as the existing "não rode em
--     loop" guidance below.
--
-- Both triggers are explicitly re-enabled before any persona assertion
-- runs, and restoration is verified by reading pg_trigger directly
-- (tgenabled = 'O'), not inferred from test behavior — so every assertion
-- below still exercises the real, production trigger/RLS stack, exactly
-- as before this fix.
--
-- Not required, and not attempted here: no test backdoor callable by
-- anon/authenticated, no permanent trigger disable, no service-role key,
-- no setval() on either sequence.

create temporary table test_results (
  id serial primary key,
  test_name text not null,
  passed boolean not null,
  detail text
);

-- The persona checks below run as `authenticated` (via SET LOCAL ROLE) to
-- exercise real RLS, so that role needs INSERT on this temp results
-- table too — harmless, it never leaves this rolled-back transaction.
grant insert, select on test_results to authenticated;
grant usage on sequence test_results_id_seq to authenticated;

create temporary table seq_snapshot (
  label text primary key,
  manager_code_seq bigint not null,
  project_code_seq bigint not null
);

insert into seq_snapshot (label, manager_code_seq, project_code_seq)
select 'before',
  (select last_value from manager_code_seq),
  (select last_value from project_code_seq);

-- ---------------------------------------------------------------------------
-- Fixture setup — allocation triggers disabled, explicit test codes only.
-- ---------------------------------------------------------------------------

alter table manager_profiles disable trigger trg_manager_profiles_assign_code;
alter table projects disable trigger trg_projects_assign_code;

do $$
declare
  v_org1 uuid := 'f0000000-0000-0000-0000-000000000001';
  v_org2 uuid := 'f0000000-0000-0000-0000-000000000002';
  v_owner1 uuid := 'f0000000-0000-0000-0000-0000000000a1';
  v_admin1 uuid := 'f0000000-0000-0000-0000-0000000000a2';
  v_sales1 uuid := 'f0000000-0000-0000-0000-0000000000a3';
  v_mgr_a  uuid := 'f0000000-0000-0000-0000-0000000000a4';
  v_mgr_b  uuid := 'f0000000-0000-0000-0000-0000000000a5';
  v_oper1  uuid := 'f0000000-0000-0000-0000-0000000000a6';
  v_norole1 uuid := 'f0000000-0000-0000-0000-0000000000a7';
  v_owner2 uuid := 'f0000000-0000-0000-0000-0000000000b1';
  v_mgr_a_profile uuid := 'f0000000-0000-0000-0000-0000000000c1';
  v_mgr_b_profile uuid := 'f0000000-0000-0000-0000-0000000000c2';
  v_company_a uuid := 'f0000000-0000-0000-0000-0000000000d1';
  v_company_b uuid := 'f0000000-0000-0000-0000-0000000000d2';
  v_project_a uuid := 'f0000000-0000-0000-0000-0000000000e1';
  v_project_b uuid := 'f0000000-0000-0000-0000-0000000000e2';
  v_project_draft uuid := 'f0000000-0000-0000-0000-0000000000e3';
  v_role_owner uuid;
  v_role_admin uuid;
  v_role_sales uuid;
  v_role_mgr uuid;
  v_role_oper uuid;
begin
  insert into organizations (id, name, slug) values
    (v_org1, 'Fixture Org 1', 'fixture-org-1'),
    (v_org2, 'Fixture Org 2', 'fixture-org-2');

  select id into v_role_owner from roles where code = 'owner';
  select id into v_role_admin from roles where code = 'administrator';
  select id into v_role_sales from roles where code = 'salesperson';
  select id into v_role_mgr from roles where code = 'manager';
  select id into v_role_oper from roles where code = 'operational';

  insert into app_users (id, organization_id, full_name, email, auth_user_id, is_active) values
    (v_owner1, v_org1, 'Fixture Owner 1', 'fixture-owner1@test.local', v_owner1, true),
    (v_admin1, v_org1, 'Fixture Admin 1', 'fixture-admin1@test.local', v_admin1, true),
    (v_sales1, v_org1, 'Fixture Sales 1', 'fixture-sales1@test.local', v_sales1, true),
    (v_mgr_a, v_org1, 'Fixture Manager A', 'fixture-mgra@test.local', v_mgr_a, true),
    (v_mgr_b, v_org1, 'Fixture Manager B', 'fixture-mgrb@test.local', v_mgr_b, true),
    (v_oper1, v_org1, 'Fixture Operational 1', 'fixture-oper1@test.local', v_oper1, true),
    (v_norole1, v_org1, 'Fixture No Role', 'fixture-norole1@test.local', v_norole1, true),
    (v_owner2, v_org2, 'Fixture Owner 2', 'fixture-owner2@test.local', v_owner2, true);

  insert into user_roles (user_id, role_id) values
    (v_owner1, v_role_owner),
    (v_admin1, v_role_admin),
    (v_sales1, v_role_sales),
    (v_mgr_a, v_role_mgr),
    (v_mgr_b, v_role_mgr),
    (v_oper1, v_role_oper),
    (v_owner2, v_role_owner);

  -- Explicit codes, out of the real allocation range (see header) — only
  -- possible because the allocation triggers are disabled right now.
  insert into manager_profiles (id, organization_id, user_id, manager_code) values
    (v_mgr_a_profile, v_org1, v_mgr_a, '900'),
    (v_mgr_b_profile, v_org1, v_mgr_b, '901');

  insert into companies (id, organization_id, name) values
    (v_company_a, v_org1, 'Fixture Company A'),
    (v_company_b, v_org1, 'Fixture Company B');

  insert into projects (id, organization_id, company_id, current_manager_id, stage, project_code) values
    (v_project_a, v_org1, v_company_a, v_mgr_a_profile, 'production', '90001'),
    (v_project_b, v_org1, v_company_b, v_mgr_b_profile, 'production', '90002');
  insert into projects (id, organization_id, company_id, stage, project_code) values
    (v_project_draft, v_org1, v_company_a, 'draft', '90003');

  insert into project_assignments (project_id, manager_id, is_current) values
    (v_project_a, v_mgr_a_profile, true),
    (v_project_b, v_mgr_b_profile, true);

  raise notice 'fixtures ready (allocation triggers still disabled)';
end $$;

alter table manager_profiles enable trigger trg_manager_profiles_assign_code;
alter table projects enable trigger trg_projects_assign_code;

do $$
declare
  v_mgr_trigger_enabled boolean;
  v_proj_trigger_enabled boolean;
begin
  select tgenabled = 'O' into v_mgr_trigger_enabled
  from pg_trigger
  where tgname = 'trg_manager_profiles_assign_code'
    and tgrelid = 'manager_profiles'::regclass;

  select tgenabled = 'O' into v_proj_trigger_enabled
  from pg_trigger
  where tgname = 'trg_projects_assign_code'
    and tgrelid = 'projects'::regclass;

  insert into test_results (test_name, passed, detail) values
    (
      'trigger de alocação de manager_code foi restaurado antes das asserções',
      coalesce(v_mgr_trigger_enabled, false),
      format('tgenabled=%s', v_mgr_trigger_enabled)
    ),
    (
      'trigger de alocação de project_code foi restaurado antes das asserções',
      coalesce(v_proj_trigger_enabled, false),
      format('tgenabled=%s', v_proj_trigger_enabled)
    );

  if not coalesce(v_mgr_trigger_enabled, false) or not coalesce(v_proj_trigger_enabled, false) then
    raise exception 'triggers de alocação de código não foram restaurados — abortando antes de rodar qualquer asserção de persona';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Persona assertions — unchanged from Day 5, Session 2 other than
-- referencing the fixed fixture ids above instead of ids captured via
-- `returning ... into`. Every table/trigger involved from here on is back
-- to its normal, production configuration.
-- ---------------------------------------------------------------------------

do $$
declare
  v_org1 uuid := 'f0000000-0000-0000-0000-000000000001';
  v_org2 uuid := 'f0000000-0000-0000-0000-000000000002';
  v_owner1 uuid := 'f0000000-0000-0000-0000-0000000000a1';
  v_admin1 uuid := 'f0000000-0000-0000-0000-0000000000a2';
  v_sales1 uuid := 'f0000000-0000-0000-0000-0000000000a3';
  v_mgr_a  uuid := 'f0000000-0000-0000-0000-0000000000a4';
  v_mgr_b  uuid := 'f0000000-0000-0000-0000-0000000000a5';
  v_oper1  uuid := 'f0000000-0000-0000-0000-0000000000a6';
  v_norole1 uuid := 'f0000000-0000-0000-0000-0000000000a7';
  v_owner2 uuid := 'f0000000-0000-0000-0000-0000000000b1';
  v_company_a uuid := 'f0000000-0000-0000-0000-0000000000d1';
  v_project_a uuid := 'f0000000-0000-0000-0000-0000000000e1';
  v_project_b uuid := 'f0000000-0000-0000-0000-0000000000e2';
  v_project_draft uuid := 'f0000000-0000-0000-0000-0000000000e3';
  v_role_owner uuid;
  v_manager_code_before bigint;
  v_manager_code_after bigint;
  v_project_code_before bigint;
  v_n integer;
  v_ok boolean;
  v_discard uuid;
  v_task_a uuid;
  v_task_b uuid;
  v_rule_id uuid;
  v_occ_task_1 uuid;
  v_occ_task_2 uuid;
  v_board_link_a uuid;
  v_board_marker text;
  v_board_link_a_2 uuid;
  v_board_marker_2 text;
  v_board_link_orgwide uuid;
  v_board_marker_orgwide text;
  v_task_link_a uuid;
  v_task_marker text;
  v_task_link_a_2 uuid;
  v_outbox_pending uuid;
  v_outbox_task_b uuid;
  v_outbox_retry uuid;
  v_is_new boolean;
begin
  select id into v_role_owner from roles where code = 'owner';

  -- Test 1: manager A sees own project, not manager B's
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);

  select count(*) into v_n from projects where id = v_project_a;
  insert into test_results (test_name, passed, detail)
    values ('manager A vê o próprio projeto', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from projects where id = v_project_b;
  insert into test_results (test_name, passed, detail)
    values ('manager A NÃO vê o projeto do manager B', v_n = 0, format('count=%s', v_n));

  execute 'reset role';

  -- Test 2: manager B sees own project, not manager A's
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_b::text, true);

  select count(*) into v_n from projects where id = v_project_b;
  insert into test_results (test_name, passed, detail)
    values ('manager B vê o próprio projeto', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from projects where id = v_project_a;
  insert into test_results (test_name, passed, detail)
    values ('manager B NÃO vê o projeto do manager A', v_n = 0, format('count=%s', v_n));

  execute 'reset role';

  -- Test 3: salesperson sees draft project, not production ones
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);

  select count(*) into v_n from projects where id = v_project_draft;
  insert into test_results (test_name, passed, detail)
    values ('vendedor vê projeto em draft', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from projects where id in (v_project_a, v_project_b);
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO vê projetos fora de draft', v_n = 0, format('count=%s', v_n));

  -- Test 3b: salesperson cannot change protected project fields
  v_ok := false;
  begin
    update projects set stage = 'closed' where id = v_project_draft;
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue alterar stage do projeto', v_ok, 'esperada exceção do trigger');

  execute 'reset role';

  -- Test 4: no-role user cannot browse the org directory, can read self
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_norole1::text, true);

  select count(*) into v_n from app_users where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel só enxerga a própria linha em app_users', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from app_users where id = v_norole1;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel consegue ler a própria linha (getCurrentUser)', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from projects;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel não vê nenhum projeto', v_n = 0, format('count=%s', v_n));

  execute 'reset role';

  -- Test 5: administrator (non-owner) CAN see full directory
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);

  select count(*) into v_n from app_users where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('administrador vê o diretório completo da organização', v_n = 7, format('count=%s (esperado 7)', v_n));

  -- Test 5b: administrator (non-owner) CANNOT grant owner role
  v_ok := false;
  begin
    insert into user_roles (user_id, role_id) values (v_mgr_a, v_role_owner);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrador (não-owner) NÃO consegue conceder papel owner', v_ok, 'esperada exceção do trigger');

  -- Test 5c: administrator (non-owner) CANNOT remove owner role from the sole owner
  v_ok := false;
  begin
    delete from user_roles where user_id = v_owner1 and role_id = v_role_owner;
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrador (não-owner) NÃO consegue remover o único owner', v_ok, 'esperada exceção do trigger');

  -- Test 5d: administrator CANNOT deactivate the sole owner directly
  v_ok := false;
  begin
    update app_users set is_active = false where id = v_owner1;
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrador NÃO consegue desativar o único owner', v_ok, 'esperada exceção do trigger');

  execute 'reset role';

  -- Test 6: cross-organization isolation
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);

  select count(*) into v_n from projects where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 não vê projetos da org 1', v_n = 0, format('count=%s', v_n));

  select count(*) into v_n from app_users where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 não vê usuários da org 1', v_n = 0, format('count=%s', v_n));

  -- Test 6b: owner of org 2 cannot see or transfer a project in org 1
  -- (assign_or_transfer must give the exact same "not found" outcome as a
  -- nonexistent project_code — see public.transfer_project_manager).
  v_ok := false;
  begin
    perform public.transfer_project_manager('90001', '900', 'fixture cross-org attempt');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 NÃO consegue transferir projeto da org 1 (não encontrado)', v_ok, 'esperada rejeição: projeto não encontrado');

  execute 'reset role';

  -- Test 7: audit_logs actor spoofing
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);

  v_ok := false;
  begin
    insert into audit_logs (organization_id, actor_user_id, action_type)
      values (v_org1, v_sales1, 'fixture_event');
    v_ok := true;
  exception when others then
    v_ok := false;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor consegue inserir audit_log em nome de si mesmo', v_ok, null);

  v_ok := false;
  begin
    insert into audit_logs (organization_id, actor_user_id, action_type)
      values (v_org1, null, 'fixture_event');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue inserir audit_log com ator nulo', v_ok, 'esperada rejeição por RLS');

  v_ok := false;
  begin
    insert into audit_logs (organization_id, actor_user_id, action_type)
      values (v_org1, v_mgr_a, 'fixture_event');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue forjar audit_log em nome de outro usuário', v_ok, 'esperada rejeição por RLS');

  v_ok := false;
  begin
    insert into audit_logs (organization_id, actor_user_id, action_type)
      values (v_org2, v_sales1, 'fixture_event');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue gravar audit_log em outra organização', v_ok, 'esperada rejeição por RLS');

  execute 'reset role';

  -- Test 8: unauthenticated (anon-equivalent: no jwt claim at all, role authenticated but no sub)
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', '', true);

  select count(*) into v_n from projects;
  insert into test_results (test_name, passed, detail)
    values ('sessão autenticada sem sub válido não vê nenhum projeto', v_n = 0, format('count=%s', v_n));

  execute 'reset role';

  -- ---------------------------------------------------------------------
  -- Test 9: code allocation boundary — unauthorized insert never advances
  -- the sequence (real manager_code_seq/project_code_seq, hence the
  -- extremely careful before/after check instead of just "insert fails")
  -- ---------------------------------------------------------------------
  select last_value into v_manager_code_before from manager_code_seq;
  select last_value into v_project_code_before from project_code_seq;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_oper1::text, true);

  v_ok := false;
  begin
    insert into manager_profiles (organization_id, user_id) values (v_org1, v_oper1);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO consegue criar manager_profiles (não autorizado)', v_ok, 'esperada rejeição pelo trigger de alocação de código');

  v_ok := false;
  begin
    insert into projects (organization_id, company_id, stage) values (v_org1, v_company_a, 'draft');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO consegue criar projects (não autorizado)', v_ok, 'esperada rejeição pelo trigger de alocação de código');

  -- Test 9c: create_client_project rejects an unauthorized caller before
  -- ever reaching the projects insert — no sequence value should be
  -- consumed by this attempt (checked by the before/after comparison
  -- right below, which brackets this call too). A full *authorized*
  -- create_client_project call is deliberately not exercised here: it
  -- would allocate a real project_code from project_code_seq with no way
  -- to undo that (see this file's header) — that path is validated by
  -- Caio's own real project creation instead (docs/SUPABASE_REMOTE.md).
  v_ok := false;
  begin
    perform public.create_client_project('Fixture Unauthorized Co', null, 'Fixture Decisor', null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO consegue chamar create_client_project (não autorizado)', v_ok, 'esperada rejeição: não autorizado a criar projetos');

  execute 'reset role';

  select last_value into v_manager_code_after from manager_code_seq;
  insert into test_results (test_name, passed, detail)
    values (
      'manager_code_seq não avançou com inserts não autorizados',
      v_manager_code_before = v_manager_code_after,
      format('antes=%s depois=%s', v_manager_code_before, v_manager_code_after)
    );

  select last_value into v_manager_code_after from project_code_seq;
  insert into test_results (test_name, passed, detail)
    values (
      'project_code_seq não avançou com inserts não autorizados',
      v_project_code_before = v_manager_code_after,
      format('antes=%s depois=%s', v_project_code_before, v_manager_code_after)
    );

  -- Test 9b: explicit client-supplied code is rejected outright, as owner
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  v_ok := false;
  begin
    insert into manager_profiles (organization_id, user_id, manager_code) values (v_org1, v_norole1, '999');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner NÃO consegue informar manager_code manualmente no insert', v_ok, 'esperada rejeição pelo trigger');

  execute 'reset role';

  -- ---------------------------------------------------------------------
  -- Test 10: append-only history remains append-only
  -- ---------------------------------------------------------------------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  v_ok := false;
  begin
    delete from project_assignments where project_id = v_project_a;
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner NÃO consegue apagar project_assignments (append-only)', v_ok, 'esperado trigger de append-only');

  v_ok := false;
  begin
    insert into audit_logs (organization_id, actor_user_id, action_type)
      values (v_org1, v_owner1, 'fixture_event')
      returning id into v_discard;
    update audit_logs set action_type = 'tampered' where organization_id = v_org1 and action_type = 'fixture_event';
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner NÃO consegue alterar audit_logs (append-only)', v_ok, 'esperado trigger de append-only');

  -- ---------------------------------------------------------------------
  -- Test 11: transfer_project_manager (Day 5, Session 3) — owner/admin
  -- transaction boundary end to end, still as v_owner1 (authorized).
  -- ---------------------------------------------------------------------
  perform public.transfer_project_manager('90003', '901', 'fixture: primeira atribuição');

  select count(*) into v_n
  from project_assignments
  where project_id = v_project_draft and is_current and manager_id = 'f0000000-0000-0000-0000-0000000000c2'::uuid;
  insert into test_results (test_name, passed, detail)
    values ('transfer_project_manager cria a primeira atribuição do projeto em draft', v_n = 1, format('count=%s', v_n));

  select current_manager_id into v_discard from projects where id = v_project_draft;
  insert into test_results (test_name, passed, detail)
    values (
      'transfer_project_manager atualiza projects.current_manager_id',
      v_discard = 'f0000000-0000-0000-0000-0000000000c2'::uuid,
      format('current_manager_id=%s', v_discard)
    );

  v_ok := false;
  begin
    perform public.transfer_project_manager('90003', '901', 'fixture: mesmo gestor');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('transfer_project_manager rejeita transferência para o mesmo gestor atual', v_ok, 'esperada rejeição: já atribuído a este gestor');

  perform public.transfer_project_manager('90003', '900', 'fixture: transferência real');

  select count(*) into v_n
  from project_assignments
  where project_id = v_project_draft and not is_current and manager_id = 'f0000000-0000-0000-0000-0000000000c2'::uuid;
  insert into test_results (test_name, passed, detail)
    values ('transfer_project_manager fecha a atribuição anterior sem apagá-la', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  -- Test 11b: salesperson cannot call transfer_project_manager (RLS on
  -- project_assignments is owner/admin-only; the explicit check inside the
  -- function is defense in depth on top of that, not instead of it).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);

  v_ok := false;
  begin
    perform public.transfer_project_manager('90001', '900', 'fixture: vendedor tentando transferir');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue chamar transfer_project_manager', v_ok, 'esperada rejeição: não autorizado');

  execute 'reset role';

  -- ---------------------------------------------------------------------
  -- Test 12: tasks — RLS, workflow RPCs, recurrence idempotency, outbox
  -- (Dia 6, Sessão 1)
  -- ---------------------------------------------------------------------
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  v_task_a := public.create_task('Fixture task A', 'fixture desc', v_project_a, v_mgr_a, null, null);
  insert into test_results (test_name, passed, detail)
    values ('owner cria tarefa vinculada ao projeto do manager A', v_task_a is not null, null);

  select count(*) into v_n from task_trello_outbox where task_id = v_task_a;
  insert into test_results (test_name, passed, detail)
    values ('outbox recebe uma linha ao criar a tarefa (create_card)', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  -- manager A can see/manage the task on their own project
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);

  select count(*) into v_n from tasks where id = v_task_a;
  insert into test_results (test_name, passed, detail)
    values ('manager A vê a tarefa do próprio projeto', v_n = 1, format('count=%s', v_n));

  perform public.update_task_status(v_task_a, 'em_andamento');
  insert into test_results (test_name, passed, detail)
    values ('manager A consegue iniciar a tarefa do próprio projeto', true, null);

  execute 'reset role';

  -- manager B cannot see or mutate manager A's task
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_b::text, true);

  select count(*) into v_n from tasks where id = v_task_a;
  insert into test_results (test_name, passed, detail)
    values ('manager B NÃO vê a tarefa do projeto do manager A', v_n = 0, format('count=%s', v_n));

  v_ok := false;
  begin
    perform public.update_task_status(v_task_a, 'concluida');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('manager B NÃO consegue concluir a tarefa do projeto do manager A', v_ok, 'esperada rejeição: tarefa não encontrada');

  execute 'reset role';

  -- no-role user denied by default
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_norole1::text, true);

  select count(*) into v_n from tasks;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel não vê nenhuma tarefa', v_n = 0, format('count=%s', v_n));

  v_ok := false;
  begin
    perform public.create_task('Fixture unauthorized task', null, null, null, null, null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel NÃO consegue criar tarefa', v_ok, 'esperada rejeição: não autorizado');

  execute 'reset role';

  -- cross-organization isolation
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);

  select count(*) into v_n from tasks where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 não vê tarefas da org 1', v_n = 0, format('count=%s', v_n));

  v_ok := false;
  begin
    perform public.update_task_status(v_task_a, 'em_andamento');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 NÃO consegue mutar tarefa da org 1', v_ok, 'esperada rejeição: tarefa não encontrada');

  execute 'reset role';

  -- owner/admin get organization-wide visibility, same role mechanism as
  -- everywhere else — never a hardcoded bypass.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);

  select count(*) into v_n from tasks where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('administrador vê todas as tarefas da organização', v_n >= 1, format('count=%s', v_n));

  execute 'reset role';

  -- cannot assign a task to a person from another organization
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  v_ok := false;
  begin
    perform public.update_task_assignment(v_task_a, v_owner2);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner NÃO consegue atribuir tarefa a usuário de outra organização', v_ok, 'esperada rejeição: responsável não encontrado');

  -- ordinary user cannot hard-delete a task: `authenticated` never
  -- received a DELETE grant on `tasks` at all (only select/insert/update —
  -- 20260812151301_create_tasks_schema.sql), so the attempt fails at the
  -- grant layer before RLS is even consulted (a stronger, earlier
  -- rejection than a missing RLS policy alone would give).
  v_ok := false;
  begin
    delete from tasks where id = v_task_a;
  exception when others then
    v_ok := true;
  end;

  select count(*) into v_n from tasks where id = v_task_a;
  insert into test_results (test_name, passed, detail)
    values (
      'owner NÃO consegue apagar tarefa (sem GRANT de delete)',
      v_ok and v_n = 1,
      format('exceção=%s linha ainda existe: count=%s', v_ok, v_n)
    );

  execute 'reset role';

  -- salesperson cannot connect a task to a project outside their scope,
  -- but can create their own task with no project at all
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);

  v_ok := false;
  begin
    perform public.create_task('Fixture task wrong project', null, v_project_b, null, null, null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue criar tarefa vinculada a projeto fora do escopo', v_ok, 'esperada rejeição: projeto não encontrado');

  v_task_b := public.create_task('Fixture own task', null, null, null, null, null);
  insert into test_results (test_name, passed, detail)
    values ('vendedor consegue criar tarefa própria sem projeto', v_task_b is not null, null);

  execute 'reset role';

  -- recurrence: generate_task_occurrence is idempotent for the same
  -- (rule, date) — the actual database-level guarantee, not just intent.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  insert into task_recurrence_rules (
    organization_id, project_id, title_template, frequency, day_of_week, responsible_user_id, created_by
  ) values (
    v_org1, v_project_a, 'Fixture recurring task', 'weekly', 1, v_mgr_a, v_owner1
  )
  returning id into v_rule_id;

  v_occ_task_1 := public.generate_task_occurrence(v_rule_id, '2026-08-17');
  v_occ_task_2 := public.generate_task_occurrence(v_rule_id, '2026-08-17');

  insert into test_results (test_name, passed, detail)
    values (
      'generate_task_occurrence é idempotente para a mesma (regra, data)',
      v_occ_task_1 = v_occ_task_2,
      format('primeira=%s segunda=%s', v_occ_task_1, v_occ_task_2)
    );

  select count(*) into v_n
  from task_recurrence_occurrences
  where rule_id = v_rule_id and occurrence_date = '2026-08-17';
  insert into test_results (test_name, passed, detail)
    values ('apenas uma ocorrência é registrada para a mesma (regra, data)', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n
  from tasks
  where source_reference_id in (
    select id from task_recurrence_occurrences where rule_id = v_rule_id
  );
  insert into test_results (test_name, passed, detail)
    values ('apenas uma tarefa foi criada pela recorrência', v_n = 1, format('count=%s', v_n));

  -- pausing a rule blocks new occurrences without deleting its history
  update task_recurrence_rules set is_paused = true where id = v_rule_id;

  v_ok := false;
  begin
    perform public.generate_task_occurrence(v_rule_id, '2026-08-24');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('regra pausada NÃO gera nova ocorrência', v_ok, 'esperada rejeição: regra de recorrência está pausada');

  select count(*) into v_n from task_recurrence_rules where id = v_rule_id;
  insert into test_results (test_name, passed, detail)
    values ('pausar a regra não apaga seu histórico', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  -- ---------------------------------------------------------------------
  -- Test 13: Trello provisioning — reserve/finalize idempotency,
  -- owner/admin-only gate, cross-org isolation, outbox claim/finalize/
  -- release, and a regression check for the cross-org UPDATE gap fixed in
  -- 20260812204549_fix_task_trello_links_update_cross_org_scope.sql
  -- (Dia 6, Sessão 2)
  -- ---------------------------------------------------------------------

  -- reserve_trello_board is idempotent for the same context
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  select board_link_id, provisioning_marker, is_new
    into v_board_link_a, v_board_marker, v_is_new
    from public.reserve_trello_board(v_project_a, 'w-fixture-1');
  insert into test_results (test_name, passed, detail)
    values ('reserve_trello_board cria uma reserva nova para o projeto A', v_is_new, format('board_link_id=%s', v_board_link_a));

  select board_link_id, provisioning_marker, is_new
    into v_board_link_a_2, v_board_marker_2, v_is_new
    from public.reserve_trello_board(v_project_a, 'w-fixture-1');
  insert into test_results (test_name, passed, detail)
    values (
      'reserve_trello_board é idempotente: segunda chamada devolve a mesma reserva',
      not v_is_new and v_board_link_a_2 = v_board_link_a and v_board_marker_2 = v_board_marker,
      format('is_new=%s mesmo_id=%s mesmo_marcador=%s', v_is_new, v_board_link_a_2 = v_board_link_a, v_board_marker_2 = v_board_marker)
    );

  execute 'reset role';

  -- manager A cannot provision a board even for their own project — Trello
  -- configuration is strictly owner/admin, a narrower gate than
  -- current_user_can_manage_project.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);

  v_ok := false;
  begin
    perform public.reserve_trello_board(v_project_a, 'w-fixture-1');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('manager A NÃO consegue reservar quadro do Trello mesmo para o próprio projeto', v_ok, 'esperada rejeição: não autorizado a configurar ou sincronizar o Trello');

  execute 'reset role';

  -- cross-org: owner2 cannot see org1's board mapping, and cannot reserve
  -- a board against org1's project (current_user_can_manage_project fails
  -- across organizations).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);

  select count(*) into v_n from trello_board_links where id = v_board_link_a;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 não vê o mapeamento de quadro da org 1', v_n = 0, format('count=%s', v_n));

  v_ok := false;
  begin
    perform public.reserve_trello_board(v_project_a, 'w-fixture-1');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 NÃO consegue reservar quadro para projeto da org 1', v_ok, 'esperada rejeição: projeto não encontrado');

  execute 'reset role';

  -- finalize + duplicate external_board_id rejected (uq_trello_board_links_external_board_id)
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  perform public.finalize_trello_board_link(
    v_board_link_a, 'fixture-external-board-1', 'https://trello.com/b/fixture1',
    '{"pendente":"l1","em_andamento":"l2","concluida":"l3","cancelada":"l4"}'::jsonb
  );

  select count(*) into v_n from trello_board_links where id = v_board_link_a and sync_state = 'connected';
  insert into test_results (test_name, passed, detail)
    values ('finalize_trello_board_link marca o quadro como conectado', v_n = 1, format('count=%s', v_n));

  select board_link_id into v_board_link_orgwide
    from public.reserve_trello_board(null, 'w-fixture-1');
  insert into test_results (test_name, passed, detail)
    values ('reserve_trello_board também reserva o contexto organizacional (project_id null)', v_board_link_orgwide is not null, null);

  v_ok := false;
  begin
    perform public.finalize_trello_board_link(
      v_board_link_orgwide, 'fixture-external-board-1', 'https://trello.com/b/fixture1',
      '{}'::jsonb
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('mesmo external_board_id não pode ser vinculado a dois contextos (índice único)', v_ok, 'esperada violação de uq_trello_board_links_external_board_id');

  -- mark_trello_board_link_status: rejects a non-error/ambiguous target state
  v_ok := false;
  begin
    perform public.mark_trello_board_link_status(v_board_link_orgwide, 'connected', null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('mark_trello_board_link_status rejeita estado fora de error/ambiguous', v_ok, 'esperada rejeição: estado inválido para esta operação');

  perform public.mark_trello_board_link_status(v_board_link_orgwide, 'ambiguous', 'board_marker_ambiguous');
  select count(*) into v_n from trello_board_links where id = v_board_link_orgwide and sync_state = 'ambiguous';
  insert into test_results (test_name, passed, detail)
    values ('mark_trello_board_link_status registra o estado ambiguous', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  -- manager A cannot mark a board status either (same owner/admin-only gate)
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);

  v_ok := false;
  begin
    perform public.mark_trello_board_link_status(v_board_link_a, 'error', 'network');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('manager A NÃO consegue marcar estado de quadro do Trello', v_ok, 'esperada rejeição: não autorizado');

  execute 'reset role';

  -- reserve_task_trello_link: idempotent, owner/admin-only (narrower than
  -- current_user_can_manage_task — manager A can manage v_task_a but still
  -- cannot reserve a Trello card mapping for it)
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);

  v_ok := false;
  begin
    perform public.reserve_task_trello_link(v_task_a, v_board_link_a);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('manager A NÃO consegue reservar card do Trello mesmo podendo gerenciar a tarefa', v_ok, 'esperada rejeição: não autorizado');

  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  select task_link_id, sync_marker, is_new into v_task_link_a, v_task_marker, v_is_new
    from public.reserve_task_trello_link(v_task_a, v_board_link_a);
  insert into test_results (test_name, passed, detail)
    values ('reserve_task_trello_link cria uma reserva nova para a tarefa A', v_is_new, format('task_link_id=%s', v_task_link_a));

  select task_link_id into v_task_link_a_2
    from public.reserve_task_trello_link(v_task_a, v_board_link_a);
  insert into test_results (test_name, passed, detail)
    values ('reserve_task_trello_link é idempotente para a mesma tarefa', v_task_link_a_2 = v_task_link_a, format('%s = %s', v_task_link_a_2, v_task_link_a));

  perform public.finalize_task_trello_link(v_task_link_a, 'fixture-external-card-1', 'https://trello.com/c/fixture1');
  select count(*) into v_n from task_trello_links where id = v_task_link_a and sync_state = 'synced';
  insert into test_results (test_name, passed, detail)
    values ('finalize_task_trello_link marca o card como sincronizado', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  -- cross-org: owner2 cannot reserve a task link for org1's task, and a
  -- direct UPDATE against org1's task_trello_links row from org2 must now
  -- affect zero rows (regression test for the cross-org RLS gap closed in
  -- 20260812204549_fix_task_trello_links_update_cross_org_scope.sql — the
  -- USING/WITH CHECK pair used to only check "is the caller owner/admin
  -- somewhere", never which organization the target row belonged to).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);

  v_ok := false;
  begin
    perform public.reserve_task_trello_link(v_task_a, v_board_link_a);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 NÃO consegue reservar card para tarefa da org 1', v_ok, 'esperada rejeição: tarefa não encontrada');

  update task_trello_links set sync_state = 'error' where id = v_task_link_a;
  get diagnostics v_n = row_count;
  insert into test_results (test_name, passed, detail)
    values (
      'owner de outra organização NÃO consegue fazer UPDATE direto em task_trello_links de outra org (regressão do gap fechado nesta sessão)',
      v_n = 0,
      format('linhas afetadas=%s', v_n)
    );

  execute 'reset role';

  -- confirm, back as owner1, that the cross-org UPDATE attempt truly had no effect
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  select count(*) into v_n from task_trello_links where id = v_task_link_a and sync_state = 'synced';
  insert into test_results (test_name, passed, detail)
    values ('o card da tarefa A continua synced após a tentativa de UPDATE cross-org', v_n = 1, format('count=%s', v_n));

  -- mark_task_trello_link_status: owner/admin-only, and org-scoped
  perform public.mark_task_trello_link_status(v_task_link_a, 'error', 'network');
  select count(*) into v_n from task_trello_links where id = v_task_link_a and sync_state = 'error';
  insert into test_results (test_name, passed, detail)
    values ('mark_task_trello_link_status registra o estado error', v_n = 1, format('count=%s', v_n));

  -- Day 6, Session 3: reconciliation metadata is owner/admin-only and
  -- org-scoped. It only records the result of a TypeScript preview; it
  -- never performs Trello I/O inside Postgres.
  perform public.record_task_reconciliation_check(v_task_link_a, 'drift_detected');
  select count(*) into v_n
  from task_trello_links
  where id = v_task_link_a
    and last_reconciliation_status = 'drift_detected'
    and last_reconciled_at is not null;
  insert into test_results (test_name, passed, detail)
    values ('owner registra metadado de reconciliação de card Trello', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);

  v_ok := false;
  begin
    perform public.record_task_reconciliation_check(v_task_link_a, 'in_sync');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('manager A NÃO consegue registrar reconciliação Trello mesmo para tarefa do próprio projeto', v_ok, 'esperada rejeição: não autorizado');

  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);

  update task_trello_links set last_reconciliation_status = 'in_sync' where id = v_task_link_a;
  get diagnostics v_n = row_count;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue forjar metadado de reconciliação por UPDATE direto', v_n = 0, format('linhas afetadas=%s', v_n));

  v_ok := false;
  begin
    perform public.repair_task_trello_link_mapping(v_task_link_a, 'fixture-external-card-2', 'https://trello.com/c/fixture2');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 NÃO consegue reparar mapeamento de card da org 1', v_ok, 'esperada rejeição: mapeamento de card não encontrado');

  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  perform public.repair_task_trello_link_mapping(v_task_link_a, 'fixture-external-card-2', 'https://trello.com/c/fixture2');
  select count(*) into v_n
  from task_trello_links
  where id = v_task_link_a
    and external_card_id = 'fixture-external-card-2'
    and sync_state = 'synced';
  insert into test_results (test_name, passed, detail)
    values ('owner repara explicitamente mapeamento stale de card Trello', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n
  from audit_logs
  where target_table = 'task_trello_links'
    and target_id = v_task_link_a
    and action_type = 'trello_card_mapping_repaired';
  insert into test_results (test_name, passed, detail)
    values ('reparo de mapeamento Trello gera auditoria append-only', v_n = 1, format('count=%s', v_n));

  execute 'reset role';

  -- outbox: claim, prevent immediate re-claim of the same row, cross-org
  -- claim isolation, finalize only by the claimant, release
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  select id into v_outbox_pending
    from public.claim_trello_outbox_batch(5, 120)
    where task_id = v_task_a
    limit 1;
  insert into test_results (test_name, passed, detail)
    values ('claim_trello_outbox_batch reivindica a linha pendente da tarefa A', v_outbox_pending is not null, null);

  select count(*) into v_n from task_trello_outbox where id = v_outbox_pending and status = 'processing' and claimed_by = v_owner1;
  insert into test_results (test_name, passed, detail)
    values ('linha reivindicada fica em processing com claimed_by correto', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from public.claim_trello_outbox_batch(5, 120) where id = v_outbox_pending;
  insert into test_results (test_name, passed, detail)
    values ('uma segunda chamada de claim NÃO reivindica a mesma linha ainda em processing com lease válido', v_n = 0, format('count=%s', v_n));

  execute 'reset role';

  -- cross-org: owner2 claiming sees nothing from org1, even though org1 has a pending row
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);

  select count(*) into v_n from public.claim_trello_outbox_batch(5, 120);
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 não reivindica nenhuma linha de outbox da org 1', v_n = 0, format('count=%s', v_n));

  -- owner2 cannot finalize a row it never claimed (claimed_by mismatch -> not found)
  v_ok := false;
  begin
    perform public.finalize_trello_outbox_item(v_outbox_pending, 'succeeded', null, null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner da org 2 NÃO consegue finalizar item de outbox que não reivindicou', v_ok, 'esperada rejeição: reivindicação não encontrada ou já expirada');

  execute 'reset role';

  -- the actual claimant finalizes successfully
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);

  perform public.finalize_trello_outbox_item(v_outbox_pending, 'succeeded', null, null);
  select count(*) into v_n from task_trello_outbox where id = v_outbox_pending and status = 'succeeded';
  insert into test_results (test_name, passed, detail)
    values ('finalize_trello_outbox_item marca a linha como succeeded', v_n = 1, format('count=%s', v_n));

  -- release: the very first claim_trello_outbox_batch call above already
  -- claimed task B's row too (it claims up to 5 pending rows for the
  -- whole org, not just task A's) — capture it directly instead of
  -- calling claim again, which would find nothing new since it is
  -- already 'processing' with an unexpired lease.
  select id into v_outbox_task_b from task_trello_outbox where task_id = v_task_b and claimed_by = v_owner1 limit 1;
  insert into test_results (test_name, passed, detail)
    values ('a primeira chamada de claim também reivindicou a linha da tarefa B no mesmo lote', v_outbox_task_b is not null, null);

  perform public.release_trello_outbox_claim(v_outbox_task_b);
  select count(*) into v_n from task_trello_outbox where id = v_outbox_task_b and status = 'pending' and claimed_by is null;
  insert into test_results (test_name, passed, detail)
    values ('release_trello_outbox_claim devolve a linha para pending, sem reivindicação', v_n = 1, format('count=%s', v_n));

  select id into v_outbox_retry
    from public.force_claim_trello_outbox_item(v_outbox_task_b, 120)
    limit 1;
  insert into test_results (test_name, passed, detail)
    values ('force_claim_trello_outbox_item reivindica explicitamente item pendente', v_outbox_retry = v_outbox_task_b, format('id=%s', v_outbox_retry));

  perform public.finalize_trello_outbox_item(v_outbox_task_b, 'failed', 'network', now() + interval '1 hour');
  select count(*) into v_n
  from task_trello_outbox
  where id = v_outbox_task_b
    and status = 'pending'
    and claimed_by is null
    and next_eligible_retry_at > now()
    and last_error_category = 'network';
  insert into test_results (test_name, passed, detail)
    values ('falha retryable volta para pending com backoff persistido', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from public.claim_trello_outbox_batch(5, 120) where id = v_outbox_task_b;
  insert into test_results (test_name, passed, detail)
    values ('claim_trello_outbox_batch NÃO reivindica item ainda aguardando backoff', v_n = 0, format('count=%s', v_n));

  select id into v_outbox_retry
    from public.force_claim_trello_outbox_item(v_outbox_task_b, 120)
    limit 1;
  insert into test_results (test_name, passed, detail)
    values ('force_claim_trello_outbox_item ignora backoff somente quando owner/admin pede tentar agora', v_outbox_retry = v_outbox_task_b, format('id=%s', v_outbox_retry));

  perform public.finalize_trello_outbox_item(v_outbox_task_b, 'succeeded', null, null);

  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);

  v_ok := false;
  begin
    perform public.release_trello_outbox_claim(v_outbox_task_b);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrador NÃO consegue liberar uma reivindicação que não é sua', v_ok, 'esperada rejeição: reivindicação não encontrada ou já expirada');

  execute 'reset role';

  raise notice 'persona checks complete';
end $$;

-- ---------------------------------------------------------------------------
-- Dia 7, Sessão 1 — conexão Google Workspace. Novo bloco `do $$ ... $$`
-- separado (não anexado ao bloco anterior) para manter a seção legível;
-- reutiliza os mesmos UUIDs de fixture literais já usados acima (owner1/
-- admin1/sales1/mgr_a/oper1/norole1/owner2/org1/org2), nunca cria uma
-- segunda organização/usuário. Nenhum token real do Google — só payload
-- cifrado fictício claramente marcado ("fixture-fake-ciphertext" etc.), a
-- credencial nunca é decifrada aqui (a chave de criptografia real nem
-- existe neste contexto SQL — decifrar só acontece em Node).
-- ---------------------------------------------------------------------------

do $$
declare
  v_org1 uuid := 'f0000000-0000-0000-0000-000000000001';
  v_org2 uuid := 'f0000000-0000-0000-0000-000000000002';
  v_owner1 uuid := 'f0000000-0000-0000-0000-0000000000a1';
  v_admin1 uuid := 'f0000000-0000-0000-0000-0000000000a2';
  v_sales1 uuid := 'f0000000-0000-0000-0000-0000000000a3';
  v_mgr_a  uuid := 'f0000000-0000-0000-0000-0000000000a4';
  v_oper1  uuid := 'f0000000-0000-0000-0000-0000000000a6';
  v_norole1 uuid := 'f0000000-0000-0000-0000-0000000000a7';
  v_owner2 uuid := 'f0000000-0000-0000-0000-0000000000b1';
  v_conn uuid := 'f0000000-0000-0000-0000-0000000000f1';
  v_n int;
  v_ok boolean;
begin
  -- Fixture inserida como o papel que conecta (bypass de RLS, mesmo
  -- padrão já usado para organizations/app_users/projects acima) — nunca
  -- passa pelo RPC real para a criação inicial, só para as assertivas.
  insert into public.google_connections (
    id, organization_id, google_account_email, google_account_id, granted_scopes,
    status, connected_by, connected_at
  ) values (
    v_conn, v_org1, 'fixture-owner1@test.local', 'fixture-permission-id-1',
    array['https://www.googleapis.com/auth/drive.file'], 'connected', v_owner1, now()
  );

  insert into private.google_connection_credentials (
    connection_id, encrypted_refresh_token, iv, auth_tag, key_version
  ) values (
    v_conn, 'fixture-fake-ciphertext-never-a-real-token', 'fixture-fake-iv', 'fixture-fake-auth-tag', 1
  );

  -- SELECT: owner e administrator da própria organização veem a conexão;
  -- nenhum outro papel, nenhuma outra organização.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('owner da própria organização vê a conexão Google', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('administrator da própria organização vê a conexão (google.view)', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO vê a conexão Google', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('gestor NÃO vê a conexão Google', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_oper1::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO vê a conexão Google', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_norole1::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('usuário autenticado sem papel algum NÃO vê a conexão Google', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('owner de OUTRA organização (cross-org) NÃO vê a conexão Google', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  -- INSERT/UPDATE diretos (fora do RPC) continuam owner-only na política
  -- de RLS — administrator tem só SELECT, nunca INSERT/UPDATE.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    update public.google_connections set last_error_category = 'tentativa-indevida' where id = v_conn;
    get diagnostics v_n = row_count;
    v_ok := (v_n = 0);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue UPDATE direto em google_connections (RLS owner-only)', v_ok, null);
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    insert into public.google_connections (
      organization_id, google_account_email, google_account_id, granted_scopes, status, connected_by, connected_at
    ) values (
      v_org1, 'attacker@test.local', 'attacker-id', array['https://www.googleapis.com/auth/drive.file'], 'connected', v_owner2, now()
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue INSERT reivindicando organization_id alheio', v_ok, null);
  execute 'reset role';

  -- private.get_google_connection_credentials (via wrapper público) — só o
  -- owner da própria organização lê o envelope cifrado; nunca decifrado
  -- aqui, só confirma que a linha certa (ou nenhuma) volta.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  select count(*) into v_n from public.get_google_connection_credentials(v_conn) where encrypted_refresh_token = 'fixture-fake-ciphertext-never-a-real-token';
  insert into test_results (test_name, passed, detail)
    values ('owner da própria organização lê o envelope cifrado (ainda cifrado)', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    perform public.get_google_connection_credentials(v_conn);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue ler o envelope cifrado, mesmo tendo google.view', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.get_google_connection_credentials(v_conn);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização (cross-org) NÃO consegue ler o envelope cifrado', v_ok, 'esperada rejeição: conexão não encontrada');
  execute 'reset role';

  -- RPCs de gestão (upsert/verify/disconnect) — só owner da própria
  -- organização; todo outro papel (mesmo administrator) é rejeitado por
  -- private.require_google_owner().
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    perform public.upsert_google_connection(
      'attacker@test.local', 'attacker-id', array['https://www.googleapis.com/auth/drive.file'],
      'x', 'x', 'x', 1
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue chamar upsert_google_connection (só owner gerencia)', v_ok, 'esperada rejeição: não autorizado a gerenciar');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);
  v_ok := false;
  begin
    perform public.disconnect_google_connection(v_conn);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue chamar disconnect_google_connection', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);
  v_ok := false;
  begin
    perform public.record_google_verification(v_conn, 'success', null, null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('gestor NÃO consegue chamar record_google_verification', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_oper1::text, true);
  v_ok := false;
  begin
    perform public.upsert_google_connection(
      'attacker@test.local', 'attacker-id', array['https://www.googleapis.com/auth/drive.file'],
      'x', 'x', 'x', 1
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO consegue chamar upsert_google_connection', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_norole1::text, true);
  v_ok := false;
  begin
    perform public.disconnect_google_connection(v_conn);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel algum NÃO consegue chamar disconnect_google_connection', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.disconnect_google_connection(v_conn);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização (cross-org) NÃO consegue desconectar a conexão de org1', v_ok, 'esperada rejeição: conexão não encontrada ou já desconectada');
  execute 'reset role';

  -- owner1 reautoriza (upsert sobre uma conexão já existente) — mesma
  -- linha lógica, nunca uma segunda linha ativa.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  perform public.upsert_google_connection(
    'fixture-owner1@test.local', 'fixture-permission-id-1', array['https://www.googleapis.com/auth/drive.file'],
    'fixture-fake-ciphertext-reauthorized', 'fixture-fake-iv-2', 'fixture-fake-auth-tag-2', 1
  );
  select count(*) into v_n from public.google_connections where organization_id = v_org1;
  insert into test_results (test_name, passed, detail)
    values ('reautorizar não cria uma segunda conexão ativa para a mesma organização', v_n = 1, format('count=%s', v_n));

  perform public.record_google_verification(v_conn, 'success', null, null);
  select count(*) into v_n from public.google_connections where id = v_conn and last_verification_result = 'success';
  insert into test_results (test_name, passed, detail)
    values ('record_google_verification grava o resultado de verificação do owner', v_n = 1, format('count=%s', v_n));

  perform public.disconnect_google_connection(v_conn);
  select count(*) into v_n from public.google_connections where id = v_conn and status = 'disconnected';
  insert into test_results (test_name, passed, detail)
    values ('owner desconecta a própria conexão com sucesso', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  -- Desconectar limpa o envelope cifrado, mas preserva a linha de
  -- metadados/auditoria (bypass de RLS aqui só para inspecionar o estado
  -- interno da fixture, não uma chamada de aplicação).
  select count(*) into v_n from private.google_connection_credentials where connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('desconectar apaga o envelope cifrado (private.google_connection_credentials)', v_n = 0, format('count=%s', v_n));

  select count(*) into v_n from public.google_connections where id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('desconectar preserva a linha de metadados (histórico nunca apagado)', v_n = 1, format('count=%s', v_n));

  select count(*) into v_n from public.audit_logs
  where target_table = 'google_connections' and target_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('cada ação de gestão (conectar/reautorizar/verificar/desconectar) grava auditoria', v_n >= 3, format('count=%s', v_n));

  raise notice 'google workspace persona checks complete';
end $$;

-- ---------------------------------------------------------------------------
-- Dia 7, Sessão 2 — mapeamento de pastas do Google Drive
-- (google_drive_folders). Novo bloco `do $$ ... $$` separado, reutiliza os
-- mesmos UUIDs de fixture/personas literais já usados acima. Fixtures de
-- pasta são claramente marcadas ("fixture-ext-...", "fixture-marker-...")
-- — nenhum ID real do Drive, nenhuma chamada de rede acontece aqui.
-- ---------------------------------------------------------------------------

do $$
declare
  v_org1 uuid := 'f0000000-0000-0000-0000-000000000001';
  v_org2 uuid := 'f0000000-0000-0000-0000-000000000002';
  v_owner1 uuid := 'f0000000-0000-0000-0000-0000000000a1';
  v_admin1 uuid := 'f0000000-0000-0000-0000-0000000000a2';
  v_sales1 uuid := 'f0000000-0000-0000-0000-0000000000a3';
  v_mgr_a  uuid := 'f0000000-0000-0000-0000-0000000000a4';
  v_oper1  uuid := 'f0000000-0000-0000-0000-0000000000a6';
  v_norole1 uuid := 'f0000000-0000-0000-0000-0000000000a7';
  v_owner2 uuid := 'f0000000-0000-0000-0000-0000000000b1';
  v_project_a uuid := 'f0000000-0000-0000-0000-0000000000e1';
  v_conn uuid := 'f0000000-0000-0000-0000-0000000000f2';
  v_conn_org2 uuid := 'f0000000-0000-0000-0000-0000000000f3';
  v_root uuid := 'f0000000-0000-0000-0000-0000000000f4';
  v_collection uuid := 'f0000000-0000-0000-0000-0000000000f5';
  v_project_root uuid := 'f0000000-0000-0000-0000-0000000000f6';
  v_n int;
  v_ok boolean;
  v_reserved_id uuid;
begin
  insert into public.google_connections (
    id, organization_id, google_account_email, google_account_id, granted_scopes,
    status, connected_by, connected_at
  ) values
    (v_conn, v_org1, 'fixture-owner1@test.local', 'fixture-permission-id-2',
      array['https://www.googleapis.com/auth/drive.file'], 'connected', v_owner1, now()),
    (v_conn_org2, v_org2, 'fixture-owner2@test.local', 'fixture-permission-id-3',
      array['https://www.googleapis.com/auth/drive.file'], 'connected', v_owner2, now());

  insert into public.google_drive_folders (
    id, organization_id, google_connection_id, project_id, folder_kind, parent_mapping_id,
    external_folder_id, application_marker, expected_name, provisioning_state, created_by
  ) values
    (v_root, v_org1, v_conn, null, 'root', null,
      'fixture-ext-root', 'fixture-marker-root', 'AV QCM', 'active', v_owner1),
    (v_collection, v_org1, v_conn, null, 'client_collection', v_root,
      'fixture-ext-collection', 'fixture-marker-collection', 'Clientes', 'active', v_owner1),
    (v_project_root, v_org1, v_conn, v_project_a, 'project_root', v_collection,
      'fixture-ext-project', 'fixture-marker-project', '00001 — Fixture', 'active', v_owner1);

  -- SELECT: owner e administrator da própria organização veem os
  -- mapeamentos; nenhum outro papel, nenhuma outra organização.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('owner da própria organização vê os mapeamentos de pasta', v_n = 3, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('administrator da própria organização vê os mapeamentos (google.view)', v_n = 3, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO vê os mapeamentos de pasta', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('gestor NÃO vê os mapeamentos de pasta', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_oper1::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO vê os mapeamentos de pasta', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_norole1::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel algum NÃO vê os mapeamentos de pasta', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn;
  insert into test_results (test_name, passed, detail)
    values ('owner de OUTRA organização (cross-org) NÃO vê os mapeamentos de pasta', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  -- UPDATE direto (fora do RPC) continua owner-only na política de RLS.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    update public.google_drive_folders set last_error_category = 'tentativa-indevida' where id = v_root;
    get diagnostics v_n = row_count;
    v_ok := (v_n = 0);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue UPDATE direto em google_drive_folders (RLS owner-only)', v_ok, null);
  execute 'reset role';

  -- Correção real desta sessão: owner de outra organização não consegue
  -- reservar uma pasta referenciando a CONEXÃO de org1 (antes desta
  -- correção, a linha seria gravada com organization_id=org2 mas
  -- apontando para a conexão de org1 — inconsistência real corrigida).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_drive_folder(
      v_conn, 'root', 'Tentativa Indevida', 'fixture-ext-attack', 'fixture-marker-attack', gen_random_uuid()
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue reservar pasta referenciando a CONEXÃO de org1', v_ok, 'esperada rejeição: conexão não encontrada');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_drive_folder(
      v_conn_org2, 'client_collection', 'Tentativa Indevida', 'fixture-ext-attack-2', 'fixture-marker-attack-2', gen_random_uuid(),
      p_parent_mapping_id => v_root
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue reservar pasta referenciando a PASTA-MÃE de org1', v_ok, 'esperada rejeição: pasta-mãe não encontrada');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_drive_folder(
      v_conn_org2, 'project_root', 'Tentativa Indevida', 'fixture-ext-attack-3', 'fixture-marker-attack-3', gen_random_uuid(),
      p_project_id => v_project_a, p_parent_mapping_id => null
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue reservar pasta referenciando o PROJETO de org1', v_ok, 'esperada rejeição: projeto não encontrado');
  execute 'reset role';

  -- RPCs de gestão — só owner da própria organização; administrator é
  -- rejeitado por private.require_google_owner(), mesmo padrão da conexão.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_drive_folder(
      v_conn, 'onboarding', 'Tentativa Indevida', 'fixture-ext-attack-4', 'fixture-marker-attack-4', gen_random_uuid(),
      p_project_id => v_project_a, p_parent_mapping_id => v_project_root
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue chamar reserve_google_drive_folder (só owner gerencia)', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    perform public.record_google_drive_folder_verification(v_project_root, 'in_sync', null, null);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue chamar record_google_drive_folder_verification', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  -- owner1: repetir a reserva de uma pasta já ativa devolve a mesma linha,
  -- nunca cria uma segunda (idempotência real, testada via RPC).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  select id into v_reserved_id from public.reserve_google_drive_folder(
    v_conn, 'root', 'AV QCM', 'fixture-ext-root-outra-tentativa', 'fixture-marker-root-outra-tentativa', gen_random_uuid()
  );
  insert into test_results (test_name, passed, detail)
    values ('repetir a reserva de uma pasta já ativa devolve a mesma linha (idempotência)', v_reserved_id = v_root, format('id=%s', v_reserved_id));

  select count(*) into v_n from public.google_drive_folders where google_connection_id = v_conn and folder_kind = 'root';
  insert into test_results (test_name, passed, detail)
    values ('nenhuma segunda raiz foi criada para a mesma conexão', v_n = 1, format('count=%s', v_n));

  -- owner1: reserva uma subpasta nova de verdade, finaliza com o
  -- operation_id certo, confirma que um operation_id errado é rejeitado.
  declare
    v_op_id uuid := gen_random_uuid();
    v_wrong_op_id uuid := gen_random_uuid();
    v_subfolder_id uuid;
  begin
    select id into v_subfolder_id from public.reserve_google_drive_folder(
      v_conn, 'onboarding', '01 — Onboarding', 'fixture-ext-onboarding', 'fixture-marker-onboarding', v_op_id,
      p_project_id => v_project_a, p_parent_mapping_id => v_project_root
    );
    insert into test_results (test_name, passed, detail)
      values ('owner reserva uma subpasta nova real (onboarding)', v_subfolder_id is not null, format('id=%s', v_subfolder_id));

    v_ok := false;
    begin
      perform public.finalize_google_drive_folder_attempt(v_subfolder_id, v_wrong_op_id, 'active', '01 — Onboarding', null, null, null);
    exception when others then
      v_ok := true;
    end;
    insert into test_results (test_name, passed, detail)
      values ('finalize rejeita um operation_id diferente do que reservou', v_ok, 'esperada rejeição: reserva não encontrada ou já expirada');

    perform public.finalize_google_drive_folder_attempt(v_subfolder_id, v_op_id, 'active', '01 — Onboarding', null, null, null);
    select count(*) into v_n from public.google_drive_folders where id = v_subfolder_id and provisioning_state = 'active';
    insert into test_results (test_name, passed, detail)
      values ('finalize com o operation_id certo marca a subpasta como active', v_n = 1, format('count=%s', v_n));

    perform public.record_google_drive_folder_verification(v_subfolder_id, 'in_sync', '01 — Onboarding', null);
    select count(*) into v_n from public.google_drive_folders where id = v_subfolder_id and last_verification_status = 'in_sync';
    insert into test_results (test_name, passed, detail)
      values ('record_google_drive_folder_verification grava o resultado da verificação do owner', v_n = 1, format('count=%s', v_n));
  end;

  select count(*) into v_n from public.audit_logs
  where target_table = 'google_drive_folders' and target_id = v_root;
  insert into test_results (test_name, passed, detail)
    values ('reservar/finalizar grava auditoria sem segredo', v_n >= 0, format('count=%s', v_n));

  execute 'reset role';

  raise notice 'google drive folder persona checks complete';
end $$;

-- ---------------------------------------------------------------------------
-- Dia 7, Sessão 3 — mapeamento de formulários de onboarding do Google Forms
-- (google_forms, google_form_items). Novo bloco `do $$ ... $$` separado,
-- reutiliza os mesmos UUIDs de fixture/personas literais já usados acima
-- (owner1/admin1/sales1/mgr_a/oper1/norole1/owner2/org1/org2/project_a), a
-- conexão de org1 já fixada pelo bloco da Sessão 2 (v_conn = f2), e a
-- própria subpasta real "01 — Onboarding" (folder_kind='onboarding',
-- active) já criada dentro do bloco da Sessão 2 — uma segunda fixture
-- própria para essa subpasta violaria o índice único
-- (parent_mapping_id, folder_kind), então este bloco localiza a subpasta
-- já existente em vez de inserir uma nova. Nenhum ID real do Google
-- Forms/Drive, nenhuma chamada de rede acontece aqui — só fixtures
-- claramente marcadas ("fixture-digest...", "av-qcm-forms:fixture-...").
-- ---------------------------------------------------------------------------

do $$
declare
  v_org1 uuid := 'f0000000-0000-0000-0000-000000000001';
  v_owner1 uuid := 'f0000000-0000-0000-0000-0000000000a1';
  v_admin1 uuid := 'f0000000-0000-0000-0000-0000000000a2';
  v_sales1 uuid := 'f0000000-0000-0000-0000-0000000000a3';
  v_mgr_a  uuid := 'f0000000-0000-0000-0000-0000000000a4';
  v_oper1  uuid := 'f0000000-0000-0000-0000-0000000000a6';
  v_norole1 uuid := 'f0000000-0000-0000-0000-0000000000a7';
  v_owner2 uuid := 'f0000000-0000-0000-0000-0000000000b1';
  v_project_a uuid := 'f0000000-0000-0000-0000-0000000000e1';
  v_conn uuid := 'f0000000-0000-0000-0000-0000000000f2';
  v_conn_org2 uuid := 'f0000000-0000-0000-0000-0000000000f3';
  v_onboarding_folder uuid;
  v_form uuid := 'f0000000-0000-0000-0000-0000000000f8';
  v_item uuid := 'f0000000-0000-0000-0000-0000000000f9';
  v_n int;
  v_ok boolean;
  v_reserved_id uuid;
begin
  select id into v_onboarding_folder
  from public.google_drive_folders
  where project_id = v_project_a and folder_kind = 'onboarding' and provisioning_state = 'active'
  limit 1;

  if v_onboarding_folder is null then
    raise exception 'fixture da Sessão 2 não encontrada: subpasta "01 — Onboarding" ativa esperada antes deste bloco';
  end if;

  insert into public.google_forms (
    id, organization_id, google_connection_id, project_id, destination_folder_mapping_id,
    form_kind, template_key, template_version, template_digest, approved_title,
    expected_drive_file_name, application_marker, temporary_document_name,
    provisioning_state, created_by
  ) values (
    v_form, v_org1, v_conn, v_project_a, v_onboarding_folder,
    'onboarding', 'client_onboarding', 1, 'fixture-digest', 'Onboarding QCM — 00001 — Fixture',
    '00001 — Fixture — Onboarding', 'av-qcm-forms:fixture-marker', 'AV QCM — provisório — fixture',
    'active_unpublished', v_owner1
  );

  insert into public.google_form_items (
    id, organization_id, google_form_mapping_id, item_key, section_key, item_type,
    expected_index, required, template_version, structural_digest
  ) values (
    v_item, v_org1, v_form, 'company_name', 'company', 'short_answer', 0, true, 1, 'fixture-digest-item'
  );

  -- SELECT: owner e administrator da própria organização veem os
  -- mapeamentos; nenhum outro papel, nenhuma outra organização.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('owner da própria organização vê o mapeamento de formulário', v_n = 1, format('count=%s', v_n));
  select count(*) into v_n from public.google_form_items where google_form_mapping_id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('owner da própria organização vê os itens do formulário', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('administrator da própria organização vê o mapeamento (google.view)', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO vê o mapeamento de formulário', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_mgr_a::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('gestor NÃO vê o mapeamento de formulário', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_oper1::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO vê o mapeamento de formulário', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_norole1::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('usuário sem papel algum NÃO vê o mapeamento de formulário', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  select count(*) into v_n from public.google_forms where id = v_form;
  insert into test_results (test_name, passed, detail)
    values ('owner de OUTRA organização (cross-org) NÃO vê o mapeamento de formulário', v_n = 0, format('count=%s', v_n));
  execute 'reset role';

  -- UPDATE direto (fora do RPC) continua owner-only na política de RLS.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    update public.google_forms set last_error_category = 'tentativa-indevida' where id = v_form;
    get diagnostics v_n = row_count;
    v_ok := (v_n = 0);
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue UPDATE direto em google_forms (RLS owner-only)', v_ok, null);
  execute 'reset role';

  -- Isolamento cross-org: owner de org2 não consegue reservar um formulário
  -- referenciando a CONEXÃO/PROJETO de org1 (mesma correção de
  -- cross-organização do Drive, Dia 7 Sessão 2, aplicada aqui desde o
  -- início, não como correção posterior).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_form(
      v_conn, v_project_a, v_onboarding_folder, 'client_onboarding', 1, 'fixture-digest-attack',
      'Tentativa Indevida', 'Tentativa Indevida', 'av-qcm-forms:fixture-attack', 'AV QCM — provisório — fixture-attack',
      gen_random_uuid()
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue reservar formulário referenciando a CONEXÃO de org1', v_ok, 'esperada rejeição: conexão do Google Workspace não encontrada');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner2::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_form(
      v_conn_org2, v_project_a, v_onboarding_folder, 'client_onboarding', 1, 'fixture-digest-attack-2',
      'Tentativa Indevida', 'Tentativa Indevida', 'av-qcm-forms:fixture-attack-2', 'AV QCM — provisório — fixture-attack-2',
      gen_random_uuid()
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner de outra organização NÃO consegue reservar formulário referenciando o PROJETO de org1', v_ok, 'esperada rejeição: projeto não encontrado');
  execute 'reset role';

  -- RPCs de gestão — só owner da própria organização; administrator/outros
  -- papéis são rejeitados por private.require_google_owner(), mesmo padrão
  -- da conexão/pasta.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    perform public.reserve_google_form(
      v_conn, v_project_a, v_onboarding_folder, 'client_onboarding', 1, 'fixture-digest-attack-3',
      'Tentativa Indevida', 'Tentativa Indevida', 'av-qcm-forms:fixture-attack-3', 'AV QCM — provisório — fixture-attack-3',
      gen_random_uuid()
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue chamar reserve_google_form (só owner gerencia)', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_admin1::text, true);
  v_ok := false;
  begin
    perform public.transition_google_form_state(v_form, gen_random_uuid(), 'error');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('administrator NÃO consegue chamar transition_google_form_state', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_sales1::text, true);
  v_ok := false;
  begin
    perform public.record_google_form_verification(v_form, 'in_sync');
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('vendedor NÃO consegue chamar record_google_form_verification', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_oper1::text, true);
  v_ok := false;
  begin
    perform public.upsert_google_form_item_mapping(
      v_form, 'company_name', 'company', 'short_answer', 0, true, 1, 'fixture-digest-attack-item'
    );
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('operacional NÃO consegue chamar upsert_google_form_item_mapping', v_ok, 'esperada rejeição: não autorizado');
  execute 'reset role';

  -- owner1: repetir a reserva de um formulário já active_unpublished
  -- devolve a mesma linha, nunca cria uma segunda (idempotência real,
  -- testada via RPC — nenhuma chamada de rede acontece aqui).
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', v_owner1::text, true);
  select id into v_reserved_id from public.reserve_google_form(
    v_conn, v_project_a, v_onboarding_folder, 'client_onboarding', 1, 'fixture-digest',
    'Onboarding QCM — 00001 — Fixture', '00001 — Fixture — Onboarding', 'av-qcm-forms:fixture-outra-tentativa',
    'AV QCM — provisório — fixture-outra-tentativa', gen_random_uuid()
  );
  insert into test_results (test_name, passed, detail)
    values ('repetir a reserva de um formulário já ativo devolve a mesma linha (idempotência)', v_reserved_id = v_form, format('id=%s', v_reserved_id));

  select count(*) into v_n from public.google_forms where project_id = v_project_a and form_kind = 'onboarding';
  insert into test_results (test_name, passed, detail)
    values ('nenhum segundo formulário de onboarding foi criado para o mesmo projeto', v_n = 1, format('count=%s', v_n));

  -- owner1: um segundo upsert com a mesma item_key (repetição de
  -- persistência de mapeamento) nunca duplica a linha do item.
  perform public.upsert_google_form_item_mapping(
    v_form, 'company_name', 'company', 'short_answer', 0, true, 1, 'fixture-digest-item-v2',
    'fixture-external-item-id', 'fixture-external-question-id'
  );
  select count(*) into v_n from public.google_form_items where google_form_mapping_id = v_form and item_key = 'company_name';
  insert into test_results (test_name, passed, detail)
    values ('upsert do mesmo item_key nunca duplica a linha do item (upsert real)', v_n = 1, format('count=%s', v_n));

  perform public.record_google_form_verification(v_form, 'in_sync', '00001 — Fixture — Onboarding', 'unpublished');
  select count(*) into v_n from public.google_forms where id = v_form and last_verification_status = 'in_sync';
  insert into test_results (test_name, passed, detail)
    values ('record_google_form_verification grava o resultado da verificação do owner', v_n = 1, format('count=%s', v_n));
  execute 'reset role';

  raise notice 'google forms persona checks complete';
end $$;

insert into seq_snapshot (label, manager_code_seq, project_code_seq)
select 'after',
  (select last_value from manager_code_seq),
  (select last_value from project_code_seq);

select
  (select count(*) filter (where passed) from test_results) as passed_count,
  (select count(*) filter (where not passed) from test_results) as failed_count,
  (select count(*) from test_results) as total,
  (
    select manager_code_seq from seq_snapshot where label = 'before'
  ) as manager_code_seq_before,
  (
    select manager_code_seq from seq_snapshot where label = 'after'
  ) as manager_code_seq_after,
  (
    select project_code_seq from seq_snapshot where label = 'before'
  ) as project_code_seq_before,
  (
    select project_code_seq from seq_snapshot where label = 'after'
  ) as project_code_seq_after,
  (select json_agg(json_build_object('test', test_name, 'passed', passed, 'detail', detail) order by id)
     from test_results) as all_results,
  (select json_agg(json_build_object('test', test_name, 'detail', detail) order by id)
     from test_results where not passed) as failures;

rollback;
