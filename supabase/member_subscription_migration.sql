-- Apply in the Supabase SQL Editor to upgrade an existing member_profiles table.
-- Safe to re-run; adding an existing column or table is a no-op.

alter table public.member_profiles
  add column if not exists subscription_status text not null default 'inactive',
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists subscription_plan text,
  add column if not exists current_period_end timestamptz;

create table if not exists public.stripe_webhook_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

alter table public.stripe_webhook_events enable row level security;
revoke all on public.stripe_webhook_events from anon, authenticated;
