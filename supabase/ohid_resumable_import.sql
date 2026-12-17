
create table if not exists public.ohid_import_mappings (
  id uuid primary key default gen_random_uuid(),
  indicator_id bigint not null,
  child_area_type_id bigint not null,
  status text not null default 'pending' check (status in ('pending','running','completed','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_run_id uuid null references public.data_import_runs(id) on delete set null,
  observation_count integer not null default 0 check (observation_count >= 0),
  last_error text null,
  started_at timestamptz null,
  completed_at timestamptz null,
  last_attempt_at timestamptz null,
  lease_expires_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (indicator_id, child_area_type_id)
);
create index if not exists ohid_import_mappings_status_idx
  on public.ohid_import_mappings (status, child_area_type_id, indicator_id);
alter table public.ohid_import_mappings enable row level security;
revoke all on public.ohid_import_mappings from anon, authenticated;
grant all on public.ohid_import_mappings to service_role;

create or replace function public.claim_next_ohid_mapping()
returns table (mapping_id uuid, indicator_id bigint, child_area_type_id bigint, attempts integer)
language sql security invoker set search_path = ''
as $$
  with candidate as (
    select m.id
    from public.ohid_import_mappings as m
    where m.status = 'pending'
       or (m.status = 'running' and m.lease_expires_at < now())
    order by case when m.status = 'pending' then 0 else 1 end, m.child_area_type_id, m.indicator_id
    for update skip locked
    limit 1
  )
  update public.ohid_import_mappings as m
  set status = 'running', attempts = m.attempts + 1,
      started_at = coalesce(m.started_at, now()), last_attempt_at = now(),
      lease_expires_at = now() + interval '5 minutes',
      last_error = null, updated_at = now()
  from candidate
  where m.id = candidate.id
  returning m.id, m.indicator_id, m.child_area_type_id, m.attempts;
$$;
revoke all on function public.claim_next_ohid_mapping() from public, anon, authenticated;
grant execute on function public.claim_next_ohid_mapping() to service_role;

insert into public.ohid_import_mappings
  (indicator_id, child_area_type_id, status, attempts, last_run_id, completed_at, last_attempt_at)
select distinct on (
  (run.request_parameters->>'indicator_id')::bigint,
  (run.request_parameters->>'child_area_type_id')::bigint
)
  (run.request_parameters->>'indicator_id')::bigint,
  (run.request_parameters->>'child_area_type_id')::bigint,
  'completed', 1, run.id, run.completed_at, run.started_at
from public.data_import_runs as run
where run.source_system = 'ohid_fingertips' and run.status = 'succeeded'
  and run.request_parameters ? 'indicator_id' and run.request_parameters ? 'child_area_type_id'
  and (run.request_parameters->>'indicator_id') ~ '^[0-9]+$'
  and (run.request_parameters->>'child_area_type_id') ~ '^[0-9]+$'
order by (run.request_parameters->>'indicator_id')::bigint,
         (run.request_parameters->>'child_area_type_id')::bigint,
         run.completed_at desc nulls last
on conflict (indicator_id, child_area_type_id) do update
set status = 'completed', last_run_id = excluded.last_run_id,
    completed_at = greatest(coalesce(public.ohid_import_mappings.completed_at, '-infinity'::timestamptz),
                            coalesce(excluded.completed_at, '-infinity'::timestamptz)),
    updated_at = now();

insert into public.ohid_import_mappings
  (indicator_id, child_area_type_id, status, attempts, last_run_id, completed_at, last_attempt_at)
select distinct on (
  mapping.indicator_id::bigint,
  (run.request_parameters->>'child_area_type_id')::bigint
)
  mapping.indicator_id::bigint,
  (run.request_parameters->>'child_area_type_id')::bigint,
  'completed', 1, run.id, run.completed_at, run.started_at
from public.data_import_runs as run
cross join lateral jsonb_array_elements_text(run.request_parameters->'indicator_ids') as mapping(indicator_id)
where run.source_system = 'ohid_fingertips' and run.status = 'succeeded'
  and run.request_parameters ? 'indicator_ids'
  and jsonb_typeof(run.request_parameters->'indicator_ids') = 'array'
  and run.request_parameters ? 'child_area_type_id'
  and mapping.indicator_id ~ '^[0-9]+$'
  and (run.request_parameters->>'child_area_type_id') ~ '^[0-9]+$'
order by mapping.indicator_id::bigint,
         (run.request_parameters->>'child_area_type_id')::bigint,
         run.completed_at desc nulls last
on conflict (indicator_id, child_area_type_id) do update
set status = 'completed', last_run_id = excluded.last_run_id,
    completed_at = greatest(coalesce(public.ohid_import_mappings.completed_at, '-infinity'::timestamptz),
                            coalesce(excluded.completed_at, '-infinity'::timestamptz)),
    updated_at = now();


-- Operational safety: expose database size to the service-role worker.
create or replace function public.get_ohid_database_size_bytes()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.pg_database_size(pg_catalog.current_database());
$$;
revoke all on function public.get_ohid_database_size_bytes() from public, anon, authenticated;
grant execute on function public.get_ohid_database_size_bytes() to service_role;

-- Only claim mappings that have not exhausted the configured retry allowance.
create or replace function public.claim_next_ohid_mapping()
returns table (mapping_id uuid, indicator_id bigint, child_area_type_id bigint, attempts integer)
language sql
security invoker
set search_path = ''
as $$
  with candidate as (
    select m.id
    from public.ohid_import_mappings as m
    where m.attempts < 3
      and (
        m.status = 'pending'
        or (m.status = 'running' and (m.lease_expires_at is null or m.lease_expires_at < now()))
      )
    order by
      case when m.status = 'pending' then 0 else 1 end,
      m.child_area_type_id,
      m.indicator_id
    for update skip locked
    limit 1
  )
  update public.ohid_import_mappings as m
  set status = 'running',
      attempts = m.attempts + 1,
      started_at = coalesce(m.started_at, now()),
      last_attempt_at = now(),
      lease_expires_at = now() + interval '5 minutes',
      last_error = null,
      updated_at = now()
  from candidate
  where m.id = candidate.id
  returning m.id, m.indicator_id, m.child_area_type_id, m.attempts;
$$;
revoke all on function public.claim_next_ohid_mapping() from public, anon, authenticated;
grant execute on function public.claim_next_ohid_mapping() to service_role;
