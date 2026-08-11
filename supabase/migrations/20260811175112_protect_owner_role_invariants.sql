-- Enforces owner-role invariants directly in Postgres (Day 5, Session 2).
--
-- Application code already refuses to remove the `owner` role from
-- whoever holds it (isProtectedOwnerRoleRemoval/canChangeUserRoles,
-- docs/PERMISSIONS.md seção 5) — but that is an application-layer check,
-- and this project's own threat model requires every sensitive
-- authorization decision to also hold at the database layer, reachable
-- directly through the Data API (docs/RLS.md, AGENTS.md). Before this
-- migration, nothing in the database stopped an administrator (who is
-- not an owner) from granting or revoking the `owner` role via
-- `user_roles`, nor from deactivating/unlinking the sole owner's
-- `app_users` row via the existing `app_users_update_owner_or_admin`
-- policy — both already permitted by RLS, which only checks
-- `current_user_is_owner_or_admin()`, not ownership itself.
--
-- This migration adds two BEFORE triggers (defense in depth on top of
-- RLS, same pattern as trg_projects_restrict_salesperson_fields):
--
-- 1. trg_user_roles_protect_owner (private.guard_owner_role_change) on
--    user_roles insert/delete: granting or removing the `owner` role
--    requires the *caller* to already hold `owner` (not just
--    administrator); removing the last `owner` row of an organization is
--    rejected outright, regardless of who attempts it — an organization
--    can never be left with zero owners through this path.
-- 2. trg_app_users_protect_sole_owner (private.guard_sole_owner_lockout)
--    on app_users update: deactivating (is_active -> false) or
--    unlinking/rebinding auth_user_id on the organization's *sole*
--    remaining active owner is rejected — the same zero-owner invariant,
--    reached through a different table.
--
-- Both trigger functions are `security invoker`, not `security definer`
-- — the same correction made in harden_code_allocation_boundary.sql
-- after the persona test caught the real bug: `security definer` flips
-- `current_user` to the function owner for the duration of the call,
-- which would make a `current_user`-based bypass check for
-- postgres/service_role true unconditionally, for every caller. Every
-- privileged *read* these triggers need (checking another user's roles,
-- counting an organization's active owners) is factored into small
-- `security definer` helper functions below instead — those don't need
-- to inspect `current_user` for authorization, only to read
-- RLS-protected tables safely, which is exactly what `security definer`
-- is for.
--
-- Neither trigger hardcodes an email, UUID or role name comparison beyond
-- the `owner` role code itself (already a real row in the `roles` catalog,
-- never a literal identity) — consistent with docs/DOMAIN.md 5.12's
-- explicit requirement that Rosa/Proprietário access is a real,
-- revocable, testable role assignment, never a hardcoded exception.
--
-- Multiple owners are already representable by the existing schema
-- (user_roles is many-to-many); nothing here invents a full
-- ownership-transfer product flow. The minimal safe rule this migration
-- codifies is: an organization must always keep at least one active
-- owner, and only an existing owner can create or remove another one.
-- Whether/how a *product* flow for transferring sole ownership should
-- work (e.g. requiring a second owner to be added before the first can
-- step down) remains an open product question — recorded in
-- docs/OPEN_QUESTIONS.md as Q-SEC-02, not decided here.

create function private.count_active_owners(target_org_id uuid) returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  join public.app_users au on au.id = ur.user_id
  where r.code = 'owner'
    and au.organization_id = target_org_id
    and au.is_active;
$$;

comment on function private.count_active_owners(uuid) is
  'Quantos usuários ativos com papel owner existem numa organização — leitura privilegiada (security definer) usada pelos dois triggers abaixo para impedir que a organização fique com zero proprietários. Não decide autorização por si só, só conta.';

revoke execute on function private.count_active_owners(uuid) from public;
grant execute on function private.count_active_owners(uuid) to authenticated;

create function private.user_has_role_code(target_user_id uuid, target_role_code text) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = target_user_id
      and r.code = target_role_code
  );
$$;

comment on function private.user_has_role_code(uuid, text) is
  'Equivalente a current_user_has_role(), mas para um usuário arbitrário (não necessariamente quem está logado) — necessário em guard_sole_owner_lockout() para checar se a linha de app_users sendo alterada é a de um owner.';

revoke execute on function private.user_has_role_code(uuid, text) from public;
grant execute on function private.user_has_role_code(uuid, text) to authenticated;

