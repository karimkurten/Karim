-- PM & Implementation Job Board — migration 6: scheduling (pg_cron + pg_net)
-- Supabase: pg_cron and pg_net are available on every project (pg_net is
-- preinstalled in the `net` schema). The CREATE EXTENSION statements are
-- guarded so this migration also runs on vanilla Postgres (where pg_net
-- may not exist — the dispatch function then no-ops with a warning, and
-- the pure-SQL maintenance jobs still schedule if pg_cron is present).
--
-- The dispatcher fires every minute and calls the `ingest` Edge Function,
-- which picks the single most-overdue due source (one shard per call —
-- Edge Function CPU discipline). Config lives in public.private_config:
--   functions_base_url = https://<project-ref>.supabase.co
--   ingest_secret      = <same value as the INGEST_SECRET function secret>
-- SETUP.md walks the owner through inserting those two rows.

-- ---------------------------------------------------------------------------
-- Pure-SQL maintenance: expiry by date, archival, retention pruning.
-- Safe on any Postgres. Runs nightly.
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
end $$;

revoke execute on function public.pm_maintenance() from public, anon, authenticated;
grant execute on function public.pm_maintenance() to service_role;

-- ---------------------------------------------------------------------------
-- Ingest dispatcher (pg_net -> ingest Edge Function).
-- ---------------------------------------------------------------------------
create or replace function public.dispatch_ingest()
returns void
language plpgsql
security definer
set search_path = public, net, extensions
as $$
declare
  v_base   text;
  v_secret text;
begin
  select value into v_base   from public.private_config where key = 'functions_base_url';
  select value into v_secret from public.private_config where key = 'ingest_secret';
  if v_base is null or v_secret is null then
    raise notice 'dispatch_ingest: private_config incomplete — skipping (see SETUP.md)';
    return;
  end if;
  perform net.http_post(
    url     := rtrim(v_base, '/') || '/functions/v1/ingest',
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'x-ingest-secret', v_secret),
    body    := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
exception
  when undefined_function or undefined_table or invalid_schema_name then
    raise warning 'dispatch_ingest: pg_net unavailable in this database — ingestion must be triggered externally (see SETUP.md)';
end $$;

revoke execute on function public.dispatch_ingest() from public, anon, authenticated;
grant execute on function public.dispatch_ingest() to service_role;

-- ---------------------------------------------------------------------------
-- Extensions + schedules (all guarded).
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise warning 'pg_net could not be created here (%). On Supabase it is preinstalled; elsewhere ingestion needs an external trigger.', sqlerrm;
end $$;

do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise warning 'pg_cron could not be created here (%). Scheduling is skipped in this database.', sqlerrm;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Idempotent (re)scheduling. cron.unschedule() raises when the job
    -- does not exist yet, so guard each one by existence.
    if exists (select 1 from cron.job where jobname = 'pm-jobs-dispatch') then
      perform cron.unschedule('pm-jobs-dispatch');
    end if;
    if exists (select 1 from cron.job where jobname = 'pm-jobs-maintenance') then
      perform cron.unschedule('pm-jobs-maintenance');
    end if;
    if exists (select 1 from cron.job where jobname = 'pm-jobs-cron-cleanup') then
      perform cron.unschedule('pm-jobs-cron-cleanup');
    end if;

    -- Every minute: one ingest shard (the function picks the due source).
    perform cron.schedule('pm-jobs-dispatch', '* * * * *',
      $cron$ select public.dispatch_ingest(); $cron$);

    -- Nightly 03:17 UTC: expiry/archival/retention.
    perform cron.schedule('pm-jobs-maintenance', '17 3 * * *',
      $cron$ select public.pm_maintenance(); $cron$);

    -- Daily 04:23 UTC: prune pg_cron's own run history (documented
    -- requirement — cron.job_run_details otherwise grows forever).
    perform cron.schedule('pm-jobs-cron-cleanup', '23 4 * * *',
      $cron$ delete from cron.job_run_details where end_time < now() - interval '7 days'; $cron$);
  end if;
exception when others then
  raise warning 'pg_cron scheduling failed (%). Jobs can be scheduled manually later; nothing else in this migration is affected.', sqlerrm;
end $$;
