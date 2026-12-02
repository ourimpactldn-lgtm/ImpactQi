-- Quote enquiries are private. Visitors may insert a new enquiry but cannot read it.
-- Only authenticated users explicitly listed in quote_admins may manage enquiries.

create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 160),
  email text not null check (
    char_length(email) <= 254
    and email ~* '^[A-Z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$'
  ),
  organisation text check (organisation is null or char_length(organisation) <= 200),
  job_title text check (job_title is null or char_length(job_title) <= 160),
  service_required text check (
    service_required is null
    or service_required in (
      'AI Training',
      'AI Strategy',
      'Process Automation',
      'Copilot Studio Development',
      'Research & Evaluation',
      'Other'
    )
  ),
  team_size integer check (team_size is null or team_size between 1 and 100000),
  ai_experience text check (ai_experience is null or ai_experience in ('Beginner', 'Intermediate', 'Advanced')),
  preferred_date date,
  preferred_time text check (
    preferred_time is null
    or preferred_time in ('Morning (09:00-12:00)', 'Afternoon (12:00-17:00)', 'Flexible')
  ),
  budget_range text check (
    budget_range is null
    or budget_range in ('Under £500', '£500–£2,000', '£2,000–£5,000', '£5,000+')
  ),
  additional_information text check (
    additional_information is null or char_length(additional_information) <= 5000
  ),
  status text not null default 'New' check (
    status in ('New', 'Consultation Scheduled', 'Proposal Sent', 'Won', 'Lost')
  )
);

create table if not exists public.quote_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.quote_requests enable row level security;
alter table public.quote_admins enable row level security;

revoke all on public.quote_requests from public, anon, authenticated;
revoke all on public.quote_admins from public, anon, authenticated;
grant insert (
  full_name, email, organisation, job_title, service_required, team_size,
  ai_experience, preferred_date, preferred_time, budget_range, additional_information
) on public.quote_requests to anon, authenticated;
grant select, delete on public.quote_requests to authenticated;
grant update (status) on public.quote_requests to authenticated;
grant select on public.quote_admins to authenticated;

create or replace function public.is_quote_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.quote_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_quote_admin() from public, anon;
grant execute on function public.is_quote_admin() to authenticated;

drop policy if exists "Anyone can submit a new quote request" on public.quote_requests;
create policy "Anyone can submit a new quote request"
  on public.quote_requests for insert to anon, authenticated
  with check (status = 'New');

drop policy if exists "Quote admins can read quote requests" on public.quote_requests;
create policy "Quote admins can read quote requests"
  on public.quote_requests for select to authenticated
  using (public.is_quote_admin());

drop policy if exists "Quote admins can update quote status" on public.quote_requests;
create policy "Quote admins can update quote status"
  on public.quote_requests for update to authenticated
  using (public.is_quote_admin())
  with check (
    public.is_quote_admin()
    and status in ('New', 'Consultation Scheduled', 'Proposal Sent', 'Won', 'Lost')
  );

drop policy if exists "Quote admins can delete quote requests" on public.quote_requests;
create policy "Quote admins can delete quote requests"
  on public.quote_requests for delete to authenticated
  using (public.is_quote_admin());

drop policy if exists "Quote admins can verify their own access" on public.quote_admins;
create policy "Quote admins can verify their own access"
  on public.quote_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- After creating an admin account in Supabase Auth, add its auth.users UUID:
-- insert into public.quote_admins (user_id) values ('<AUTH_USER_UUID>');
