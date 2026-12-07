-- Keep CRM workspaces and their leads when a franchise is deleted.
-- Run in the Supabase SQL Editor after the existing CRM schema has been applied.

begin;

alter table public.crm_workspaces
  add column if not exists is_standalone boolean not null default false;
alter table public.crm_workspaces alter column organization_id drop not null;
alter table public.crm_workspaces drop constraint if exists crm_workspaces_owner_user_id_key;
alter table public.crm_workspaces drop constraint if exists crm_workspaces_organization_id_key;

-- Replace any old organization foreign key, regardless of its generated name.
do $$
declare fk record;
begin
  for fk in
    select conname
    from pg_constraint
    where conrelid = 'public.crm_workspaces'::regclass
      and confrelid = 'public.organizations'::regclass
      and contype = 'f'
  loop
    execute format('alter table public.crm_workspaces drop constraint %I', fk.conname);
  end loop;
end;
$$;

alter table public.crm_workspaces
  add constraint crm_workspaces_organization_id_fkey
  foreign key (organization_id) references public.organizations(id) on delete set null;

create unique index if not exists crm_workspaces_organization_unique
  on public.crm_workspaces (organization_id) where organization_id is not null;

-- Preserve an existing orphaned workspace as the owner's standalone CRM workspace.
with candidates as (
  select id, owner_user_id,
         row_number() over (partition by owner_user_id order by created_at, id) as position
  from public.crm_workspaces
  where organization_id is null and not is_standalone
), eligible as (
  select candidate.id
  from candidates candidate
  where candidate.position = 1
    and not exists (
      select 1 from public.crm_workspaces existing
      where existing.owner_user_id = candidate.owner_user_id and existing.is_standalone
    )
)
update public.crm_workspaces workspace
set is_standalone = true
from eligible
where workspace.id = eligible.id;

create unique index if not exists crm_workspaces_standalone_owner_unique
  on public.crm_workspaces (owner_user_id) where is_standalone;

create or replace function public.crm_can_access_workspace(target_workspace_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.crm_workspaces workspace
    where workspace.id = target_workspace_id and workspace.owner_user_id = auth.uid()
  ) or exists (
    select 1 from public.crm_users member
    where member.crm_workspace_id = target_workspace_id
      and member.user_id = auth.uid()
      and member.status = 'ACTIVE'
  );
$$;

create or replace function public.crm_is_workspace_owner(target_workspace_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.crm_workspaces workspace
    where workspace.id = target_workspace_id and workspace.owner_user_id = auth.uid()
  );
$$;

-- Keep the legacy CRM policies working for admins whose CRM is no longer tied
-- to an organization row.
create or replace function public.current_crm_workspace_id()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select workspace.id
     from public.crm_workspaces workspace
     join public.profiles profile on profile.id = workspace.owner_user_id
       and profile.role in ('SUPER_ADMIN', 'FRANCHISE_ADMIN')
     where workspace.owner_user_id = auth.uid()
     order by workspace.is_standalone desc, workspace.created_at
     limit 1),
    (select member.crm_workspace_id
     from public.crm_users member
     where member.user_id = auth.uid()
       and member.status = 'ACTIVE'
       and member.crm_workspace_id is not null
     limit 1)
  );
$$;

create or replace function public.is_crm_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.crm_workspaces workspace
    join public.profiles profile on profile.id = workspace.owner_user_id
    where workspace.owner_user_id = auth.uid()
      and profile.role in ('SUPER_ADMIN', 'FRANCHISE_ADMIN')
  );
$$;

revoke all on function public.crm_can_access_workspace(uuid) from public;
revoke all on function public.crm_is_workspace_owner(uuid) from public;
revoke all on function public.current_crm_workspace_id() from public;
revoke all on function public.is_crm_super_admin() from public;
grant execute on function public.crm_can_access_workspace(uuid) to authenticated;
grant execute on function public.crm_is_workspace_owner(uuid) to authenticated;
grant execute on function public.current_crm_workspace_id() to authenticated;
grant execute on function public.is_crm_super_admin() to authenticated;

-- CRM no longer needs a franchise row to be created or retained.
drop trigger if exists provision_crm_workspace_after_org_insert on public.organizations;
drop function if exists public.provision_crm_workspace_for_organization();

commit;
