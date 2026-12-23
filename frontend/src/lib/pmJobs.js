// PM & Implementation Job Board — client library.
// Talks to the Supabase Edge Function `board` (see supabase/functions).
// Configuration is env-driven only:
//   REACT_APP_SUPABASE_URL       e.g. https://<project-ref>.supabase.co
//   REACT_APP_SUPABASE_ANON_KEY  the project's anon (public) key
// When either is missing the board renders a "being set up" state instead
// of failing — the rest of the site is unaffected.

export const PM_JOBS_THEME = {
  // Palette option A (owner decision pending A/B): site tokens, board hero
  // in deep navy, teal as ACCENT ONLY (New badge, active filter pills,
  // focus rings, Apply hover). All palette values live here so switching
  // to option B is a one-file change.
  navy: '#0D182E',
  teal: '#2DD4BF',
  tealDark: '#0F766E', // teal shade dark enough for text on light surfaces
  // Text tokens are CSS variables (defined in index.css under :root and
  // .dark) so board text follows the board's light/dark theme toggle.
  // The :root values are exactly the original hex colours, so the light
  // theme renders identically; .dark swaps in light, legible shades.
  heading: 'var(--pmj-heading)',
  body: 'var(--pmj-body)',
  accent: '#2B6CB0',
  accentText: 'var(--pmj-accent-text)',
  accentHover: '#2563EB',
  panel: '#F0F4F8',
  border: '#E2E8F0',
  muted: 'var(--pmj-muted)',
};

const SUPABASE_URL = (process.env.REACT_APP_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY || '';

export const isBoardConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const FUNCTIONS_BASE = `${SUPABASE_URL}/functions/v1/board`;

async function boardFetch(path, options = {}) {
  if (!isBoardConfigured) {
    const err = new Error('Job board is not configured yet');
    err.code = 'NOT_CONFIGURED';
    throw err;
  }
  const doFetch = (extra) => fetch(`${FUNCTIONS_BASE}${path}`, {
    ...options,
    ...extra,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      ...(options.headers || {}),
    },
  });
  let res = await doFetch();
  if (res.status === 304) {
    // A 304 that reaches JS carries no body (normally the browser's HTTP
    // cache answers a revalidation itself and fetch resolves with the
    // cached 200). Never treat it as data: re-issue the request once
    // bypassing the cache so the board always gets a real response body.
    res = await doFetch({ cache: 'reload' });
  }
  if (res.status === 304) return { notModified: true };
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body && body.error) message = body.error;
    } catch (e) { /* keep default message */ }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}

// ---------------------------------------------------------------------------
// Filter state <-> URL query string. The URL is the single source of truth
// so every view is shareable and curated views are just named URLs.
// ---------------------------------------------------------------------------

export const ARRAY_FILTER_KEYS = [
  'specializations', 'industries', 'technologies', 'skills', 'company_slugs',
  'countries', 'regions', 'cities', 'workplace_types', 'seniority',
  'employment_types', 'languages',
];

export const DEFAULT_FILTERS = {
  q: '',
  specializations: [], industries: [], technologies: [], skills: [],
  company_slugs: [], countries: [], regions: [], cities: [],
  workplace_types: [], seniority: [], employment_types: [], languages: [],
  remote_country: '', salary_currency: '', salary_min: '', salary_max: '',
  posted_days: '', is_new: false, saved_only: false,
  sort: '', page: 1,
};

export function filtersFromSearchParams(searchParams) {
  const f = { ...DEFAULT_FILTERS };
  f.q = searchParams.get('q') || '';
  for (const key of ARRAY_FILTER_KEYS) {
    const values = searchParams.getAll(key);
    const split = values.flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
    if (split.length) f[key] = split;
  }
  f.remote_country = searchParams.get('remote_country') || '';
  f.salary_currency = searchParams.get('salary_currency') || '';
  f.salary_min = searchParams.get('salary_min') || '';
  f.salary_max = searchParams.get('salary_max') || '';
  f.posted_days = searchParams.get('posted_days') || '';
  f.is_new = searchParams.get('is_new') === 'true';
  f.saved_only = searchParams.get('saved') === 'true';
  f.sort = searchParams.get('sort') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  f.page = Number.isFinite(page) && page > 0 ? page : 1;
  return f;
}

export function filtersToSearchParams(f) {
  const params = new URLSearchParams();
  if (f.q) params.set('q', f.q);
  for (const key of ARRAY_FILTER_KEYS) {
    if (f[key] && f[key].length) params.set(key, f[key].join(','));
  }
  if (f.remote_country) params.set('remote_country', f.remote_country);
  if (f.salary_currency) params.set('salary_currency', f.salary_currency);
  if (f.salary_min) params.set('salary_min', String(f.salary_min));
  if (f.salary_max) params.set('salary_max', String(f.salary_max));
  if (f.posted_days) params.set('posted_days', String(f.posted_days));
  if (f.is_new) params.set('is_new', 'true');
  if (f.saved_only) params.set('saved', 'true');
  if (f.sort) params.set('sort', f.sort);
  if (f.page && f.page > 1) params.set('page', String(f.page));
  return params;
}

