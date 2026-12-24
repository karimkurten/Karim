-- Full job descriptions on the detail view (owner decision 2026-12-24).
--
-- Supersedes the 2026-12-16 "no hosted full descriptions" note FOR THE
-- DETAIL VIEW ONLY (/pm-jobs/job/:publicId): clicking a job now shows the
-- full description exactly as the employer's permitted feed carries it,
-- and the detail view's Apply button routes to the employer's own
-- posting. The board still takes no applications. List cards keep the
-- <=320-char snippet, search keeps indexing the snippet only, and there
-- is still NO JobPosting markup anywhere (owner has not asked for it).

alter table public.jobs
  add column if not exists description_text text;

comment on column public.jobs.description_text is
  'Full plain-text job description as carried by the source feed (sanitised at ingest: HTML stripped to text, paragraph breaks kept, capped at 30,000 chars). Rendered only on the detail view. Null where the feed carries no description.';

-- The summary RPC gains the full text alongside the unchanged card shape.
create or replace function public.get_job_summary(p_public_id text)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select public.job_card(j, c, s.adapter)
         || jsonb_build_object('description_text', j.description_text)
  from public.jobs j
  join public.companies c on c.id = j.company_id
  join public.sources s on s.id = j.source_id
  where j.public_id = p_public_id
  limit 1
$function$;
