-- PM & Implementation Job Board — migration 11: Phase B sources
-- (a) The two ATS platforms whose adapters ship in this round —
--     Workable (Exotec + the already-seeded Nuvei) and Recruitee
--     (TicketSwap) — every board verified live on 2026-12-19.
-- (b) Three permitted aggregator feeds (RemoteOK, Jobicy, Himalayas).
--     Each is a multi-employer feed: the source's company row is the
--     feed itself (industries empty, so no industry leaks into its
--     postings) and ingest files every posting under the real employer
--     named by the feed. Attribution: cards render "via <feed>".
-- Idempotent: safe to re-run.

insert into public.companies (name, slug, website_url, industries) values
  ('Exotec',     'exotec',     'https://www.exotec.com',     array['logistics-supply-chain','enterprise-software']),
  ('TicketSwap', 'ticketswap', 'https://www.ticketswap.com', array['retail'])
on conflict (slug) do update
  set name = excluded.name, website_url = excluded.website_url,
      industries = excluded.industries;

insert into public.companies (name, slug, website_url, industries) values
  ('RemoteOK',  'remoteok',  'https://remoteok.com',  array[]::text[]),
  ('Jobicy',    'jobicy',    'https://jobicy.com',    array[]::text[]),
  ('Himalayas', 'himalayas', 'https://himalayas.app', array[]::text[])
on conflict (slug) do update
  set name = excluded.name, website_url = excluded.website_url;

insert into public.sources (company_id, adapter, board_token, base_url, poll_interval_seconds, is_enabled, robots_terms_checked_at)
select c.id, v.adapter, v.token, v.base_url, v.interval_s, v.enabled, date '2026-12-19'
from (values
  ('nuvei',      'workable',  'nuvei',      'https://apply.workable.com/nuvei/',   900, true),
  ('exotec',     'workable',  'exotec',     'https://apply.workable.com/exotec/',  900, true),
  ('ticketswap', 'recruitee', 'ticketswap', 'https://ticketswap.recruitee.com/',   900, true),
  ('remoteok',   'remoteok',  'remoteok',   'https://remoteok.com',               3600, true),
  ('jobicy',     'jobicy',    'jobicy',     'https://jobicy.com',                 1800, true),
  ('himalayas',  'himalayas', 'himalayas',  'https://himalayas.app',              2700, true)
) as v(slug, adapter, token, base_url, interval_s, enabled)
join public.companies c on c.slug = v.slug
on conflict (adapter, board_token) do update
  set base_url = excluded.base_url,
      poll_interval_seconds = excluded.poll_interval_seconds;

-- The Nuvei Workable source pre-existed as a disabled placeholder from
-- migration 5 (its adapter had not been built). Now that the adapter
-- ships, enable it explicitly (the upsert above never touches
-- is_enabled, by design).
update public.sources set is_enabled = true
 where adapter = 'workable' and board_token = 'nuvei';
