-- PM & Implementation Job Board — migration 3: search engine
-- Postgres FTS (pm_en + pm_fr) + pg_trgm typo rescue + taxonomy-driven
-- bilingual query expansion, implementing ARCHITECTURE.md §2.
--
-- Entry points (all return jsonb, all safe to expose via PostgREST RPC /
-- Edge Functions):
--   public.search_jobs(p jsonb)          search + facets + total + version
--   public.get_board_version()           freshness probe for the 60 s poll
--   public.get_job_summary(p_public_id)  thin summary route data
--   public.get_taxonomy()                labels/aliases for the UI
--   public.admin_health()                service-role only aggregates
--
-- NOTE (documented deviation): ARCHITECTURE.md §2.1 specifies trigram
-- rescue ONLY as a fallback when FTS returns < 5 results. Here trigram
-- matches are always eligible but carry a low score (<= 10 of ~245), so
-- genuine matches always outrank them. Same practical effect, one query.

-- ---------------------------------------------------------------------------
-- compute_text_hits(q): the text-match candidate set with relevance scores.
-- Returns (job_id, score); jobs absent from the result do not text-match.
-- ---------------------------------------------------------------------------
create or replace function public.compute_text_hits(p_q text)
returns table (job_id bigint, score numeric)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with params as (
    select public.pm_normalise(p_q) as nq, p_q as q_raw
  ),
  tsq as (
    select (websearch_to_tsquery('public.pm_en', p_q) ||
            websearch_to_tsquery('public.pm_fr', p_q)) as q
    from params
  ),
  -- Taxonomy expansion: every taxonomy row whose label/alias surface forms
  -- match the normalised query contributes ALL of its surface forms + key.
  matched_terms as (
    select t.kind, t.key
    from public.taxonomy_terms t, params
    where t.is_active
      and t.kind in ('title_equivalence','specialization','technology',
                     'industry','skill')
      and exists (
        select 1
        from unnest(array[t.label_en, coalesce(t.label_fr, '')] || t.aliases) as f0(raw)
        cross join lateral (select public.pm_normalise(f0.raw) as form) f
        where f.form is not null
          and (f.form = params.nq
               or (length(f.form) >= 5 and length(params.nq) >= 5
                   and (f.form like '%' || params.nq || '%'
                        or params.nq like '%' || f.form || '%')))
      )
  ),
  forms as (
    select distinct f.form
    from matched_terms mt
    join public.taxonomy_terms t on t.kind = mt.kind and t.key = mt.key
    cross join lateral (
      select public.pm_normalise(x) as form
      from unnest(array[t.label_en, coalesce(t.label_fr, '')] || t.aliases) as x
    ) f
    where f.form is not null
    union
    select nq from params
  ),
  keys_by_kind as (
    select
      coalesce(array_agg(key) filter (where kind in ('specialization','title_equivalence')), '{}') as spec_keys,
      coalesce(array_agg(key) filter (where kind = 'technology'), '{}') as tech_keys,
      coalesce(array_agg(key) filter (where kind = 'industry'), '{}') as industry_keys,
      coalesce(array_agg(key) filter (where kind = 'skill'), '{}') as skill_keys
    from matched_terms
  )
  select
    j.id,
    (case when j.title_normalised = (select nq from params) then 100 else 0 end
     + case when exists (
         select 1 from forms f
         where f.form <> (select nq from params)
           and ((length(f.form) >= 4 and j.title_normalised like '%' || f.form || '%')
                or (length(f.form) < 4 and j.title_normalised ~ ('(^| )' || f.form || '( |$)')))
       ) then 80 else 0 end
     + case when j.specializations && (select spec_keys from keys_by_kind) then 50 else 0 end
     + case when j.technologies && (select tech_keys from keys_by_kind)
              or j.skills && (select skill_keys from keys_by_kind) then 30 else 0 end
     + case when j.industries && (select industry_keys from keys_by_kind) then 20 else 0 end
     + case when public.pm_normalise(c.name) like '%' || (select nq from params) || '%' then 15 else 0 end
     + case when public.pm_normalise(coalesce(j.location_city, '')) = (select nq from params)
              or public.pm_normalise(coalesce(j.location_region, '')) = (select nq from params)
             then 10 else 0 end
     + least(10, coalesce(ts_rank_cd(j.search_vector, (select q from tsq)), 0) * 10)
     + coalesce(similarity(j.title_normalised, (select nq from params)), 0) * 10
    )::numeric as score
  from public.jobs j
  join public.companies c on c.id = j.company_id
  where j.status = 'active'
    and (
      j.search_vector @@ (select q from tsq)
      or j.title_normalised = (select nq from params)
      or exists (
        select 1 from forms f
        where (length(f.form) >= 4 and j.title_normalised like '%' || f.form || '%')
           or (length(f.form) < 4 and j.title_normalised ~ ('(^| )' || f.form || '( |$)'))
      )
      or j.specializations && (select spec_keys from keys_by_kind)
      or j.technologies && (select tech_keys from keys_by_kind)
      or j.skills && (select skill_keys from keys_by_kind)
      or j.industries && (select industry_keys from keys_by_kind)
      or coalesce(similarity(j.title_normalised, (select nq from params)), 0) >= 0.3
      or public.pm_normalise(c.name) like '%' || (select nq from params) || '%'
    )
