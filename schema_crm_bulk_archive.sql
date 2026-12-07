-- Run in Supabase to allow archiving leads on existing CRM installations.
alter table public.crm_leads
  drop constraint if exists crm_leads_status_check;

alter table public.crm_leads
  add constraint crm_leads_status_check
  check (status in (
    'NEW',
    'CONTACTED',
    'RNR',
    'QUALIFIED',
    'PROPOSAL',
    'NEGOTIATION',
    'WON',
    'LOST',
    'CONVERTED',
    'DELETED'
  ));
