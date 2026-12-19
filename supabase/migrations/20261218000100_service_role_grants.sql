-- PM & Implementation Job Board — migration 7: service_role table grants
-- (2026-12-18, added during the production smoke test — see SETUP.md.)
--
-- Defect: migration 2 assumed "Supabase grants equivalents by default"
-- for the service role. On this project those default privileges did not
-- materialise: service_role held only REFERENCES/TRIGGER/TRUNCATE on the
-- board tables, so every service-role table read/write via PostgREST
-- failed with 'permission denied for table <name>' — the ingest function
-- returned HTTP 500 on every pg_cron dispatch and no jobs were stored.
-- (The SECURITY DEFINER RPCs were unaffected, which is why the board's
-- /version probe still answered.)
--
-- Fix: give service_role the standard Supabase posture — ALL privileges
-- on the public tables (it bypasses RLS by design and is the only writer,
-- inside Edge Functions) — plus sequence usage, and set default
-- privileges so future tables in this schema inherit the same grants.
-- anon/authenticated grants are unchanged (SELECT on the public-read
-- tables only, per migration 2).

grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;
