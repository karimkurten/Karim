-- Migration: salary statistics for the /pm-jobs/salaries page
-- (SEO expansion, 2026-12-22).
--
-- get_salary_stats(): live aggregates computed ONLY from active jobs that
-- disclose pay (salary_min or salary_max set). Grouped by specialization x
-- advertised country x currency x salary period, exactly as stored:
-- currencies are never mixed in one figure and rates are never converted
-- between periods. A segment is returned only when at least 5 postings
-- disclose pay. Postings whose employer did not state a salary period are
-- excluded from the medians (their basis is unknown) but counted in the
-- coverage block so the page can state coverage honestly.

create or replace function public.get_salary_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with disclosed as (
    select j.*
    from public.jobs j
    where j.status = 'active'
      and (j.salary_min is not null or j.salary_max is not null)
  ),
  segments as (
    select s.spec_key,
           d.location_country as country,
           d.salary_currency as currency,
           d.salary_period as period,
           count(*) as n,
           round(percentile_cont(0.5) within group (order by d.salary_min)) as median_min,
           round(percentile_cont(0.5) within group (order by d.salary_max)) as median_max
    from disclosed d
    cross join lateral unnest(d.specializations) as s(spec_key)
    where d.salary_period is not null
      and d.salary_currency is not null
      and d.location_country is not null
    group by s.spec_key, d.location_country, d.salary_currency, d.salary_period
    having count(*) >= 5
  )
  select jsonb_build_object(
    'generated_at', now(),
    'total_active', (select count(*) from public.jobs where status = 'active'),
    'with_salary', (select count(*) from disclosed),
    'with_salary_and_period', (select count(*) from disclosed where salary_period is not null),
    'segments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'specialization', spec_key,
        'country', country,
        'currency', currency,
        'period', period,
        'n', n,
        'median_min', median_min,
        'median_max', median_max
      ) order by n desc)
      from segments
    ), '[]'::jsonb)
  )
$$;

grant execute on function public.get_salary_stats() to anon, authenticated, service_role;
