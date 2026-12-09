-- Run this in the Supabase SQL Editor for the existing ImpactQi project.
-- Review before executing. This creates the `research_items` table and
-- PubMed upsert helper only; it does not modify existing membership,
-- Stripe, or quote tables.

create table if not exists public.research_items (
  id uuid primary key default gen_random_uuid(),

  -- =========================================================================
  -- INGESTION-MANAGED FIELDS (populated & updated by PubMed / Power Automate)
  -- =========================================================================
  source_type text not null default 'pubmed' check (
    source_type in ('pubmed', 'impactqi', 'external')
  ),
  pmid text check (
    pmid is null or pmid ~ '^[0-9]{1,20}$'
  ),
  doi text,
  title text not null check (char_length(btrim(title)) between 1 and 500),
  abstract text,
  authors text[] not null default '{}',
  journal text,
  publication_date date,
  published_year integer check (
    published_year is null or published_year between 1900 and 2100
  ),
  document_type text not null default 'Journal Article' check (
    char_length(btrim(document_type)) between 1 and 100
  ),
  source_url text not null check (
    source_url ~* '^https?://' or source_url ~ '^/'
  ),
  ai_summary text,
  linkedin_post text,
  linkedin_post_url text check (
    linkedin_post_url is null or linkedin_post_url ~* '^https?://'
  ),
  linkedin_post_id text,
  linkedin_published_at timestamptz,
  raw_metadata jsonb not null default '{}'::jsonb,
  last_ingested_at timestamptz,

  -- =========================================================================
  -- EDITORIALLY MANAGED FIELDS (protected from PubMed re-ingestion overwrites)
  -- =========================================================================
  status text not null default 'draft' check (
    status in ('draft', 'published', 'archived')
  ),
  access_tier text not null default 'member' check (
    access_tier in ('free', 'member')
  ),
  slug text,
  topics text[] not null default '{}',
  editorial_notes text,
  cover_image_url text,
  pdf_storage_path text,
  published_at timestamptz,

  -- =========================================================================
  -- BUILT-IN FULL-TEXT SEARCH & TIMESTAMPS (no external extensions required)
  -- =========================================================================
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(ai_summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(journal, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(abstract, '')), 'D')
  ) stored,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint research_items_pmid_unique unique (pmid),
  constraint research_items_slug_unique unique (slug)
);

-- Indexes for filtering, sorting, and search
create index if not exists research_items_status_tier_date_idx
  on public.research_items (status, access_tier, publication_date desc nulls last);

create index if not exists research_items_source_type_idx
  on public.research_items (source_type);

create index if not exists research_items_topics_gin_idx
  on public.research_items using gin (topics);

create index if not exists research_items_search_vector_gin_idx
  on public.research_items using gin (search_vector);

-- Automatically maintain updated_at and published_at timestamps
create or replace function public.set_research_items_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_research_items_updated_at on public.research_items;
drop trigger if exists trg_research_items_timestamps on public.research_items;
create trigger trg_research_items_timestamps
  before insert or update on public.research_items
  for each row
  execute function public.set_research_items_timestamps();

-- Remove earlier 14-argument signature if present to avoid PostgREST RPC overload ambiguity
drop function if exists public.upsert_pubmed_research_item(
  text, text, text, text, text[], text, date, integer, text, text, text, text, text[], jsonb
);