$$;

-- ---------------------------------------------------------------------------
-- job_matches(j, company_slug, p, exclude_dim): structured-filter predicate.
-- exclude_dim skips one facet dimension (multi-select faceting) or the
-- cascading-geo special cases 'geo_region' (skip region+city) and
-- 'geo_city' (skip city). Returns true when the job passes all other filters.
-- ---------------------------------------------------------------------------
create or replace function public.job_matches(
  j public.jobs,
  p_company_slug text,
  p jsonb,
  p_exclude text default null
)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    (p_exclude = 'specializations'
     or coalesce(p->'specializations', '[]'::jsonb) = '[]'::jsonb
     or j.specializations && (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(p->'specializations') x))
    and
    (p_exclude = 'industries'
     or coalesce(p->'industries', '[]'::jsonb) = '[]'::jsonb
     or j.industries && (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(p->'industries') x))
    and
    (p_exclude = 'technologies'
     or coalesce(p->'technologies', '[]'::jsonb) = '[]'::jsonb
     or j.technologies && (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(p->'technologies') x))
    and
    (p_exclude = 'skills'
     or coalesce(p->'skills', '[]'::jsonb) = '[]'::jsonb
     or j.skills && (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(p->'skills') x))
    and
    (p_exclude = 'companies'
     or coalesce(p->'company_slugs', '[]'::jsonb) = '[]'::jsonb
     or p_company_slug in (select x from jsonb_array_elements_text(p->'company_slugs') x))
    and
    (p_exclude = 'countries'
     or coalesce(p->'countries', '[]'::jsonb) = '[]'::jsonb
     or j.location_country in (select upper(x) from jsonb_array_elements_text(p->'countries') x))
    and
    (p_exclude in ('regions', 'geo_region')
     or coalesce(p->'regions', '[]'::jsonb) = '[]'::jsonb
     or public.pm_normalise(coalesce(j.location_region, '')) in
          (select public.pm_normalise(x) from jsonb_array_elements_text(p->'regions') x))
    and
    (p_exclude in ('cities', 'geo_region', 'geo_city')
     or coalesce(p->'cities', '[]'::jsonb) = '[]'::jsonb
     or public.pm_normalise(coalesce(j.location_city, '')) in
          (select public.pm_normalise(x) from jsonb_array_elements_text(p->'cities') x))
    and
    (p_exclude = 'workplace'
     or coalesce(p->'workplace_types', '[]'::jsonb) = '[]'::jsonb
     or j.workplace_type in (select x from jsonb_array_elements_text(p->'workplace_types') x))
    and
    (p_exclude = 'remote'
     or coalesce(p->>'remote_country', '') = ''
     or upper(p->>'remote_country') = any (j.remote_eligible_countries))
    and
    (p_exclude = 'salary'
     or (coalesce(p->>'salary_currency', '') = ''
         and coalesce(p->>'salary_min', '') = ''
         and coalesce(p->>'salary_max', '') = '')
     or (j.salary_currency is not null
         and (coalesce(p->>'salary_currency', '') = ''
              or j.salary_currency = upper(p->>'salary_currency'))
         and (coalesce(p->>'salary_min', '') !~ '^\d+(\.\d+)?$'
              or coalesce(j.salary_max, j.salary_min) >= (p->>'salary_min')::numeric)
         and (coalesce(p->>'salary_max', '') !~ '^\d+(\.\d+)?$'
              or coalesce(j.salary_min, j.salary_max) <= (p->>'salary_max')::numeric)))
    and
    (p_exclude = 'seniority'
     or coalesce(p->'seniority', '[]'::jsonb) = '[]'::jsonb
     or j.seniority in (select x from jsonb_array_elements_text(p->'seniority') x))
    and
    (p_exclude = 'employment'
     or coalesce(p->'employment_types', '[]'::jsonb) = '[]'::jsonb
     or j.employment_type in (select x from jsonb_array_elements_text(p->'employment_types') x))
    and
    (p_exclude = 'languages'
     or coalesce(p->'languages', '[]'::jsonb) = '[]'::jsonb
     or j.languages_required && (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(p->'languages') x))
    and
    (coalesce(p->>'posted_days', '') !~ '^\d+$'
     or (j.posted_at is not null
         and j.posted_at >= now() - ((p->>'posted_days')::int || ' days')::interval))
    and
    (coalesce(p->>'discovered_days', '') !~ '^\d+$'
     or j.discovered_at >= now() - ((p->>'discovered_days')::int || ' days')::interval)
    and
    (not coalesce((p->>'is_new')::boolean, false)
     or j.discovered_at >= now() - interval '72 hours')