create function private.guard_owner_role_change() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_role_code text;
  v_target_user_id uuid;
  v_org_id uuid;
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = current_user and rolbypassrls) then
    return coalesce(NEW, OLD);
  end if;

  select code into v_role_code
  from public.roles
  where id = coalesce(NEW.role_id, OLD.role_id);

  if v_role_code is distinct from 'owner' then
    return coalesce(NEW, OLD);
  end if;

  if not private.current_user_is_owner() then
    raise exception 'somente um proprietário pode conceder ou remover o papel owner';
  end if;

  if TG_OP = 'DELETE' then
    v_target_user_id := OLD.user_id;

    select app_users.organization_id into v_org_id
    from public.app_users
    where app_users.id = v_target_user_id;

    if private.count_active_owners(v_org_id) <= 1 then
      raise exception 'a organização não pode ficar sem nenhum proprietário';
    end if;
  end if;

  return coalesce(NEW, OLD);
end;
$$;

comment on function private.guard_owner_role_change() is
  'Só um owner concede/remove o papel owner de outra pessoa, e a remoção nunca pode zerar os owners ativos da organização. Roda antes da policy de RLS de user_roles (que continua exigindo owner_or_admin) — camada adicional específica para o papel owner. security invoker deliberado — ver cabeçalho da migration.';

create trigger trg_user_roles_protect_owner
before insert or delete on user_roles
for each row execute function private.guard_owner_role_change();

create function private.guard_sole_owner_lockout() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from pg_catalog.pg_roles where rolname = current_user and rolbypassrls) then
    return NEW;
  end if;

  if not private.user_has_role_code(OLD.id, 'owner') then
    return NEW;
  end if;

  if NEW.is_active = false or NEW.auth_user_id is distinct from OLD.auth_user_id then
    if private.count_active_owners(OLD.organization_id) <= 1 then
      raise exception 'o único proprietário da organização não pode ser desativado nem ter a identidade de autenticação alterada';
    end if;
  end if;

  return NEW;
end;
$$;

comment on function private.guard_sole_owner_lockout() is
  'Impede que a organização perca acesso de proprietário por outra via (desativação ou desvínculo de auth_user_id) que não a remoção explícita do papel owner já coberta por guard_owner_role_change(). security invoker deliberado — ver cabeçalho da migration.';

create trigger trg_app_users_protect_sole_owner
before update on app_users
for each row execute function private.guard_sole_owner_lockout();

-- ---------------------------------------------------------------------------
-- Auditabilidade das mudanças de proprietário
-- ---------------------------------------------------------------------------
-- "Ownership changes must be auditable" — em vez de depender inteiramente
-- da aplicação lembrar de gravar isso (o mesmo problema já documentado em
-- T-04 para ações administrativas em geral), esta é a exceção estreita e
-- deliberada ao caminho de auditoria: um trigger AFTER, disparado só
-- quando o papel envolvido é `owner`, grava o evento diretamente
-- (security definer, dono postgres, contorna a policy de INSERT comum de
-- audit_logs por já rodar com BYPASSRLS) — nunca um caminho genérico de
-- "evento de sistema" alcançável por qualquer ação, só esta. Ao contrário
-- dos triggers acima, este não precisa de um current_user confiável
-- (não decide autorização, só registra o resultado de uma decisão já
-- tomada por guard_owner_role_change), então permanecer security
-- definer aqui é correto, não um erro do mesmo tipo corrigido acima.

create function private.log_owner_role_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_code text;
  v_target_user_id uuid;
  v_org_id uuid;
begin
  select code into v_role_code
  from public.roles
  where id = coalesce(NEW.role_id, OLD.role_id);

  if v_role_code is distinct from 'owner' then
    return coalesce(NEW, OLD);
  end if;

  v_target_user_id := coalesce(NEW.user_id, OLD.user_id);

  select app_users.organization_id into v_org_id
  from public.app_users
  where app_users.id = v_target_user_id;

  insert into public.audit_logs (
    organization_id,
    actor_user_id,
    action_type,
    target_table,
    target_id,
    related_user_id,
    new_value,
    result
  ) values (
    v_org_id,
    private.current_app_user_id(),
    case when TG_OP = 'INSERT' then 'owner_role_granted' else 'owner_role_removed' end,
    'user_roles',
    coalesce(NEW.id, OLD.id),
    v_target_user_id,
    jsonb_build_object('user_id', v_target_user_id, 'role', 'owner'),
    'success'
  );

  return coalesce(NEW, OLD);
end;
$$;

comment on function private.log_owner_role_change() is
  'Único caminho de audit_logs com ator potencialmente nulo (mudança feita por migration/seed) — deliberado e estreito: dispara só para o papel owner, nunca para qualquer INSERT/DELETE comum de user_roles.';

create trigger trg_user_roles_log_owner_change
after insert or delete on user_roles
for each row execute function private.log_owner_role_change();
