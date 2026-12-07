-- Restore the supplied user accounts to the supplied CRM workspace.
-- Run schema_crm_independent_workspaces.sql first, then run this in Supabase SQL Editor.
-- Existing workspace ownership and existing member roles are preserved.

begin;

do $$
declare
  target_workspace constant uuid := '263c59e1-2014-4014-85c1-6dcb31b6b4d3';
  fallback_owner constant uuid := '34d39b11-f4dd-4c2d-988a-d2fea6a9404f';
  target_owner uuid;
begin
  select owner_user_id into target_owner
  from public.crm_workspaces
  where id = target_workspace;

  if target_owner is null then
    if not exists (select 1 from auth.users where id = fallback_owner) then
      raise exception 'The workspace is missing and the supplied SUPER_ADMIN account is not present in auth.users.';
    end if;

    -- This is a new standalone workspace at the original URL. Keep this
    -- account's existing standalone workspace, if any, from conflicting.
    update public.crm_workspaces
    set is_standalone = false
    where owner_user_id = fallback_owner and is_standalone;

    insert into public.crm_workspaces (id, organization_id, owner_user_id, is_standalone, name)
    values (target_workspace, null, fallback_owner, true, 'Sales CRM');
    target_owner := fallback_owner;
  else
    -- Preserve the current owner, detach from any franchise, and make this
    -- the default CRM workspace for the /crm entry point.
    update public.crm_workspaces
    set is_standalone = false
    where owner_user_id = target_owner and is_standalone and id <> target_workspace;

    update public.crm_workspaces
    set organization_id = null, is_standalone = true, name = coalesce(nullif(name, ''), 'Sales CRM')
    where id = target_workspace;
  end if;
end;
$$;

with requested(user_id, name, crm_role) as (
  values
    ('1bfc7600-baa5-45ae-b1a6-fafd27121d7f'::uuid, 'AASHI SISHODIYA', 'SALES_REP'),
    ('1e301c19-4cbd-44d3-94d7-bd26836bc2af'::uuid, 'PRAGYNA PARAMITA', 'SALES_REP'),
    ('27c05479-0c3a-4718-bbbd-3b962f665d31'::uuid, 'SAKSHI SHUKLA', 'SALES_REP'),
    ('34d39b11-f4dd-4c2d-988a-d2fea6a9404f'::uuid, 'Dhiraj Arora', 'SALES_MANAGER'),
    ('3bed992a-aa9c-4911-a186-c92df9c44919'::uuid, 'SNEHA KUMARI', 'SALES_REP'),
    ('547b1312-d9bb-42e4-95bd-44a96fff4922'::uuid, 'SHIVANGI AGARWAL', 'SALES_REP'),
    ('905b4103-3412-4ca7-b12b-2aef276bd022'::uuid, 'ANU DHUNNA', 'SALES_REP'),
    ('92ee933a-6029-48ce-a36c-8b6b84ec98a1'::uuid, 'SHAGUN CHATURVEDI', 'SALES_REP'),
    ('99503d9c-7206-4c1b-8c0f-19fa38b61e1d'::uuid, 'YAMAN NIZAMI', 'SALES_REP'),
    ('c3248ef5-1a75-4f95-be00-85db9fd4a3ee'::uuid, 'NEHA GAUTAM', 'SALES_REP'),
    ('c46ccd2f-4aa9-46ad-a908-e475e05bbd60'::uuid, 'Anu Dhunna', 'SALES_REP'),
    ('d301c96e-5062-42a4-87c6-3601b8209cbb'::uuid, 'GAURAV SINGH', 'SALES_REP'),
    ('feb4723c-c7aa-4bc7-b2b1-4bab8f1d3d25'::uuid, 'ANU DHUNNA', 'SALES_REP'),
    ('ff9c2b9a-c201-4cd6-b637-f5b01f30af06'::uuid, 'AASHI SISHODIYA', 'SALES_REP')
)
insert into public.crm_users (
  crm_workspace_id, user_id, name, email, role, status, invited_by, invited_by_email
)
select
  '263c59e1-2014-4014-85c1-6dcb31b6b4d3'::uuid,
  account.id,
  requested.name,
  lower(account.email),
  requested.crm_role,
  'ACTIVE',
  workspace.owner_user_id,
  lower(owner_account.email)
