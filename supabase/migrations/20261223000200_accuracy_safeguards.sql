-- PM & Implementation Job Board — migration: accuracy safeguards
-- (owner-approved 2026-12-23; see ACCURACY-SAFEGUARDS-REPORT-2026-12-23.md)
--
-- Safeguard 1 — rejected-posting records (public.ingestion_rejections).
--   Until now a rejected posting left no trace but the run's
--   rejected_count, so "why is posting X missing?" could not be answered
--   from data. The ingest function now records every rejected posting.
--   VOLUME CONTROL (measured, not guessed): at the settled poll cadence
--   the board evaluates ~65k rejections/day, almost all of them the SAME
--   postings re-rejected on every poll. One row per (run x posting)
--   would reach ~2M rows / 30 days and break the 500 MB free ceiling.
--   So the table holds ONE ROW PER (source, posting): the posting's
--   current rejection state — title, raw location, reason, the first
--   and most recent run that rejected it, first/last seen timestamps
--   and a sighting counter. Every rejected posting IS stored and stays
--   answerable; only identical repeats collapse into the counter.
--   Retention: rows not seen for 30 days are deleted by pm_maintenance()
--   (a posting still being rejected keeps its row fresh; a posting that
--   leaves the feed or enters scope ages out 30 days later).
--
-- Safeguard 2 — daily feed-vs-board reconciliation
--   (public.reconciliation_checks + dispatch_reconcile() + the
--   `reconcile` Edge Function). One row per source per check: the live
--   feed's in-scope count (current taxonomy) vs the board's stored
--   active count for that source, the delta, and a flag. The job only
--   REPORTS divergences — it never deletes or expires jobs; expiry
--   stays with the ingest two-missed-polls rule.
--   FLAG RULE: |delta| > 2, OR delta <> 0 on two consecutive ok checks
--   (a +/-1..2 delta inside one day is normal timing noise: postings
--   added/removed at the source between the check and the last ingest
--   poll, plus the two-miss expiry grace; a small delta that PERSISTS
--   is real drift).

-- ---------------------------------------------------------------------------
-- Safeguard 1: rejection records
-- ---------------------------------------------------------------------------
create table public.ingestion_rejections (
  id            bigint generated always as identity primary key,
  source_id     bigint not null references public.sources(id) on delete cascade,
  run_id        bigint references public.ingestion_runs(id) on delete cascade,
  last_run_id   bigint references public.ingestion_runs(id) on delete set null,
  source_job_id text not null,
  title         text not null,
  location_raw  text,
  reason        text not null
                check (reason in ('out_of_scope', 'invalid_posting', 'duplicate')),
  times_seen    int not null default 1,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  unique (source_id, source_job_id)
);
create index ingestion_rejections_source_idx
  on public.ingestion_rejections (source_id, last_seen_at desc);
create index ingestion_rejections_reason_idx
  on public.ingestion_rejections (reason, last_seen_at desc);
-- "Find posting X" lookups by (partial) title.
create index ingestion_rejections_title_trgm_idx
  on public.ingestion_rejections using gin (title gin_trgm_ops);

alter table public.ingestion_rejections enable row level security;
-- No anon/authenticated policies: server-side (service role) only, same
-- posture as ingestion_runs / private_config.
grant all privileges on public.ingestion_rejections to service_role;
grant usage, select on sequence public.ingestion_rejections_id_seq to service_role;

-- ---------------------------------------------------------------------------
-- Safeguard 2: reconciliation checks
-- ---------------------------------------------------------------------------
create table public.reconciliation_checks (
  id                 bigint generated always as identity primary key,
  source_id          bigint not null references public.sources(id) on delete cascade,
  checked_at         timestamptz not null default now(),
  status             text not null check (status in ('ok', 'check_failed')),
  feed_fetched_count int,
  feed_in_scope_count int,
  board_active_count int,
  delta              int,
  flagged            boolean not null default false,
  error              text,
  created_at         timestamptz not null default now()
);
create index reconciliation_checks_source_idx
  on public.reconciliation_checks (source_id, checked_at desc);

alter table public.reconciliation_checks enable row level security;
grant all privileges on public.reconciliation_checks to service_role;
grant usage, select on sequence public.reconciliation_checks_id_seq to service_role;

-- Latest check per source, with company name — the "is anything drifting?"
-- view. Flagged rows are the ones that need a human look.
create view public.reconciliation_latest as
select distinct on (rc.source_id)
  rc.source_id,
  c.name  as company_name,
  s.adapter,
  s.board_token,
  rc.checked_at,
  rc.status,
  rc.feed_fetched_count,
  rc.feed_in_scope_count,
  rc.board_active_count,
  rc.delta,
  rc.flagged,
  rc.error
