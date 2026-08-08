-- Local development seed: QCM Digital organization, the five system roles
-- (DOMAIN.md 3.1) and Caio Lyra as the initial owner/manager 001, with
-- Rosa as the name of his assistant (assistant_name, added Day 3 Session 1).
--
-- No secrets: caiolyra.up@gmail.com is already documented as the allowed
-- environment email (README/.env.example context), not a credential.
-- There is no password or token here — real Supabase Auth login still
-- does not exist (see RUNBOOK.md for how a future session links this row
-- to a real auth.users id via app_users.auth_user_id).

insert into organizations (id, name, slug)
values (
  '00000000-0000-0000-0000-000000000001',
  'QCM Digital',
  'qcm-digital'
);

insert into roles (code, name, description)
values
  ('owner', 'Proprietário', 'Papel de Caio Lyra, com Rosa como assistente virtual e visão administrativa completa da organização.'),
  ('administrator', 'Administrador', 'Papel administrativo com permissões amplas sobre a organização.'),
  ('salesperson', 'Vendedor', 'Registra dados iniciais de cliente/decisor e conduz a transição para a operação.'),
  ('manager', 'Gestor', 'Responsável por uma carteira de projetos/clientes, identificado por código de 3 algarismos.'),
  ('operational', 'Operacional', 'Conduz onboarding, campanhas, conteúdo e relatórios de um projeto.');

insert into app_users (id, organization_id, full_name, email, assistant_name)
values (
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000001',
  'Caio Lyra',
  'caiolyra.up@gmail.com',
  'Rosa'
);

insert into user_roles (user_id, role_id)
select '00000000-0000-0000-0000-000000000002', id
from roles
where code in ('owner', 'administrator', 'manager');

-- manager_code defaults to next_manager_code(); as the first row inserted
-- into manager_profiles it resolves to '001', reserved for Caio.
insert into manager_profiles (organization_id, user_id)
values (
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002'
);
