-- Allow Signup on installations that already have franchise onboarding.
begin;
alter table public.organizations drop constraint if exists organizations_status_check;
alter table public.organizations add constraint organizations_status_check
  check (status in ('SIGNUP', 'WORK_IN_PROGRESS', 'OPERATIONAL', 'CLOSED', 'HOLD'));
commit;