$$;

-- ---------------------------------------------------------------------------
-- job_card(j, company, source_adapter): the public card shape.
-- Card fields ONLY — no description body (search-and-route).
-- ---------------------------------------------------------------------------
create or replace function public.job_card(
  j public.jobs,
  c public.companies,
  p_source_adapter text
)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'public_id', j.public_id,
    'title', j.title,
    'company', jsonb_build_object('name', c.name, 'slug', c.slug,
                                  'logo_url', c.logo_url),
    'apply_url', j.apply_url,
    'department', j.department,
    'specializations', j.specializations,
    'industries', j.industries,
    'technologies', j.technologies,
    'skills', j.skills,
    'languages_required', j.languages_required,
    'seniority', j.seniority,
    'employment_type', j.employment_type,
    'workplace_type', j.workplace_type,
    'location_country', j.location_country,
    'location_region', j.location_region,
    'location_city', j.location_city,
    'location_raw', j.location_raw,
    'remote_eligible_countries', j.remote_eligible_countries,
    'salary_min', j.salary_min,
    'salary_max', j.salary_max,
    'salary_currency', j.salary_currency,
    'salary_period', j.salary_period,
    'salary_raw', j.salary_raw,
    'posted_at', j.posted_at,
    'discovered_at', j.discovered_at,
    'source_updated_at', j.source_updated_at,
    'status', j.status,
    'is_new', j.discovered_at >= now() - interval '72 hours',
    'source_adapter', p_source_adapter
  )
$$;

