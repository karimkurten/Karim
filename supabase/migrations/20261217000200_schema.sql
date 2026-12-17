-- PM & Implementation Job Board — migration 2: schema, indexes, triggers, RLS
-- Implements ARCHITECTURE.md §1.2 with the Supabase adaptation (see the
-- addendum in ARCHITECTURE.md): storage is snippet-only — jobs carry a
-- short plain-text snippet for internal indexing/classification, never a
-- full hosted description (search-and-route model).

-- ---------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------
create table public.companies (
  id          bigint generated always as identity primary key,
  name        text not null,
  slug        text not null unique,
  website_url text,
  logo_url    text,
  industries  text[] not null default '{}',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- sources — one row per (employer x ATS board) feed
-- ---------------------------------------------------------------------------
create table public.sources (
  id                      bigint generated always as identity primary key,
  company_id              bigint not null references public.companies(id) on delete cascade,
  adapter                 text not null check (adapter in
                            ('greenhouse','lever','ashby','smartrecruiters',
                             'workable','recruitee','workday_cxs')),
  board_token             text not null,
  base_url                text,
  poll_interval_seconds   int not null default 900 check (poll_interval_seconds >= 60),
  is_enabled              boolean not null default false,
  last_polled_at          timestamptz,
  last_success_at         timestamptz,
  last_etag               text,
  last_modified           text,
  consecutive_failures    int not null default 0,
  last_error              text,
  robots_terms_checked_at date,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (adapter, board_token)
);

-- ---------------------------------------------------------------------------
-- jobs — the canonical record. One row per real-world opening.
-- ---------------------------------------------------------------------------
create table public.jobs (
  id                        bigint generated always as identity primary key,
  public_id                 text unique,
  company_id                bigint not null references public.companies(id),
  source_id                 bigint not null references public.sources(id),
  source_job_id             text not null,
  title                     text not null,
  title_normalised          text,
  apply_url                 text not null,
  -- Internal indexing only (FTS + classifier input). NEVER rendered as a
  -- hosted description page. Snippet discipline: ingest stores at most
  -- ~1000 chars of plain text (Supabase Free 500 MB ceiling).
  description_snippet       text,
  department                text,
  specializations           text[] not null default '{}',
  industries                text[] not null default '{}',
  technologies              text[] not null default '{}',
  skills                    text[] not null default '{}',
  languages_required        text[] not null default '{}',
  seniority                 text check (seniority in
                              ('entry','mid','senior','lead','principal',
                               'director','vp','executive')),
  employment_type           text check (employment_type in
                              ('full_time','part_time','contract','temporary',
                               'internship','freelance')),
  workplace_type            text not null default 'unknown'
                            check (workplace_type in
                              ('onsite','hybrid','remote','unknown')),
  -- Advertised location (as published by the employer).
  location_country          char(2),
  location_region           text,
  location_city             text,
  location_raw              text,
  -- Permitted remote-work countries, ONLY where the source states them.
  -- Empty array = not stated. Never inferred from workplace_type.
  remote_eligible_countries char(2)[] not null default '{}',
  salary_min                numeric,
  salary_max                numeric,
  salary_currency           char(3),
  salary_period             text check (salary_period in
                              ('year','month','week','day','hour')),
  salary_raw                text,
  posted_at                 timestamptz,
  discovered_at             timestamptz not null default now(),
  source_updated_at         timestamptz,
  last_seen_at              timestamptz not null default now(),
  expires_at                timestamptz,
  status                    text not null default 'active'
                            check (status in ('active','expired','archived')),
  expired_at                timestamptz,
  -- Consecutive successful polls of its source in which this job was absent.
  miss_count                int not null default 0,
  dedupe_fingerprint        text,
  content_hash              text,
  search_vector             tsvector,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (source_id, source_job_id)
);

create index jobs_search_vector_gin   on public.jobs using gin (search_vector);
create index jobs_title_trgm_gin      on public.jobs using gin (title_normalised gin_trgm_ops);
create index jobs_fingerprint_idx     on public.jobs (dedupe_fingerprint);
create index jobs_active_idx          on public.jobs (status) where status = 'active';
create index jobs_country_idx         on public.jobs (location_country) where status = 'active';
create index jobs_company_idx         on public.jobs (company_id) where status = 'active';
create index jobs_specs_gin           on public.jobs using gin (specializations);
create index jobs_tech_gin            on public.jobs using gin (technologies);
create index jobs_industries_gin      on public.jobs using gin (industries);
create index jobs_posted_idx          on public.jobs (posted_at desc) where status = 'active';
create index jobs_discovered_idx      on public.jobs (discovered_at desc) where status = 'active';
create index jobs_remote_elig_gin     on public.jobs using gin (remote_eligible_countries);

-- ---------------------------------------------------------------------------
-- job_sources — every source sighting of a canonical job (dedupe evidence)
-- ---------------------------------------------------------------------------
create table public.job_sources (
  job_id        bigint not null references public.jobs(id) on delete cascade,
  source_id     bigint not null references public.sources(id),
  source_job_id text not null,
  apply_url     text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  primary key (source_id, source_job_id)
);
create index job_sources_job_idx on public.job_sources (job_id);

-- ---------------------------------------------------------------------------
-- ingestion_runs — one row per poll of one source (admin audit trail)
-- ---------------------------------------------------------------------------
create table public.ingestion_runs (
  id                    bigint generated always as identity primary key,
  source_id             bigint not null references public.sources(id) on delete cascade,
  started_at            timestamptz not null default now(),
  finished_at           timestamptz,
  status                text not null default 'running'
                        check (status in ('running','ok','error','skipped_backoff')),
  fetched_count         int not null default 0,
  new_count             int not null default 0,
  updated_count         int not null default 0,
  expired_count         int not null default 0,
  duplicates_prevented  int not null default 0,
  rejected_count        int not null default 0,
  http_status           int,
  error                 text,
  created_at            timestamptz not null default now()
);
create index ingestion_runs_source_idx on public.ingestion_runs (source_id, started_at desc);

-- ---------------------------------------------------------------------------
-- taxonomy_terms — the configurable taxonomy (ARCHITECTURE.md §2.3)
-- ---------------------------------------------------------------------------
create table public.taxonomy_terms (
  id        bigint generated always as identity primary key,
  kind      text not null check (kind in
              ('specialization','industry','technology','skill',
               'title_equivalence','synonym')),
  key       text not null,
  label_en  text not null,
  label_fr  text,
  aliases   text[] not null default '{}',
  patterns  text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, key)
);
create index taxonomy_kind_idx on public.taxonomy_terms (kind) where is_active;

