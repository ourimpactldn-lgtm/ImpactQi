-- Run this migration in the Supabase SQL Editor.
-- Only server-side service-role jobs should read or update this table.

create table if not exists public.membership_reminder_sync (
  user_id uuid primary key references public.member_profiles (id) on delete cascade,
  mailerlite_subscriber_id text,
  renewal_group_id text not null,
  renewal_group_active boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.membership_reminder_sync enable row level security;
revoke all on public.membership_reminder_sync from anon, authenticated;
