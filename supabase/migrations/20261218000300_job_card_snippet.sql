-- PM & Implementation Job Board — migration 9: card description snippet (2026-12-18)
-- Owner request: every job card should show a brief snippet from the
-- source posting so visitors can judge a role before clicking Apply.
--
-- The data already exists end to end EXCEPT in the card shape:
-- ingest stores jobs.description_snippet (plain text, <= 1000 chars,
-- snippet-only storage rule — never a full description), but migration
-- 3's job_card() never selected it, so the board search response had
-- no snippet field at all (verified live 2026-12-18: 90/90 active jobs
-- carry a snippet; the field was simply not returned).
--
-- Fix: job_card() gains 'description_snippet', cut for display to at
-- most 320 characters at a word boundary (no ellipsis is appended —
-- the text simply ends). Empty/NULL snippets return NULL so the card
-- hides the block. Everything else in the function is byte-identical
-- to migration 3. get_job_summary() uses job_card() too, so the thin
-- summary route and the saved-jobs view gain the field unchanged.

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
    'description_snippet', (
      case
        when nullif(btrim(j.description_snippet), '') is null then null
        when char_length(j.description_snippet) <= 320 then j.description_snippet
        else rtrim(regexp_replace(left(j.description_snippet, 320), '\s\S*$', ''))
      end
    ),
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
