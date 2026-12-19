-- PM & Implementation Job Board — migration 5: seed companies + sources
-- The 46-employer seed list from ARCHITECTURE.md §3.2.
-- ENABLED sources = board endpoints verified live during Phase 1/5
-- research (see ATS-FIELD-REPORT.md). All other employers are present as
-- companies only (or with a disabled source) until the probe-and-validate
-- procedure confirms their ATS + board token. A guessed token that
-- returns empty is NOT an assignment.
-- Idempotent: safe to re-run.

insert into public.companies (name, slug, website_url, industries) values
  ('Stripe',         'stripe',         'https://stripe.com',            array['payments','fintech']),
  ('Adyen',          'adyen',          'https://www.adyen.com',         array['payments','fintech']),
  ('Datadog',        'datadog',        'https://www.datadoghq.com',     array['saas','enterprise-software']),
  ('Block',          'block',          'https://block.xyz',             array['payments','fintech']),
  ('Coinbase',       'coinbase',       'https://www.coinbase.com',      array['fintech','financial-services']),
  ('Hootsuite',      'hootsuite',      'https://www.hootsuite.com',     array['saas']),
  ('PointClickCare', 'pointclickcare', 'https://pointclickcare.com',    array['healthcare-tech','saas']),
  ('Palantir',       'palantir',       'https://www.palantir.com',      array['enterprise-software','government-public-sector']),
  ('Snowflake',      'snowflake',      'https://www.snowflake.com',     array['saas','enterprise-software']),
  ('Benevity',       'benevity',       'https://www.benevity.com',      array['saas']),
  ('Lightspeed',     'lightspeed',     'https://www.lightspeedhq.com',  array['payments','retail','saas']),
  ('Freshworks',     'freshworks',     'https://www.freshworks.com',    array['saas']),
  ('ServiceNow',     'servicenow',     'https://www.servicenow.com',    array['enterprise-software','saas']),
  ('Nuvei',          'nuvei',          'https://www.nuvei.com',         array['payments','fintech']),
  ('Fiserv',         'fiserv',         'https://www.fiserv.com',        array['payments','fintech','banking']),
  ('Global Payments','global-payments','https://www.globalpayments.com',array['payments']),
  ('Moneris',        'moneris',        'https://www.moneris.com',       array['payments']),
  ('Paymentus',      'paymentus',      'https://www.paymentus.com',     array['payments','fintech']),
  ('Worldpay',       'worldpay',       'https://www.worldpay.com',      array['payments']),
  ('PayPal',         'paypal',         'https://www.paypal.com',        array['payments','fintech']),
  ('Workday',        'workday',        'https://www.workday.com',       array['hcm-hr-tech','saas']),
  ('SAP',            'sap',            'https://www.sap.com',           array['erp','enterprise-software']),
  ('Oracle',         'oracle',         'https://www.oracle.com',        array['erp','enterprise-software','hcm-hr-tech']),
  ('UKG',            'ukg',            'https://www.ukg.com',           array['hcm-hr-tech']),
  ('Dayforce',       'dayforce',       'https://www.dayforce.com',      array['hcm-hr-tech','payroll-tech']),
  ('ADP',            'adp',            'https://www.adp.com',           array['hcm-hr-tech','payroll-tech']),
  ('Salesforce',     'salesforce',     'https://www.salesforce.com',    array['saas','enterprise-software']),
  ('Microsoft',      'microsoft',      'https://www.microsoft.com',     array['enterprise-software','saas']),
  ('IBM',            'ibm',            'https://www.ibm.com',           array['it-consulting','enterprise-software']),
  ('Accenture',      'accenture',      'https://www.accenture.com',     array['management-consulting','it-consulting']),
  ('Deloitte',       'deloitte',       'https://www.deloitte.com',      array['management-consulting','professional-services']),
  ('Capgemini',      'capgemini',      'https://www.capgemini.com',     array['it-consulting']),
  ('CGI',            'cgi',            'https://www.cgi.com',           array['it-consulting']),
  ('Infosys',        'infosys',        'https://www.infosys.com',       array['it-consulting']),
  ('TELUS',          'telus',          'https://www.telus.com',         array['telecommunications']),
  ('Bell',           'bell',           'https://www.bell.ca',           array['telecommunications']),
  ('Rogers',         'rogers',         'https://www.rogers.com',        array['telecommunications']),
  ('Manulife',       'manulife',       'https://www.manulife.com',      array['insurance','financial-services']),
  ('Sun Life',       'sun-life',       'https://www.sunlife.com',       array['insurance']),
  ('Intact',         'intact',         'https://www.intact.ca',         array['insurance']),
  ('Desjardins',     'desjardins',     'https://www.desjardins.com',    array['banking','insurance']),
  ('Interac',        'interac',        'https://www.interac.ca',        array['payments','banking']),
  ('Coveo',          'coveo',          'https://www.coveo.com',         array['saas']),
  ('OpenText',       'opentext',       'https://www.opentext.com',      array['enterprise-software']),
  ('Kinaxis',        'kinaxis',        'https://www.kinaxis.com',       array['logistics-supply-chain','saas']),
  ('Clio',           'clio',           'https://www.clio.com',          array['saas'])
