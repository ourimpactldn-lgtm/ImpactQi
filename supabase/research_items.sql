
-- ============================================================
-- IMPACTQI: RESEARCH ITEMS DATABASE
-- Complete schema and ingestion function
-- ============================================================

begin;

-- 1. MAIN RESEARCH TABLE
-- ============================================================

create table if not exists public.research_items (
    id uuid primary key default gen_random_uuid(),

    source_type text not null default 'pubmed'
        check (source_type in ('pubmed', 'impactqi', 'external')),

    pmid text
        check (pmid is null or pmid ~ '^[0-9]{1,20}$'),

    doi text,
    citation text,

    title text not null
        check (char_length(btrim(title)) between 1 and 500),

    abstract text,
    authors text[] not null default '{}',
    journal text,
    publication_date date,

    published_year integer
        check (published_year is null or published_year between 1900 and 2100),

    document_type text not null default 'Journal Article'
        check (char_length(btrim(document_type)) between 1 and 100),

    source_url text not null
        check (source_url ~* '^https?://' or source_url ~ '^/'),

    ai_summary text,

    linkedin_post text,
    linkedin_post_url text
        check (linkedin_post_url is null or linkedin_post_url ~* '^https?://'),

    linkedin_post_id text,
    linkedin_published_at timestamptz,

    raw_metadata jsonb not null default '{}'::jsonb,
    last_ingested_at timestamptz,

    status text not null default 'draft'
        check (status in ('draft', 'published', 'archived')),

    access_tier text not null default 'member'
        check (access_tier in ('free', 'member')),

    slug text,
    topics text[] not null default '{}',
    editorial_notes text,

    cover_image_url text,
    pdf_storage_path text,
    published_at timestamptz,

    -- New classification fields
    disciplines text[] not null default '{}',
    demographics text[] not null default '{}',
    public_health_programs text[] not null default '{}',
    geography text[] not null default '{}',

    priority_rating integer
        check (priority_rating is null or priority_rating between 1 and 5),

    is_key_research boolean not null default false,
    is_high_value boolean not null default false,

    search_vector tsvector,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint research_items_pmid_unique unique (pmid),
    constraint research_items_slug_unique unique (slug)
);


-- 2. ADD NEW FIELDS TO EXISTING TABLE
-- ============================================================

alter table public.research_items
    add column if not exists citation text,
    add column if not exists disciplines text[] not null default '{}',
    add column if not exists demographics text[] not null default '{}',
    add column if not exists public_health_programs text[] not null default '{}',
    add column if not exists geography text[] not null default '{}',
    add column if not exists priority_rating integer,
    add column if not exists is_key_research boolean not null default false,
    add column if not exists is_high_value boolean not null default false;

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conname = 'research_items_priority_rating_check'
          and conrelid = 'public.research_items'::regclass
    ) then
        alter table public.research_items
            add constraint research_items_priority_rating_check
            check (
                priority_rating is null
                or priority_rating between 1 and 5
            );
    end if;
end;
$$;


-- 3. FULL-TEXT SEARCH
-- ============================================================

drop index if exists public.research_items_search_vector_gin_idx;

alter table public.research_items
    drop column if exists search_vector;

alter table public.research_items
    add column search_vector tsvector;

create or replace function public.update_research_items_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.search_vector :=
        setweight(
            to_tsvector('english'::regconfig, coalesce(new.title, '')),
            'A'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(new.citation, '')),
            'B'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(new.ai_summary, '')),
            'B'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(new.journal, '')),
            'C'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(new.abstract, '')),
            'D'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(array_to_string(new.topics, ' '), '')),
            'C'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(array_to_string(new.disciplines, ' '), '')),
            'C'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(array_to_string(new.demographics, ' '), '')),
            'C'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(array_to_string(new.public_health_programs, ' '), '')),
            'C'
        ) ||
        setweight(
            to_tsvector('english'::regconfig, coalesce(array_to_string(new.geography, ' '), '')),
            'C'
        );

    return new;
end;
$$;

drop trigger if exists trg_research_items_search_vector
    on public.research_items;

create trigger trg_research_items_search_vector
before insert or update on public.research_items
for each row
execute function public.update_research_items_search_vector();

-- Rebuild search vectors for existing records
update public.research_items
set updated_at = updated_at;


-- 4. INDEXES
-- ============================================================

create index if not exists research_items_status_tier_date_idx
    on public.research_items (
        status,
        access_tier,
        publication_date desc nulls last
    );

create index if not exists research_items_source_type_idx
    on public.research_items (source_type);

create index if not exists research_items_topics_gin_idx
    on public.research_items using gin (topics);

create index if not exists research_items_disciplines_gin_idx
    on public.research_items using gin (disciplines);

create index if not exists research_items_demographics_gin_idx
    on public.research_items using gin (demographics);

create index if not exists research_items_public_health_programs_gin_idx
    on public.research_items using gin (public_health_programs);

create index if not exists research_items_geography_gin_idx
    on public.research_items using gin (geography);

create index if not exists research_items_priority_rating_idx
    on public.research_items (priority_rating);

create index if not exists research_items_search_vector_gin_idx
    on public.research_items using gin (search_vector);


-- 5. TIMESTAMP TRIGGER
-- ============================================================

create or replace function public.set_research_items_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := now();

    if new.status = 'published'
       and new.published_at is null then
        new.published_at := now();
    end if;

    return new;
end;
$$;

drop trigger if exists trg_research_items_updated_at
    on public.research_items;

drop trigger if exists trg_research_items_timestamps
    on public.research_items;

create trigger trg_research_items_timestamps
before insert or update on public.research_items
for each row
execute function public.set_research_items_timestamps();


-- 6. REMOVE PREVIOUS INGESTION FUNCTION VERSIONS
-- ============================================================

