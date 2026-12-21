-- Run after schema_school_management.sql. Safe to run again on earlier installations.
begin;

-- 1. Modify existing school_fee_payments table to support monthly tracking
alter table public.school_fee_payments 
add column if not exists for_month text, -- e.g. "2024-04" for April 2024
add column if not exists fee_structure_id uuid; -- optionally link payment to a specific fee structure

alter table public.school_fee_payments drop constraint if exists school_fee_payments_payment_method_check;
alter table public.school_fee_payments add constraint school_fee_payments_payment_method_check
  check (payment_method in ('CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'DEMAND_DRAFT', 'OTHER'));
create index if not exists school_fee_payments_month_idx on public.school_fee_payments (org_id, student_id, for_month);

-- 2. Create school_fee_structures
create table if not exists public.school_fee_structures (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  amount numeric not null check (amount >= 0),
  frequency text not null default 'MONTHLY', -- MONTHLY, YEARLY, ONCE
  start_date date, -- For monthly occurrences
  months text[], -- Array of months this fee applies to if customized
  target_type text not null default 'ALL', -- ALL, CLASS, STUDENT, FAMILY, GROUP
  target_class_id uuid references public.school_classes(id) on delete cascade,
  description text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- CREATE TABLE IF NOT EXISTS does not extend a table created by the base schema.
alter table public.school_fee_structures
  add column if not exists start_date date,
  add column if not exists months text[],
  add column if not exists end_date date;
create index if not exists school_fee_structures_org_idx on public.school_fee_structures (org_id);

-- 3. Create school_student_fee_assignments for specific overrides/discounts
create table if not exists public.school_student_fee_assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  fee_structure_id uuid not null references public.school_fee_structures(id) on delete cascade,
  discount_amount numeric not null default 0 check (discount_amount >= 0),
  created_at timestamp with time zone default now(),
  unique(student_id, fee_structure_id)
);

create index if not exists school_student_fee_assignments_org_idx on public.school_student_fee_assignments (org_id);

alter table public.school_fee_structures enable row level security;
alter table public.school_student_fee_assignments enable row level security;

grant select, insert, update, delete on public.school_fee_structures to authenticated;
grant select, insert, update, delete on public.school_student_fee_assignments to authenticated;

drop policy if exists "School staff manage fee structures" on public.school_fee_structures;
create policy "School staff manage fee structures" on public.school_fee_structures
  for all to authenticated using (public.has_school_permission(org_id, 'fees'))
  with check (public.has_school_permission(org_id, 'fees'));

drop policy if exists "School staff manage fee assignments" on public.school_student_fee_assignments;
create policy "School staff manage fee assignments" on public.school_student_fee_assignments
  for all to authenticated using (public.has_school_permission(org_id, 'fees'))
  with check (public.has_school_permission(org_id, 'fees'));

-- Serialize payments for the same student and reject a stale balance if a second
-- cashier has recorded money since this form was opened. Keep ordinary RLS in force.
create or replace function public.record_checked_school_fee(p_payment jsonb, p_previous numeric)
returns public.school_fee_payments
language plpgsql security invoker set search_path = public
as $$
declare
  payment public.school_fee_payments;
  previously_paid numeric;
begin
  payment := jsonb_populate_record(null::public.school_fee_payments, p_payment);
  if not public.has_school_permission(payment.org_id, 'fees') then
    raise exception 'Fee access required.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(payment.org_id::text || payment.student_id::text, 0));
  select coalesce(sum(amount), 0) into previously_paid
    from public.school_fee_payments
    where org_id = payment.org_id and student_id = payment.student_id
      and for_month is not distinct from payment.for_month;
  if previously_paid is distinct from p_previous then
    raise exception 'A payment was recorded by another user. Refresh Fees before continuing.';
  end if;
  insert into public.school_fee_payments (
    id, org_id, student_id, amount, payment_date, payment_method, reference_number,
    notes, recorded_by, recorded_by_email, for_month, fee_structure_id
  ) values (
    payment.id, payment.org_id, payment.student_id, payment.amount, payment.payment_date,
    payment.payment_method, payment.reference_number, payment.notes, auth.uid(),
    auth.jwt() ->> 'email', payment.for_month, payment.fee_structure_id
  ) returning * into payment;
  return payment;
end;
$$;
revoke all on function public.record_checked_school_fee(jsonb, numeric) from public;
grant execute on function public.record_checked_school_fee(jsonb, numeric) to authenticated;
commit;
