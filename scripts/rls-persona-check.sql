-- Isolated, rolled-back persona test for Day 5 Session 2 hardening.
-- Run manually via: npx supabase db query --linked -f scripts/rls-persona-check.sql
-- Wrapped entirely in BEGIN/ROLLBACK by the caller (see RUNBOOK.md) —
-- never run this without the surrounding transaction. Creates fixture
-- organizations/users/roles/projects clearly namespaced under the
-- f0000000-... prefix, exercises RLS as each persona via
-- SET LOCAL ROLE authenticated + request.jwt.claim.sub, and reports
-- PASS/FAIL per assertion. Nothing here is committed.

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
  v_role_owner uuid;
  v_role_admin uuid;
  v_role_sales uuid;
  v_role_mgr uuid;
  v_role_oper uuid;
  v_mgr_a_profile uuid;
  v_mgr_b_profile uuid;
  v_company_a uuid;
  v_company_b uuid;
  v_project_a uuid;
  v_project_b uuid;
  v_project_draft uuid;
  v_manager_code_before bigint;
  v_manager_code_after bigint;
  v_project_code_before bigint;
  v_n integer;
  v_ok boolean;
begin
  -- ---------------------------------------------------------------------
  -- Fixtures (as postgres, bypasses RLS/triggers by design)
  -- ---------------------------------------------------------------------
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

  insert into manager_profiles (organization_id, user_id) values (v_org1, v_mgr_a)
    returning id into v_mgr_a_profile;
  insert into manager_profiles (organization_id, user_id) values (v_org1, v_mgr_b)
    returning id into v_mgr_b_profile;

  insert into companies (id, organization_id, name) values
    (gen_random_uuid(), v_org1, 'Fixture Company A') returning id into v_company_a;
  insert into companies (id, organization_id, name) values
    (gen_random_uuid(), v_org1, 'Fixture Company B') returning id into v_company_b;

  insert into projects (id, organization_id, company_id, current_manager_id, stage) values
    (gen_random_uuid(), v_org1, v_company_a, v_mgr_a_profile, 'production') returning id into v_project_a;
  insert into projects (id, organization_id, company_id, current_manager_id, stage) values
    (gen_random_uuid(), v_org1, v_company_b, v_mgr_b_profile, 'production') returning id into v_project_b;
  insert into projects (id, organization_id, company_id, stage) values
    (gen_random_uuid(), v_org1, v_company_a, 'draft') returning id into v_project_draft;

  insert into project_assignments (project_id, manager_id, is_current) values
    (v_project_a, v_mgr_a_profile, true),
    (v_project_b, v_mgr_b_profile, true);

  raise notice 'fixtures ready';

  -- ---------------------------------------------------------------------
  -- Helper macro (inline, repeated): switch persona
  -- ---------------------------------------------------------------------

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
      returning id into v_project_a; -- reuse var, discarded
    update audit_logs set action_type = 'tampered' where organization_id = v_org1 and action_type = 'fixture_event';
  exception when others then
    v_ok := true;
  end;
  insert into test_results (test_name, passed, detail)
    values ('owner NÃO consegue alterar audit_logs (append-only)', v_ok, 'esperado trigger de append-only');

  execute 'reset role';

  raise notice 'persona checks complete';
end $$;

select
  (select count(*) filter (where passed) from test_results) as passed_count,
  (select count(*) filter (where not passed) from test_results) as failed_count,
  (select count(*) from test_results) as total,
  (select json_agg(json_build_object('test', test_name, 'passed', passed, 'detail', detail) order by id)
     from test_results) as all_results,
  (select json_agg(json_build_object('test', test_name, 'detail', detail) order by id)
     from test_results where not passed) as failures;