-- Safe PubMed upsert function (server-side only via SUPABASE_SERVICE_ROLE_KEY).
-- * Uses SECURITY INVOKER with explicit service_role table privileges below.
-- * Inserts new PubMed articles with status = 'draft' and access_tier = 'member'.
-- * On duplicate PMID, updates ONLY ingestion-managed fields (including optional
--   LinkedIn post association fields) so manual edits to status, access_tier,
--   slug, topics, editorial_notes, cover_image_url, pdf_storage_path, or
--   published_at are never overwritten.
create or replace function public.upsert_pubmed_research_item(
  p_pmid text,
  p_title text,
  p_source_url text,
  p_abstract text default null,
  p_authors text[] default '{}',
  p_journal text default null,
  p_publication_date date default null,
  p_published_year integer default null,
  p_doi text default null,
  p_document_type text default 'Journal Article',
  p_ai_summary text default null,
  p_linkedin_post text default null,
  p_linkedin_post_url text default null,
  p_linkedin_post_id text default null,
  p_linkedin_published_at timestamptz default null,
  p_initial_topics text[] default '{}',
  p_raw_metadata jsonb default '{}'::jsonb
)
returns public.research_items
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_result public.research_items;
begin
  if p_pmid is null or btrim(p_pmid) = '' then
    raise exception 'p_pmid is required for PubMed research upsert';
  end if;

  insert into public.research_items (
    source_type,
    pmid,
    doi,
    title,
    abstract,
    authors,
    journal,
    publication_date,
    published_year,
    document_type,
    source_url,
    ai_summary,
    linkedin_post,
    linkedin_post_url,
    linkedin_post_id,
    linkedin_published_at,
    topics,
    raw_metadata,
    last_ingested_at,
    status,
    access_tier
  )
  values (
    'pubmed',
    btrim(p_pmid),
    nullif(btrim(p_doi), ''),
    btrim(p_title),
    nullif(btrim(p_abstract), ''),
    coalesce(p_authors, '{}'),
    nullif(btrim(p_journal), ''),
    p_publication_date,
    coalesce(p_published_year, extract(year from p_publication_date)::integer),
    coalesce(nullif(btrim(p_document_type), ''), 'Journal Article'),
    btrim(p_source_url),
    nullif(btrim(p_ai_summary), ''),
    nullif(btrim(p_linkedin_post), ''),
    nullif(btrim(p_linkedin_post_url), ''),
    nullif(btrim(p_linkedin_post_id), ''),
    p_linkedin_published_at,
    coalesce(p_initial_topics, '{}'),
    coalesce(p_raw_metadata, '{}'::jsonb),
    now(),
    'draft',
    'member'
  )
  on conflict (pmid) do update set
    doi = coalesce(excluded.doi, public.research_items.doi),
    title = excluded.title,
    abstract = coalesce(excluded.abstract, public.research_items.abstract),
    authors = case
      when cardinality(excluded.authors) > 0 then excluded.authors
      else public.research_items.authors
    end,
    journal = coalesce(excluded.journal, public.research_items.journal),
    publication_date = coalesce(excluded.publication_date, public.research_items.publication_date),
    published_year = coalesce(excluded.published_year, public.research_items.published_year),
    document_type = excluded.document_type,
    source_url = excluded.source_url,
    ai_summary = coalesce(excluded.ai_summary, public.research_items.ai_summary),
    linkedin_post = coalesce(excluded.linkedin_post, public.research_items.linkedin_post),
    linkedin_post_url = coalesce(excluded.linkedin_post_url, public.research_items.linkedin_post_url),
    linkedin_post_id = coalesce(excluded.linkedin_post_id, public.research_items.linkedin_post_id),
    linkedin_published_at = coalesce(excluded.linkedin_published_at, public.research_items.linkedin_published_at),
    raw_metadata = public.research_items.raw_metadata || excluded.raw_metadata,
    last_ingested_at = now()
    -- Intentionally NOT updating editorially managed fields:
    -- status, access_tier, slug, topics, editorial_notes,
    -- cover_image_url, pdf_storage_path, published_at
  returning * into v_result;

  return v_result;
end;
$$;

revoke all on function public.upsert_pubmed_research_item(
  text, text, text, text, text[], text, date, integer, text, text, text, text, text, text, timestamptz, text[], jsonb
) from public, anon, authenticated;
grant execute on function public.upsert_pubmed_research_item(
  text, text, text, text, text[], text, date, integer, text, text, text, text, text, text, timestamptz, text[], jsonb
) to service_role;

-- =========================================================================
-- ROW-LEVEL SECURITY (RLS) & TABLE GRANTS
-- =========================================================================
alter table public.research_items enable row level security;

revoke all on public.research_items from public, anon, authenticated;
grant select on public.research_items to anon, authenticated;
grant select, insert, update on public.research_items to service_role;

drop policy if exists "Anyone can read free published research" on public.research_items;
drop policy if exists "Anonymous visitors can read free published research" on public.research_items;
create policy "Anonymous visitors can read free published research"
  on public.research_items for select to anon
  using (status = 'published' and access_tier = 'free');

drop policy if exists "Authenticated users can read free published research" on public.research_items;
create policy "Authenticated users can read free published research"
  on public.research_items for select to authenticated
  using (status = 'published' and access_tier = 'free');

drop policy if exists "Active members can read member published research" on public.research_items;
create policy "Active members can read member published research"
  on public.research_items for select to authenticated
  using (
    status = 'published'
    and access_tier = 'member'
    and exists (
      select 1
      from public.member_profiles mp
      where mp.id = (select auth.uid())
        and mp.subscription_status = 'active'
    )
  );

-- Optional: if `public.is_quote_admin()` from `supabase/quote_requests.sql` is installed
-- and you want designated ImpactQi admins to review/publish drafts via Supabase Auth:
-- drop policy if exists "Admins can manage research items" on public.research_items;
-- create policy "Admins can manage research items"
--   on public.research_items for all to authenticated
--   using (public.is_quote_admin())
--   with check (public.is_quote_admin());
