-- Restrict CRM team members to leads assigned to their account.
-- Apply after schema_crm.sql and schema_school_management.sql.

begin;

create or replace function public.crm_can_manage_record(target_workspace_id uuid, target_owner_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.crm_can_access_workspace(target_workspace_id)
    and (public.crm_is_workspace_manager(target_workspace_id)
      or target_owner_user_id = auth.uid());
$$;

create or replace function public.can_manage_crm_record(target_workspace_id uuid, target_owner_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_crm_access()
    and target_workspace_id = public.current_crm_workspace_id()
    and (public.is_crm_manager() or target_owner_user_id = auth.uid());
$$;

revoke all on function public.crm_can_manage_record(uuid, uuid) from public;
revoke all on function public.can_manage_crm_record(uuid, uuid) from public;
grant execute on function public.crm_can_manage_record(uuid, uuid) to authenticated;
grant execute on function public.can_manage_crm_record(uuid, uuid) to authenticated;

-- In this workspace only the owner/admin keeps team-wide visibility. Other
-- CRM members work their assigned records and do not get the team assignee UI.
update public.crm_users member
set role = 'SALES_REP'
from public.crm_workspaces workspace
where member.crm_workspace_id = workspace.id
  and workspace.id = '263c59e1-2014-4014-85c1-6dcb31b6b4d3'::uuid
  and member.user_id is distinct from workspace.owner_user_id
  and member.role <> 'SALES_REP';

-- Existing leads left behind by a previously removed teammate become unassigned.
update public.crm_leads lead
set owner_user_id = null
from public.crm_workspaces workspace
where lead.crm_workspace_id = workspace.id
  and workspace.id = '263c59e1-2014-4014-85c1-6dcb31b6b4d3'::uuid
  and lead.owner_user_id is not null
  and lead.owner_user_id <> workspace.owner_user_id
  and not exists (
    select 1
    from public.crm_users member
    where member.crm_workspace_id = workspace.id
      and member.user_id = lead.owner_user_id
      and member.status = 'ACTIVE'
  );

drop policy if exists "CRM users manage sales leads" on public.crm_leads;
create policy "CRM users manage sales leads" on public.crm_leads for all to authenticated
  using (public.crm_can_manage_record(crm_workspace_id, owner_user_id))
  with check (public.crm_can_manage_record(crm_workspace_id, owner_user_id));

commit;