from requested
join auth.users account on account.id = requested.user_id
join public.crm_workspaces workspace on workspace.id = '263c59e1-2014-4014-85c1-6dcb31b6b4d3'::uuid
join auth.users owner_account on owner_account.id = workspace.owner_user_id
where account.id <> workspace.owner_user_id
  and account.email is not null
  and not exists (select 1 from public.organization_users school_user where school_user.user_id = account.id)
  and not exists (select 1 from public.school_teachers teacher where teacher.user_id = account.id)
  and not exists (select 1 from public.school_parents parent where parent.user_id = account.id)
on conflict do nothing;

-- Result report: identifies accounts that need follow-up, such as a missing
-- auth account or an account that belongs to the school system.
with requested(user_id, name, crm_role) as (
  values
    ('1bfc7600-baa5-45ae-b1a6-fafd27121d7f'::uuid, 'AASHI SISHODIYA', 'SALES_REP'),
    ('1e301c19-4cbd-44d3-94d7-bd26836bc2af'::uuid, 'PRAGYNA PARAMITA', 'SALES_REP'),
    ('27c05479-0c3a-4718-bbbd-3b962f665d31'::uuid, 'SAKSHI SHUKLA', 'SALES_REP'),
    ('34d39b11-f4dd-4c2d-988a-d2fea6a9404f'::uuid, 'Dhiraj Arora', 'SALES_MANAGER'),
    ('3bed992a-aa9c-4911-a186-c92df9c44919'::uuid, 'SNEHA KUMARI', 'SALES_REP'),
    ('547b1312-d9bb-42e4-95bd-44a96fff4922'::uuid, 'SHIVANGI AGARWAL', 'SALES_REP'),
    ('905b4103-3412-4ca7-b12b-2aef276bd022'::uuid, 'ANU DHUNNA', 'SALES_REP'),
    ('92ee933a-6029-48ce-a36c-8b6b84ec98a1'::uuid, 'SHAGUN CHATURVEDI', 'SALES_REP'),
    ('99503d9c-7206-4c1b-8c0f-19fa38b61e1d'::uuid, 'YAMAN NIZAMI', 'SALES_REP'),
    ('c3248ef5-1a75-4f95-be00-85db9fd4a3ee'::uuid, 'NEHA GAUTAM', 'SALES_REP'),
    ('c46ccd2f-4aa9-46ad-a908-e475e05bbd60'::uuid, 'Anu Dhunna', 'SALES_REP'),
    ('d301c96e-5062-42a4-87c6-3601b8209cbb'::uuid, 'GAURAV SINGH', 'SALES_REP'),
    ('feb4723c-c7aa-4bc7-b2b1-4bab8f1d3d25'::uuid, 'ANU DHUNNA', 'SALES_REP'),
    ('ff9c2b9a-c201-4cd6-b637-f5b01f30af06'::uuid, 'AASHI SISHODIYA', 'SALES_REP')
)
select
  requested.user_id,
  requested.name,
  account.email,
  case
    when workspace.owner_user_id = requested.user_id then 'WORKSPACE OWNER - no member row needed'
    when account.id is null then 'MISSING AUTH ACCOUNT - invite by email after confirming the current email'
    when exists (
      select 1 from public.organization_users school_user where school_user.user_id = requested.user_id
    ) or exists (
      select 1 from public.school_teachers teacher where teacher.user_id = requested.user_id
    ) or exists (
      select 1 from public.school_parents parent where parent.user_id = requested.user_id
    ) then 'SCHOOL ACCOUNT - use a separate CRM-only account'
    when member.id is not null and member.status = 'ACTIVE' then 'ACTIVE (restored or already present)'
    when member.id is not null then 'PENDING - check this member status'
    when exists (
      select 1 from public.crm_users other_member where other_member.user_id = requested.user_id
    ) then 'ALREADY IN ANOTHER CRM WORKSPACE - review before moving'
    when exists (
      select 1 from public.crm_users email_member where lower(email_member.email) = lower(account.email)
    ) then 'EMAIL ALREADY USED BY ANOTHER CRM ACCOUNT - review duplicate account'
    else 'NOT RESTORED - review CRM constraints'
  end as restore_result
from requested
left join auth.users account on account.id = requested.user_id
left join public.crm_workspaces workspace on workspace.id = '263c59e1-2014-4014-85c1-6dcb31b6b4d3'::uuid
left join public.crm_users member
  on member.crm_workspace_id = '263c59e1-2014-4014-85c1-6dcb31b6b4d3'::uuid
  and member.user_id = requested.user_id
order by requested.name, requested.user_id;

commit;