/** Query string for the search API (page_size fixed at 20). */
export function filtersToApiQuery(f) {
  const params = new URLSearchParams();
  if (f.q) params.set('q', f.q);
  for (const key of ARRAY_FILTER_KEYS) {
    for (const v of f[key] || []) params.append(key, v);
  }
  if (f.remote_country) params.set('remote_country', f.remote_country);
  if (f.salary_currency) params.set('salary_currency', f.salary_currency);
  if (f.salary_min) params.set('salary_min', String(f.salary_min));
  if (f.salary_max) params.set('salary_max', String(f.salary_max));
  if (f.posted_days) params.set('posted_days', String(f.posted_days));
  if (f.is_new) params.set('is_new', 'true');
  if (f.sort) params.set('sort', f.sort);
  params.set('page', String(f.page || 1));
  params.set('page_size', '20');
  return params.toString();
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

export function searchJobs(filters, signal) {
  return boardFetch(`/search?${filtersToApiQuery(filters)}`, { signal });
}

export function fetchBoardVersion(signal) {
  return boardFetch('/version', { signal });
}

export function fetchJobSummary(publicId, signal) {
  return boardFetch(`/job/${encodeURIComponent(publicId)}`, { signal });
}

export function fetchTaxonomy(signal) {
  return boardFetch('/taxonomy', { signal });
}

export function fetchSalaryStats(signal) {
  return boardFetch('/salaries', { signal });
}

export function postBoardEvent(event) {
  if (!isBoardConfigured) return Promise.resolve(null);
  return boardFetch('/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  }).catch(() => null); // analytics must never break the UI
}

export function adminFetchHealth(token) {
  return boardFetch('/admin/health', { headers: { 'x-admin-token': token } });
}

export function adminPollSource(token, sourceId) {
  return boardFetch('/admin/poll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
    body: JSON.stringify({ source_id: sourceId }),
  });
}

// ---------------------------------------------------------------------------
// localStorage: saved jobs + recently viewed (browser-only, no accounts)
// ---------------------------------------------------------------------------

const SAVED_KEY = 'pmjobs.saved.v1';
const RECENT_KEY = 'pmjobs.recent.v1';

function readIdList(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}

function writeIdList(key, ids) {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids.slice(0, 200)));
  } catch (e) { /* storage unavailable (private mode) — feature degrades */ }
}

export function getSavedJobIds() {
  return readIdList(SAVED_KEY);
}

export function toggleSavedJobId(publicId) {
  const ids = readIdList(SAVED_KEY);
  const next = ids.includes(publicId)
    ? ids.filter((x) => x !== publicId)
    : [publicId, ...ids];
  writeIdList(SAVED_KEY, next);
  return next;
}

export function getRecentJobIds() {
  return readIdList(RECENT_KEY);
}

export function recordRecentJobId(publicId) {
  const ids = readIdList(RECENT_KEY).filter((x) => x !== publicId);
  writeIdList(RECENT_KEY, [publicId, ...ids].slice(0, 10));
}

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

export function countryName(code) {
  if (!code) return '';
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    return names.of(code.toUpperCase()) || code;
  } catch (e) {
    return code;
  }
}

export function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatSalary(job) {
  if (job.salary_raw) return job.salary_raw;
  if (job.salary_min == null && job.salary_max == null) return null;
  const fmt = (n) => new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 }).format(n);
  const cur = job.salary_currency || '';
  const period = { year: '/yr', month: '/mo', week: '/wk', day: '/day', hour: '/hr' }[job.salary_period] || '';
  if (job.salary_min != null && job.salary_max != null && job.salary_min !== job.salary_max) {
    return `${cur} ${fmt(job.salary_min)} – ${fmt(job.salary_max)}${period}`;
  }
  const single = job.salary_min != null ? job.salary_min : job.salary_max;
  return `${cur} ${fmt(single)}${period}`;
}

export function taxonomyLabel(taxonomy, kind, key, lang = 'en') {
  const items = (taxonomy && taxonomy[kind]) || [];
  const found = items.find((t) => t.key === key);
  if (!found) return key.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (lang === 'fr' && found.label_fr) ? found.label_fr : found.label_en;
}

export const WORKPLACE_LABELS = {
  remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site', unknown: 'Location type not specified',
};

export const SENIORITY_LABELS = {
  entry: 'Entry level', mid: 'Mid level', senior: 'Senior', lead: 'Lead',
  principal: 'Principal', director: 'Director', vp: 'VP', executive: 'Executive',
};

export const EMPLOYMENT_LABELS = {
  full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract',
  temporary: 'Temporary', internship: 'Internship', freelance: 'Freelance',
};

export const ADAPTER_LABELS = {
  greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby',
  smartrecruiters: 'SmartRecruiters', workable: 'Workable',
  recruitee: 'Recruitee', workday_cxs: 'Workday',
  remoteok: 'RemoteOK', jobicy: 'Jobicy', himalayas: 'Himalayas',
};



