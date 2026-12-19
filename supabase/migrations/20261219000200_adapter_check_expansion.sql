-- PM & Implementation Job Board — migration 10: widen the adapter CHECK
-- Phase B adds three aggregator adapters (remoteok, jobicy, himalayas)
-- alongside the ATS adapters. Same list as before plus the new names;
-- nothing already permitted is removed.

alter table public.sources drop constraint if exists sources_adapter_check;
alter table public.sources add constraint sources_adapter_check
  check (adapter in ('greenhouse','lever','ashby','smartrecruiters',
                     'workable','recruitee','workday_cxs',
                     'remoteok','jobicy','himalayas'));