on conflict (slug) do update
  set name = excluded.name, website_url = excluded.website_url,
      industries = excluded.industries;

-- Verified live boards -> enabled. Poll intervals: large boards 5-10 min,
-- small boards 15 min (honoured by the dispatcher; see migration 6).
insert into public.sources (company_id, adapter, board_token, base_url, poll_interval_seconds, is_enabled)
select c.id, v.adapter, v.token, v.base_url, v.interval_s, v.enabled
from (values
  ('stripe',         'greenhouse',      'stripe',        'https://boards.greenhouse.io/stripe',                    300, true),
  ('adyen',          'greenhouse',      'adyen',         'https://boards.greenhouse.io/adyen',                     600, true),
  ('datadog',        'greenhouse',      'datadog',       'https://boards.greenhouse.io/datadog',                   600, true),
  ('block',          'greenhouse',      'block',         'https://boards.greenhouse.io/block',                     600, true),
  ('coinbase',       'greenhouse',      'coinbase',      'https://boards.greenhouse.io/coinbase',                  600, true),
  ('hootsuite',      'greenhouse',      'hootsuite',     'https://boards.greenhouse.io/hootsuite',                 900, true),
  ('pointclickcare', 'lever',           'pointclickcare','https://jobs.lever.co/pointclickcare',                   900, true),
  ('palantir',       'lever',           'palantir',      'https://jobs.lever.co/palantir',                         600, true),
  ('snowflake',      'ashby',           'Snowflake',     'https://jobs.ashbyhq.com/Snowflake',                     600, true),
  ('benevity',       'ashby',           'benevity',      'https://jobs.ashbyhq.com/benevity',                      900, true),
  -- Lightspeed Commerce's Ashby board is "LightspeedHQ" (verified live,
  -- 153 jobs). The "lightspeed" token is a different (robotics) company.
  ('lightspeed',     'ashby',           'LightspeedHQ',  'https://jobs.ashbyhq.com/LightspeedHQ',                  900, true),
  ('freshworks',     'smartrecruiters', 'Freshworks',    'https://jobs.smartrecruiters.com/Freshworks',            900, true),
  ('servicenow',     'smartrecruiters', 'ServiceNow',    'https://jobs.smartrecruiters.com/ServiceNow',            900, true),
  -- Nuvei verified on Workable during Phase 1; the Workable adapter is a
  -- later round, so this source stays disabled until it ships.
  ('nuvei',          'workable',        'nuvei',         'https://apply.workable.com/nuvei/',                      900, false),
  -- Moneris: a SmartRecruiters probe returned 0 postings during research;
  -- the token is UNCONFIRMED. Disabled until probe-and-validate passes.
  ('moneris',        'smartrecruiters', 'Moneris',       'https://jobs.smartrecruiters.com/Moneris',               900, false)
) as v(slug, adapter, token, base_url, interval_s, enabled)
join public.companies c on c.slug = v.slug
on conflict (adapter, board_token) do update
  set base_url = excluded.base_url,
      poll_interval_seconds = excluded.poll_interval_seconds;
-- NOTE: is_enabled is deliberately NOT overwritten on re-run, so an
-- owner's admin toggle is never silently reset by re-applying the seed.