from public.reconciliation_checks rc
join public.sources s   on s.id = rc.source_id
join public.companies c on c.id = s.company_id
order by rc.source_id, rc.checked_at desc;

create view public.reconciliation_flagged as
select * from public.reconciliation_latest where flagged;

grant select on public.reconciliation_latest  to service_role;
grant select on public.reconciliation_flagged to service_role;

-- ---------------------------------------------------------------------------
-- Reconcile dispatcher (pg_net -> reconcile Edge Function).
-- Mirrors dispatch_ingest(), but fans out: one POST per source that has
-- no successful check yet today and fewer than 3 attempts today (a feed
-- that keeps failing is retried, not hammered). Capped at 12 per call:
-- the first live run (2026-12-23) showed that firing 60 concurrent
-- checks gets the largest feeds hard-terminated by the platform
-- (HTTP 546); a 15-minute cadence at 12/call still clears all ~139
-- sources in about 3 hours.
-- ---------------------------------------------------------------------------
create or replace function public.dispatch_reconcile()
returns void
language plpgsql
security definer
set search_path = public, net, extensions
as $$
declare
  v_base   text;
  v_secret text;
  v_fired  int := 0;
  r        record;
begin
  select value into v_base   from public.private_config where key = 'functions_base_url';
  select value into v_secret from public.private_config where key = 'ingest_secret';
  if v_base is null or v_secret is null then
    raise notice 'dispatch_reconcile: private_config incomplete — skipping (see SETUP.md)';
    return;
  end if;
  for r in
    select s.id as source_id
      from public.sources s
     where s.is_enabled
       and not exists (
             select 1 from public.reconciliation_checks rc
              where rc.source_id = s.id
                and rc.status = 'ok'
                and rc.checked_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')
       and (select count(*) from public.reconciliation_checks rc
             where rc.source_id = s.id
               and rc.checked_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC') < 3
     order by s.id
     limit 12
  loop
    perform net.http_post(
      url     := rtrim(v_base, '/') || '/functions/v1/reconcile',
      headers := jsonb_build_object(
                   'Content-Type', 'application/json',
                   'x-ingest-secret', v_secret),
      body    := jsonb_build_object('source_id', r.source_id),
      timeout_milliseconds := 30000
    );
    v_fired := v_fired + 1;
  end loop;
  raise notice 'dispatch_reconcile: fired % reconcile request(s)', v_fired;
exception
  when undefined_function or undefined_table or invalid_schema_name then
    raise warning 'dispatch_reconcile: pg_net unavailable in this database — reconciliation must be triggered externally (see SETUP.md)';
end $$;

revoke execute on function public.dispatch_reconcile() from public, anon, authenticated;
grant execute on function public.dispatch_reconcile() to service_role;

-- ---------------------------------------------------------------------------
-- Maintenance: add safeguard retention to pm_maintenance() (full body
-- carried over from migration 20261217000600, plus the two new prunes).
-- ---------------------------------------------------------------------------
create or replace function public.pm_maintenance()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Source-provided expiry dates.
  update public.jobs
     set status = 'expired', expired_at = now()
   where status = 'active'
     and expires_at is not null
     and expires_at < now();

  -- Archive after 90 days expired (rows remain for dedupe history).
  update public.jobs
     set status = 'archived'
   where status = 'expired'
     and expired_at < now() - interval '90 days';

  -- Analytics retention: raw events roll off after 90 days.
  delete from public.analytics_events
   where created_at < now() - interval '90 days';

  -- Ingestion run history: keep 90 days.
  delete from public.ingestion_runs
   where started_at < now() - interval '90 days';

  -- Safeguard 1 retention: rejection records not seen for 30 days.
  delete from public.ingestion_rejections
   where last_seen_at < now() - interval '30 days';

  -- Safeguard 2 retention: reconciliation history, keep 90 days
  -- (~139 rows/day — a few MB a year at most).
  delete from public.reconciliation_checks
   where checked_at < now() - interval '90 days';
end $$;

revoke execute on function public.pm_maintenance() from public, anon, authenticated;
grant execute on function public.pm_maintenance() to service_role;

-- ---------------------------------------------------------------------------
-- Schedule the reconcile dispatcher every 15 minutes (guarded, same
-- pattern as migration 20261217000600).
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'pm-jobs-reconcile-dispatch') then
      perform cron.unschedule('pm-jobs-reconcile-dispatch');
    end if;
    perform cron.schedule('pm-jobs-reconcile-dispatch', '*/15 * * * *',
      $cron$ select public.dispatch_reconcile(); $cron$);
  end if;
exception when others then
  raise warning 'reconcile scheduling failed (%). The job can be scheduled manually later.', sqlerrm;
end $$;