-- ---------------------------------------------------------------------------
-- analytics_events — privacy-respecting, no PII, no emails, no accounts
-- ---------------------------------------------------------------------------
create table public.analytics_events (
  id         bigint generated always as identity primary key,
  event_type text not null check (event_type in
               ('search','filter_apply','apply_click','save_job','view_summary')),
  query_text text,
  filters    jsonb,
  job_id     bigint references public.jobs(id) on delete set null,
  created_at timestamptz not null default now()
);
create index analytics_created_idx on public.analytics_events (created_at);

-- ---------------------------------------------------------------------------
-- board_state — monotonic version counter for the client freshness poll.
-- Bumped ONLY when the publicly visible job set changes (insert, delete,
-- or an update to a displayed field) — not on last_seen_at bookkeeping.
-- ---------------------------------------------------------------------------
create table public.board_state (
  id         int primary key,
  version    bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.board_state (id, version) values (1, 0);

-- ---------------------------------------------------------------------------
-- private_config — server-only key/value for the cron dispatcher
-- (function base URL + ingest secret). RLS on, NO policies: service role
-- and the security-definer dispatch function only.
-- ---------------------------------------------------------------------------
create table public.private_config (
  key   text primary key,
  value text not null
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function public.jobs_before_write()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_company_name text;
begin
  new.updated_at := now();
  if new.public_id is null then
    new.public_id := 'j' || new.id::text;
  end if;
  new.title_normalised := public.pm_normalise(new.title);

  select name into v_company_name from public.companies where id = new.company_id;

  -- Weighted bilingual vector: A title, B specializations+technologies,
  -- C company+skills+industries, D snippet+department+location.
  new.search_vector :=
       setweight(to_tsvector('public.pm_en', coalesce(new.title, '')), 'A')
    || setweight(to_tsvector('public.pm_fr', coalesce(new.title, '')), 'A')
    || setweight(to_tsvector('public.pm_en', array_to_string(new.specializations, ' ') || ' ' || array_to_string(new.technologies, ' ')), 'B')
    || setweight(to_tsvector('public.pm_fr', array_to_string(new.specializations, ' ') || ' ' || array_to_string(new.technologies, ' ')), 'B')
    || setweight(to_tsvector('public.pm_en', coalesce(v_company_name, '') || ' ' || array_to_string(new.skills, ' ') || ' ' || array_to_string(new.industries, ' ')), 'C')
    || setweight(to_tsvector('public.pm_fr', coalesce(v_company_name, '') || ' ' || array_to_string(new.skills, ' ') || ' ' || array_to_string(new.industries, ' ')), 'C')
    || setweight(to_tsvector('public.pm_en', coalesce(new.description_snippet, '') || ' ' || coalesce(new.department, '') || ' ' || coalesce(new.location_city, '') || ' ' || coalesce(new.location_region, '')), 'D')
    || setweight(to_tsvector('public.pm_fr', coalesce(new.description_snippet, '') || ' ' || coalesce(new.department, '') || ' ' || coalesce(new.location_city, '') || ' ' || coalesce(new.location_region, '')), 'D');
  return new;
end $$;

create trigger jobs_before_write
  before insert or update on public.jobs
  for each row execute function public.jobs_before_write();

create or replace function public.jobs_bump_version()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or tg_op = 'DELETE' then
    update public.board_state
       set version = version + 1, updated_at = now()
     where id = 1;
    return null;
  end if;
  -- UPDATE: bump only when a publicly displayed field changed.
  if (old.status, old.title, old.company_id, old.location_country,
      old.location_region, old.location_city, old.workplace_type,
      old.remote_eligible_countries, old.salary_min, old.salary_max,
      old.salary_currency, old.salary_period, old.salary_raw,
      old.posted_at, old.specializations, old.technologies,
      old.seniority, old.employment_type, old.apply_url)
     is distinct from
     (new.status, new.title, new.company_id, new.location_country,
      new.location_region, new.location_city, new.workplace_type,
      new.remote_eligible_countries, new.salary_min, new.salary_max,
      new.salary_currency, new.salary_period, new.salary_raw,
      new.posted_at, new.specializations, new.technologies,
      new.seniority, new.employment_type, new.apply_url) then
    update public.board_state
       set version = version + 1, updated_at = now()
     where id = 1;
  end if;
  return null;
end $$;

create trigger jobs_after_write_bump
  after insert or update or delete on public.jobs
  for each row execute function public.jobs_bump_version();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger companies_touch before update on public.companies
  for each row execute function public.touch_updated_at();
create trigger sources_touch before update on public.sources
  for each row execute function public.touch_updated_at();
create trigger taxonomy_touch before update on public.taxonomy_terms
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row-Level Security. Public read = published jobs + reference data only.
-- Everything else is service-role only (Edge Functions). No user accounts
-- exist in this system by design.
-- ---------------------------------------------------------------------------
alter table public.companies        enable row level security;
alter table public.sources          enable row level security;
alter table public.jobs             enable row level security;
alter table public.job_sources      enable row level security;
alter table public.ingestion_runs   enable row level security;
alter table public.taxonomy_terms   enable row level security;
alter table public.analytics_events enable row level security;
alter table public.board_state      enable row level security;
alter table public.private_config   enable row level security;

create policy companies_public_read on public.companies
  for select to anon, authenticated using (true);
create policy taxonomy_public_read on public.taxonomy_terms
  for select to anon, authenticated using (is_active);
create policy jobs_public_read_active on public.jobs
  for select to anon, authenticated using (status = 'active');
create policy board_state_public_read on public.board_state
  for select to anon, authenticated using (true);
-- sources / job_sources / ingestion_runs / analytics_events /
-- private_config: intentionally NO anon policies. Service role bypasses
-- RLS and is the only writer (inside Edge Functions).

-- Table privileges (Supabase grants equivalents by default; stated
-- explicitly so the security model is identical on any Postgres):
-- anon/authenticated may SELECT only the public-read tables, and RLS
-- above further restricts jobs to status='active'.
grant select on public.companies      to anon, authenticated;
grant select on public.taxonomy_terms to anon, authenticated;
grant select on public.board_state    to anon, authenticated;
grant select on public.jobs           to anon, authenticated;