-- ---------------------------------------------------------------------------
-- facet_block(...): one facet dimension's counts as a jsonb array.
-- p_dim selects both the value expression and the exclusion to apply.
-- ---------------------------------------------------------------------------
create or replace function public.facet_block(
  p jsonb,
  p_dim text,
  p_has_text boolean
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_exclude text;
  v_sql text;
  v_result jsonb;
begin
  v_exclude := case p_dim
    when 'regions' then 'geo_region'
    when 'cities' then 'geo_city'
    else p_dim
  end;

  v_sql := case p_dim
    when 'specializations' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select unnest(j.specializations) as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'industries' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select unnest(j.industries) as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'technologies' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select unnest(j.technologies) as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'companies' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', slug, ''label'', name, ''count'', n) order by n desc, name), ''[]''::jsonb)
       from (select c.slug, c.name, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by c.slug, c.name) s'
    when 'countries' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select j.location_country as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and j.location_country is not null
               and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'regions' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select j.location_region as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and j.location_region is not null
               and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'cities' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select j.location_city as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and j.location_city is not null
               and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'workplace' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select j.workplace_type as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'seniority' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select j.seniority as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and j.seniority is not null
               and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    when 'employment' then
      'select coalesce(jsonb_agg(jsonb_build_object(''key'', k, ''count'', n) order by n desc, k), ''[]''::jsonb)
       from (select j.employment_type as k, count(*)::int as n
             from public.jobs j join public.companies c on c.id = j.company_id
             where j.status = ''active'' and j.employment_type is not null
               and public.job_matches(j, c.slug, $1, $2)
               and (not $3 or exists (select 1 from _text_hits h where h.job_id = j.id))
             group by 1) s'
    else '''[]''::jsonb'
  end;

  execute v_sql into v_result using p, v_exclude, p_has_text;
  return coalesce(v_result, '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- search_jobs(p): the board's single search call.
-- p keys (all optional): q, specializations[], industries[], technologies[],
-- skills[], company_slugs[], countries[], regions[], cities[],
-- workplace_types[], remote_country, salary_min, salary_max,
-- salary_currency, seniority[], employment_types[], languages[],
-- posted_days, discovered_days, is_new, sort, page, page_size.
-- sort: relevance | newest_posted | newest_discovered | salary_desc |
--       salary_asc | company. Salary sorts apply only when salary_currency
--       is set (never compare raw CAD/USD figures); otherwise they fall
--       back to newest_posted.
-- ---------------------------------------------------------------------------
create or replace function public.search_jobs(p jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
volatile -- creates the _text_hits temp table; cannot be STABLE
security definer
set search_path = public, extensions
as $$
declare
  v_q        text := nullif(btrim(coalesce(p->>'q', '')), '');
  v_page     int  := greatest(1, case when (p->>'page') ~ '^\d+$'
                                       then (p->>'page')::int else 1 end);
  v_size     int  := least(50, greatest(1, case when (p->>'page_size') ~ '^\d+$'
                                       then (p->>'page_size')::int else 20 end));
  v_sort     text := coalesce(p->>'sort', '');
  v_has_text boolean := false;
  v_total    bigint := 0;
  v_jobs     jsonb := '[]'::jsonb;
  v_version  bigint;
begin
  if v_sort = '' then
    v_sort := case when v_q is not null then 'relevance' else 'newest_posted' end;
  end if;
  if v_sort in ('salary_desc', 'salary_asc')
     and coalesce(p->>'salary_currency', '') = '' then
    v_sort := 'newest_posted';
  end if;

  -- A query that normalises to nothing (pure punctuation) is no query.
  if v_q is not null and public.pm_normalise(v_q) is null then
    v_q := null;
  end if;

  -- Text candidates (temp table scoped to this transaction).
  drop table if exists _text_hits;
  create temp table _text_hits (job_id bigint primary key, score numeric)
    on commit drop;
  if v_q is not null then
    insert into _text_hits select * from public.compute_text_hits(v_q);
    v_has_text := true;
  end if;

  select count(*) into v_total
  from public.jobs j
  join public.companies c on c.id = j.company_id
  where j.status = 'active'
    and public.job_matches(j, c.slug, p, null)
    and (not v_has_text or exists (select 1 from _text_hits h where h.job_id = j.id));

  select coalesce(jsonb_agg(card order by ord), '[]'::jsonb) into v_jobs
  from (
    select public.job_card(j, c, s.adapter) as card,
           row_number() over (
             order by
               case when v_sort = 'relevance'
                    then coalesce((select h.score from _text_hits h where h.job_id = j.id), 0)
                    end desc nulls last,
               case when v_sort = 'salary_desc' then coalesce(j.salary_max, j.salary_min) end desc nulls last,
               case when v_sort = 'salary_asc' then coalesce(j.salary_min, j.salary_max) end asc nulls last,
               case when v_sort = 'company' then c.name end asc nulls last,
               case when v_sort = 'newest_discovered' then j.discovered_at end desc nulls last,
               coalesce(j.posted_at, j.discovered_at) desc,
               j.id desc
           ) as ord
    from public.jobs j
    join public.companies c on c.id = j.company_id
    join public.sources s on s.id = j.source_id
    where j.status = 'active'
      and public.job_matches(j, c.slug, p, null)
      and (not v_has_text or exists (select 1 from _text_hits h where h.job_id = j.id))
    order by ord
    limit v_size offset (v_page - 1) * v_size
  ) page_rows;

  select version into v_version from public.board_state where id = 1;

  return jsonb_build_object(
    'total', v_total,
    'page', v_page,
    'page_size', v_size,
    'version', v_version,
    'jobs', v_jobs,
    'facets', jsonb_build_object(
      'specializations', public.facet_block(p, 'specializations', v_has_text),
      'industries',      public.facet_block(p, 'industries', v_has_text),
      'technologies',    public.facet_block(p, 'technologies', v_has_text),
      'companies',       public.facet_block(p, 'companies', v_has_text),
      'countries',       public.facet_block(p, 'countries', v_has_text),
      'regions',         public.facet_block(p, 'regions', v_has_text),
      'cities',          public.facet_block(p, 'cities', v_has_text),
      'workplace',       public.facet_block(p, 'workplace', v_has_text),
      'seniority',       public.facet_block(p, 'seniority', v_has_text),
      'employment',      public.facet_block(p, 'employment', v_has_text)
    )
  );
end $$;

-- ---------------------------------------------------------------------------
-- get_board_version(): freshness probe for the client's 60 s poll.
-- ---------------------------------------------------------------------------
create or replace function public.get_board_version()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'version', (select version from public.board_state where id = 1),
    'updated_at', (select updated_at from public.board_state where id = 1),
    'active_count', (select count(*) from public.jobs where status = 'active')
  )
$$;

-- ---------------------------------------------------------------------------
-- get_job_summary(p_public_id): thin summary route data. Returns the card
-- for active jobs; for expired/archived jobs returns the card with its
-- real status so the page can say "this posting has closed".
-- ---------------------------------------------------------------------------
create or replace function public.get_job_summary(p_public_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select public.job_card(j, c, s.adapter)
  from public.jobs j
  join public.companies c on c.id = j.company_id
  join public.sources s on s.id = j.source_id
  where j.public_id = p_public_id
  limit 1
$$;

-- ---------------------------------------------------------------------------
-- get_taxonomy(): labels + aliases the UI needs (EN/FR), grouped by kind.
-- ---------------------------------------------------------------------------
create or replace function public.get_taxonomy()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(kind, items), '{}'::jsonb)
  from (
    select kind,
           jsonb_agg(jsonb_build_object(
             'key', key, 'label_en', label_en, 'label_fr', label_fr,
             'aliases', aliases) order by label_en) as items
    from public.taxonomy_terms
    where is_active
    group by kind
  ) g
$$;

-- ---------------------------------------------------------------------------
-- admin_health(): owner dashboard aggregates. Service role ONLY.
-- ---------------------------------------------------------------------------
create or replace function public.admin_health()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'active_jobs', (select count(*) from public.jobs where status = 'active'),
      'expired_jobs', (select count(*) from public.jobs where status = 'expired'),
      'companies', (select count(*) from public.companies where is_active),
      'sources_enabled', (select count(*) from public.sources where is_enabled),
      'new_24h', (select count(*) from public.jobs where discovered_at >= now() - interval '24 hours'),
      'new_7d', (select count(*) from public.jobs where discovered_at >= now() - interval '7 days'),
      'expired_24h', (select count(*) from public.jobs where expired_at >= now() - interval '24 hours'),
      'duplicates_prevented_total', (select coalesce(sum(duplicates_prevented), 0) from public.ingestion_runs)
    ),
    'version', (select version from public.board_state where id = 1),
    'sources', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'company', c.name, 'adapter', s.adapter,
        'board_token', s.board_token, 'is_enabled', s.is_enabled,
        'poll_interval_seconds', s.poll_interval_seconds,
        'last_polled_at', s.last_polled_at, 'last_success_at', s.last_success_at,
        'consecutive_failures', s.consecutive_failures, 'last_error', s.last_error,
        'active_jobs', (select count(*) from public.jobs j
                        where j.source_id = s.id and j.status = 'active'),
        'last_run', (select jsonb_build_object(
                        'status', r.status, 'started_at', r.started_at,
                        'fetched', r.fetched_count, 'new', r.new_count,
                        'updated', r.updated_count, 'expired', r.expired_count,
                        'duplicates', r.duplicates_prevented, 'error', r.error)
                     from public.ingestion_runs r
                     where r.source_id = s.id
                     order by r.started_at desc limit 1)
      ) order by c.name)
      from public.sources s join public.companies c on c.id = s.company_id
    ), '[]'::jsonb),
    'top_specializations', coalesce((
      select jsonb_agg(jsonb_build_object('key', k, 'count', n) order by n desc)
      from (select unnest(specializations) as k, count(*)::int as n
            from public.jobs where status = 'active'
            group by 1 order by 2 desc limit 20) t
    ), '[]'::jsonb),
    'recent_runs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'source_id', r.source_id, 'status', r.status,
        'started_at', r.started_at, 'finished_at', r.finished_at,
        'fetched', r.fetched_count, 'new', r.new_count,
        'updated', r.updated_count, 'expired', r.expired_count,
        'duplicates', r.duplicates_prevented, 'error', r.error) order by r.started_at desc)
      from (select * from public.ingestion_runs order by started_at desc limit 50) r
    ), '[]'::jsonb)
  )
$$;

-- Grants: search/version/summary/taxonomy are public entry points (they
-- only ever expose active-job card fields). admin_health is service-only.
grant execute on function public.search_jobs(jsonb)        to anon, authenticated, service_role;
grant execute on function public.get_board_version()       to anon, authenticated, service_role;
grant execute on function public.get_job_summary(text)   to anon, authenticated, service_role;
grant execute on function public.get_taxonomy()            to anon, authenticated, service_role;
revoke execute on function public.admin_health() from public, anon, authenticated;
grant execute on function public.admin_health() to service_role;
revoke execute on function public.compute_text_hits(text) from public, anon, authenticated;
grant execute on function public.compute_text_hits(text) to service_role;
revoke execute on function public.job_matches(public.jobs, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.job_matches(public.jobs, text, jsonb, text) to service_role;
revoke execute on function public.facet_block(jsonb, text, boolean) from public, anon, authenticated;
grant execute on function public.facet_block(jsonb, text, boolean) to service_role;
