-- Run this in the Supabase SQL Editor for the project configured in the app.
-- Each authenticated account can access only its own profile row.

create table if not exists public.member_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  organization text not null default '',
  bio text not null default '',
  website text not null default '',
  subscription_status text not null default 'inactive',
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_plan text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.member_profiles enable row level security;

alter table public.member_profiles
  add column if not exists subscription_status text not null default 'inactive',
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists subscription_plan text,
  add column if not exists current_period_end timestamptz;

revoke all on public.member_profiles from anon;
grant select on public.member_profiles to authenticated;
grant insert (id, email, full_name) on public.member_profiles to authenticated;
grant update (full_name, organization, bio, website, updated_at) on public.member_profiles to authenticated;

drop policy if exists "Members can read their own profile" on public.member_profiles;
create policy "Members can read their own profile"
  on public.member_profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Members can create their own profile" on public.member_profiles;
create policy "Members can create their own profile"
  on public.member_profiles for insert to authenticated
  with check (auth.uid() = id and email = (select auth.jwt() ->> 'email'));

drop policy if exists "Members can update their own profile" on public.member_profiles;
create policy "Members can update their own profile"
  on public.member_profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and email = (select auth.jwt() ->> 'email'));

create table if not exists public.stripe_webhook_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

alter table public.stripe_webhook_events enable row level security;
revoke all on public.stripe_webhook_events from anon, authenticated;
