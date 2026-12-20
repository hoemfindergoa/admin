-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Organizations (Franchises) Table
create table if not exists public.organizations (
    id uuid default uuid_generate_v4() primary key,
    owner_id uuid references auth.users(id) on delete cascade not null,
    name text not null,
    franchise_brand text,
    affiliation text,
    session_start_date date,
    session_end_date date,
    course_type text, -- 'Pre Primary', 'Primary', 'Middle School', 'Secondary School', 'Senior Secondary School'
    email text,
    phone text,
    address text,
    logo_url text,
    franchise_month text,
    franchise_year integer,
    payment_date date,
    model text,
    status text not null default 'WORK_IN_PROGRESS' check (status in ('SIGNUP', 'WORK_IN_PROGRESS', 'OPERATIONAL', 'CLOSED', 'HOLD')),
    closure_by text,
    city text,
    state text,
    authorization_code text,
    gst_number text,
    franchise_partners jsonb not null default '[]'::jsonb,
    kit_cost_play_group numeric(12,2) check (kit_cost_play_group is null or kit_cost_play_group >= 0),
    kit_cost_nursery numeric(12,2) check (kit_cost_nursery is null or kit_cost_nursery >= 0),
    kit_cost_lower_kindergarten numeric(12,2) check (kit_cost_lower_kindergarten is null or kit_cost_lower_kindergarten >= 0),
    kit_cost_upper_kindergarten numeric(12,2) check (kit_cost_upper_kindergarten is null or kit_cost_upper_kindergarten >= 0),
    kit_cost_grade_1_to_5 numeric(12,2) check (kit_cost_grade_1_to_5 is null or kit_cost_grade_1_to_5 >= 0),
    kit_cost_grade_6_to_8 numeric(12,2) check (kit_cost_grade_6_to_8 is null or kit_cost_grade_6_to_8 >= 0),
    kit_cost_grade_9_to_12 numeric(12,2) check (kit_cost_grade_9_to_12 is null or kit_cost_grade_9_to_12 >= 0),
    client_name text,
    client_number text,
    franchise_fee numeric(12,2),
    gst numeric(12,2),
    total_franchise_fee numeric(12,2),
    amount_received numeric(12,2),
    confirmation text,
    transaction_details text,
    incentive_amount numeric(12,2),
    transaction_date date,
    manager_name text,
    manager_amount numeric(12,2),
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.franchise_fee_payments (
    id uuid default uuid_generate_v4() primary key,
    org_id uuid not null references public.organizations(id) on delete cascade,
    payment_date date not null,
    amount numeric(12,2) not null check (amount > 0),
    payment_mode text not null check (payment_mode in ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER')),
    transaction_id text,
    bank_account text,
    created_by uuid references auth.users(id) on delete set null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists franchise_fee_payments_org_date_idx on public.franchise_fee_payments (org_id, payment_date desc);

-- Set up Row Level Security (RLS)
alter table public.organizations enable row level security;

-- RLS Policies for Organizations
-- Super Admins (owners) can view their own organizations
create policy "Users can view their own organizations"
on public.organizations for select
using ( auth.uid() = owner_id );

-- Super Admins (owners) can insert their own organizations
create policy "Users can insert their own organizations"
on public.organizations for insert
with check ( auth.uid() = owner_id );

-- Super Admins (owners) can update their own organizations
create policy "Users can update their own organizations"
on public.organizations for update
using ( auth.uid() = owner_id );

-- Super Admins (owners) can delete their own organizations
create policy "Users can delete their own organizations"
on public.organizations for delete
using ( auth.uid() = owner_id );

alter table public.franchise_fee_payments enable row level security;
grant select, insert, update, delete on public.franchise_fee_payments to authenticated;
create policy "Franchise owners manage their fee payments"
on public.franchise_fee_payments for all to authenticated
using (exists (select 1 from public.organizations o where o.id = org_id and o.owner_id = auth.uid()))
with check (exists (select 1 from public.organizations o where o.id = org_id and o.owner_id = auth.uid()));

-- Function to handle new user signup (Optional, if we want to store user details in a profiles table)
create table if not exists public.profiles (
    id uuid references auth.users(id) on delete cascade primary key,
    full_name text,
    avatar_url text,
    role text not null default 'FRANCHISE_ADMIN', -- CRM access must be granted explicitly by a trusted administrator
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
on public.profiles for select
using ( auth.uid() = id );

create policy "Users can update their own profile details"
on public.profiles for update to authenticated
using ( auth.uid() = id ) with check ( auth.uid() = id );
revoke update on public.profiles from anon, authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
