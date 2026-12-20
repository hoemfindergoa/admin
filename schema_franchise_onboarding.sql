-- Add franchise onboarding, partner, school kit, and fee payment details to existing installations.
create extension if not exists "uuid-ossp";
alter table public.organizations add column if not exists franchise_brand text;
alter table public.organizations add column if not exists model text;
alter table public.organizations add column if not exists city text;
alter table public.organizations add column if not exists state text;
alter table public.organizations add column if not exists authorization_code text;
alter table public.organizations add column if not exists franchise_month text;
alter table public.organizations add column if not exists franchise_year integer;
alter table public.organizations add column if not exists closure_by text;
alter table public.organizations add column if not exists client_name text;
alter table public.organizations add column if not exists client_number text;
alter table public.organizations add column if not exists franchise_fee numeric(12,2);
alter table public.organizations add column if not exists gst numeric(12,2);
alter table public.organizations add column if not exists total_franchise_fee numeric(12,2);
alter table public.organizations add column if not exists amount_received numeric(12,2);
alter table public.organizations add column if not exists confirmation text;
alter table public.organizations add column if not exists payment_date date;
alter table public.organizations add column if not exists transaction_details text;
alter table public.organizations add column if not exists incentive_amount numeric(12,2);
alter table public.organizations add column if not exists transaction_date date;
alter table public.organizations add column if not exists manager_name text;
alter table public.organizations add column if not exists manager_amount numeric(12,2);
alter table public.organizations add column if not exists status text not null default 'WORK_IN_PROGRESS';
alter table public.organizations add column if not exists gst_number text;
alter table public.organizations add column if not exists franchise_partners jsonb not null default '[]'::jsonb;
alter table public.organizations add column if not exists kit_cost_play_group numeric(12,2);
alter table public.organizations add column if not exists kit_cost_nursery numeric(12,2);
alter table public.organizations add column if not exists kit_cost_lower_kindergarten numeric(12,2);
alter table public.organizations add column if not exists kit_cost_upper_kindergarten numeric(12,2);
alter table public.organizations add column if not exists kit_cost_grade_1_to_5 numeric(12,2);
alter table public.organizations add column if not exists kit_cost_grade_6_to_8 numeric(12,2);
alter table public.organizations add column if not exists kit_cost_grade_9_to_12 numeric(12,2);

alter table public.organizations drop constraint if exists organizations_status_check;
alter table public.organizations add constraint organizations_status_check
  check (status in ('SIGNUP', 'WORK_IN_PROGRESS', 'OPERATIONAL', 'CLOSED', 'HOLD'));

create table if not exists public.franchise_fee_payments (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  payment_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_mode text not null check (payment_mode in ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER')),
  transaction_id text,
  bank_account text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc'::text, now())
);
create index if not exists franchise_fee_payments_org_date_idx on public.franchise_fee_payments (org_id, payment_date desc);

update public.organizations o
set franchise_partners = jsonb_build_array(jsonb_build_object(
  'name', o.client_name,
  'number', o.client_number,
  'email', null
))
where o.franchise_partners = '[]'::jsonb
  and nullif(btrim(o.client_name), '') is not null;

insert into public.franchise_fee_payments (org_id, payment_date, amount, payment_mode, transaction_id)
select
  o.id,
  coalesce(o.payment_date, o.transaction_date, o.created_at::date),
  o.amount_received,
  'OTHER',
  nullif(btrim(o.transaction_details), '')
from public.organizations o
where coalesce(o.amount_received, 0) > 0
  and not exists (
    select 1
    from public.franchise_fee_payments p
    where p.org_id = o.id
      and p.payment_date = coalesce(o.payment_date, o.transaction_date, o.created_at::date)
      and p.amount = o.amount_received
      and p.payment_mode = 'OTHER'
      and p.created_by is null
  );

alter table public.franchise_fee_payments enable row level security;
grant select, insert, update, delete on public.franchise_fee_payments to authenticated;
drop policy if exists "Franchise owners manage their fee payments" on public.franchise_fee_payments;
create policy "Franchise owners manage their fee payments"
on public.franchise_fee_payments for all to authenticated
using (exists (select 1 from public.organizations o where o.id = org_id and o.owner_id = auth.uid()))
with check (exists (select 1 from public.organizations o where o.id = org_id and o.owner_id = auth.uid()));