drop function if exists public.upsert_pubmed_research_item(
    text, text, text, text, text[], text, date, integer,
    text, text, text, text, text[], jsonb
);

drop function if exists public.upsert_pubmed_research_item(
    text, text, text, text, text[], text, date, integer,
    text, text, text, text, text, text, timestamptz, text[], jsonb
);


-- 7. EXTENDED PUBMED INGESTION FUNCTION
-- ============================================================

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
    p_raw_metadata jsonb default '{}'::jsonb,

    -- New fields
    p_citation text default null,
    p_disciplines text[] default null,
    p_demographics text[] default null,
    p_public_health_programs text[] default null,
    p_geography text[] default null,
    p_priority_rating integer default null,
    p_is_key_research boolean default null,
    p_is_high_value boolean default null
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
        raise exception 'p_pmid is required';
    end if;

    if p_title is null or btrim(p_title) = '' then
        raise exception 'p_title is required';
    end if;

    if p_source_url is null or btrim(p_source_url) = '' then
        raise exception 'p_source_url is required';
    end if;

    if p_priority_rating is not null
       and p_priority_rating not between 1 and 5 then
        raise exception 'p_priority_rating must be between 1 and 5';
    end if;

    insert into public.research_items as current_item (
        source_type,
        pmid,
        doi,
        citation,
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
        access_tier,
        disciplines,
        demographics,
        public_health_programs,
        geography,
        priority_rating,
        is_key_research,
        is_high_value
    )
    values (
        'pubmed',
        btrim(p_pmid),
        nullif(btrim(p_doi), ''),
        nullif(btrim(p_citation), ''),
        btrim(p_title),
        nullif(btrim(p_abstract), ''),
        coalesce(p_authors, '{}'),
        nullif(btrim(p_journal), ''),
        p_publication_date,
        coalesce(
            p_published_year,
            extract(year from p_publication_date)::integer
        ),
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
        'member',
        coalesce(p_disciplines, '{}'),
        coalesce(p_demographics, '{}'),
        coalesce(p_public_health_programs, '{}'),
        coalesce(p_geography, '{}'),
        p_priority_rating,
        coalesce(p_is_key_research, false),
        coalesce(p_is_high_value, false)
    )

    on conflict (pmid) do update set

        doi = coalesce(excluded.doi, current_item.doi),
        citation = coalesce(excluded.citation, current_item.citation),
        title = excluded.title,
        source_url = excluded.source_url,

        abstract = coalesce(excluded.abstract, current_item.abstract),

        authors = case
            when cardinality(excluded.authors) > 0
            then excluded.authors
            else current_item.authors
        end,

        journal = coalesce(excluded.journal, current_item.journal),
        publication_date = coalesce(excluded.publication_date, current_item.publication_date),
        published_year = coalesce(excluded.published_year, current_item.published_year),
        document_type = excluded.document_type,

        ai_summary = coalesce(excluded.ai_summary, current_item.ai_summary),

        linkedin_post = coalesce(excluded.linkedin_post, current_item.linkedin_post),
        linkedin_post_url = coalesce(excluded.linkedin_post_url, current_item.linkedin_post_url),
        linkedin_post_id = coalesce(excluded.linkedin_post_id, current_item.linkedin_post_id),
        linkedin_published_at = coalesce(excluded.linkedin_published_at, current_item.linkedin_published_at),

        disciplines = case
            when p_disciplines is not null then p_disciplines
            else current_item.disciplines
        end,

        demographics = case
            when p_demographics is not null then p_demographics
            else current_item.demographics
        end,

        public_health_programs = case
            when p_public_health_programs is not null then p_public_health_programs
            else current_item.public_health_programs
        end,

        geography = case
            when p_geography is not null then p_geography
            else current_item.geography
        end,

        priority_rating = coalesce(p_priority_rating, current_item.priority_rating),
        is_key_research = coalesce(p_is_key_research, current_item.is_key_research),
        is_high_value = coalesce(p_is_high_value, current_item.is_high_value),

        raw_metadata = current_item.raw_metadata || excluded.raw_metadata,
        last_ingested_at = now()

    returning * into v_result;

    return v_result;
end;
$$;


-- 8. FUNCTION PERMISSIONS
-- ============================================================

revoke all on function public.upsert_pubmed_research_item(
    text, text, text, text, text[], text, date, integer,
    text, text, text, text, text, text, timestamptz, text[], jsonb,
    text, text[], text[], text[], text[], integer, boolean, boolean
) from public, anon, authenticated;

grant execute on function public.upsert_pubmed_research_item(
    text, text, text, text, text[], text, date, integer,
    text, text, text, text, text, text, timestamptz, text[], jsonb,
    text, text[], text[], text[], text[], integer, boolean, boolean
) to service_role;


-- 9. ROW LEVEL SECURITY
-- ============================================================

alter table public.research_items enable row level security;

revoke all on public.research_items
    from public, anon, authenticated;

grant select on public.research_items
    to anon, authenticated;

grant select, insert, update on public.research_items
    to service_role;


drop policy if exists "Anyone can read free published research"
    on public.research_items;

drop policy if exists "Anonymous visitors can read free published research"
    on public.research_items;

create policy "Anonymous visitors can read free published research"
on public.research_items
for select
to anon
using (
    status = 'published'
    and access_tier = 'free'
);


drop policy if exists "Authenticated users can read free published research"
    on public.research_items;

create policy "Authenticated users can read free published research"
on public.research_items
for select
to authenticated
using (
    status = 'published'
    and access_tier = 'free'
);


drop policy if exists "Active members can read member published research"
    on public.research_items;

create policy "Active members can read member published research"
on public.research_items
for select
to authenticated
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


-- 10. FINISH
-- ============================================================

commit;
