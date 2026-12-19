import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, Briefcase, Check, ChevronLeft, ChevronRight, Copy,
  Moon, Search, SlidersHorizontal, Sun, X,
} from 'lucide-react';
import Header from '../components/Header';
import SEO, { buildBreadcrumb } from '../components/SEO';
import JobCard from '../components/pm-jobs/JobCard';
import FilterPanel from '../components/pm-jobs/FilterPanel';
import {
  ARRAY_FILTER_KEYS,
  PM_JOBS_THEME,
  countryName,
  fetchBoardVersion,
  fetchJobSummary,
  fetchTaxonomy,
  filtersFromSearchParams,
  filtersToSearchParams,
  getRecentJobIds,
  getSavedJobIds,
  isBoardConfigured,
  postBoardEvent,
  recordRecentJobId,
  searchJobs,
  taxonomyLabel,
  toggleSavedJobId,
} from '../lib/pmJobs';

const CURATED_VIEWS = [
  { label: 'Implementation Manager Jobs', query: 'specializations=implementation-manager' },
  { label: 'Implementation Consultant Jobs', query: 'specializations=implementation-consultant' },
  { label: 'Project Manager Jobs', query: 'specializations=project-manager' },
  { label: 'Program Manager Jobs', query: 'specializations=program-manager' },
  { label: 'Fintech PM Jobs', query: 'industries=fintech&specializations=project-manager,program-manager,implementation-manager' },
  { label: 'HCM Implementation Jobs', query: 'industries=hcm-hr-tech&specializations=implementation-manager,implementation-consultant,hcm-implementation-consultant' },
  { label: 'Remote Implementation Jobs', query: 'specializations=implementation-manager&workplace_types=remote' },
  { label: 'Canadian PM Jobs', query: 'countries=CA' },
];

const boardSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      name: 'PM & Implementation Jobs',
      url: 'https://www.karimchaouki.com/pm-jobs',
      description:
        'Search project management and implementation jobs across fintech, payments, HCM, SaaS and more — aggregated from employer career sites and updated continuously.',
      // NOTE: deliberately NO JobPosting markup. Under the search-and-route
      // model the board hosts no full descriptions, so JobPosting is not
      // eligible (see ARCHITECTURE.md §7). Do not add it here.
    },
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'PM & Implementation Jobs', path: '/pm-jobs' },
    ]),
  ],
};

const PAGE_SIZE = 20;

function SkeletonCard() {
  return (
    <div className="rounded-xl border p-5 motion-safe:animate-pulse" style={{ borderColor: PM_JOBS_THEME.border }} aria-hidden="true">
      <div className="h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="mt-2 h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="mt-4 h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="mt-2 h-4 w-1/4 rounded bg-slate-200 dark:bg-slate-700" />
    </div>
  );
}

export default function PmJobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => filtersFromSearchParams(searchParams), [searchParams]);
  const filtersKey = useMemo(() => filtersToSearchParams(filters).toString(), [filters]);

  const [taxonomy, setTaxonomy] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(isBoardConfigured);
  const [error, setError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [savedIds, setSavedIds] = useState(() => getSavedJobIds());
  const [savedJobs, setSavedJobs] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [baselineVersion, setBaselineVersion] = useState(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [copied, setCopied] = useState(false);
  const [dark, setDark] = useState(false);
  const [queryInput, setQueryInput] = useState(filters.q);
  const searchInputRef = useRef(null);
  const drawerRef = useRef(null);

  const updateFilters = useCallback((next, replace = false) => {
    setSearchParams(filtersToSearchParams(next), { replace });
  }, [setSearchParams]);

  // ---- theme (board-scoped; the site's .dark tokens already exist) ----
  useEffect(() => {
    const hadDark = document.documentElement.classList.contains('dark');
    const stored = window.localStorage.getItem('pmjobs.theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = stored ? stored === 'dark' : prefersDark;
    setDark(initial);
    document.documentElement.classList.toggle('dark', initial);
    return () => {
      document.documentElement.classList.toggle('dark', hadDark);
    };
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { window.localStorage.setItem('pmjobs.theme', next ? 'dark' : 'light'); } catch (e) { /* ignore */ }
  };

  // ---- taxonomy (once) ----
  useEffect(() => {
    if (!isBoardConfigured) return undefined;
    const ctrl = new AbortController();
    fetchTaxonomy(ctrl.signal).then(setTaxonomy).catch(() => setTaxonomy(null));
    return () => ctrl.abort();
  }, []);

  // ---- main search ----
  useEffect(() => {
    if (!isBoardConfigured || filters.saved_only) return undefined;
    const ctrl = new AbortController();
    setLoading(true);
    searchJobs(filters, ctrl.signal)
      .then((res) => {
        if (res && res.notModified) return;
        setData(res);
        setError(null);
        setLoading(false);
        setBaselineVersion(res.version);
        setUpdateAvailable(false);
        postBoardEvent({
          event_type: 'search',
          query_text: filters.q || null,
          filters: { ...filters, saved_only: undefined },
        });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey, retryNonce]);

  // ---- saved view (summaries fetched per saved id) ----
  useEffect(() => {
    if (!filters.saved_only || !isBoardConfigured) return undefined;
    const ctrl = new AbortController();
    setLoading(true);
    Promise.all(savedIds.map((id) => fetchJobSummary(id, ctrl.signal).catch(() => null)))
      .then((jobs) => {
        setSavedJobs(jobs.filter(Boolean));
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => ctrl.abort();
  }, [filters.saved_only, savedIds]);

  // ---- recently viewed strip ----
  useEffect(() => {
    if (!isBoardConfigured) return undefined;
    const ids = getRecentJobIds();
    if (ids.length === 0) return undefined;
    const ctrl = new AbortController();
    Promise.all(ids.map((id) => fetchJobSummary(id, ctrl.signal).catch(() => null)))
      .then((jobs) => setRecentJobs(jobs.filter((j) => j && j.status === 'active')))
      .catch(() => { /* strip is decorative */ });
    return () => ctrl.abort();
  }, []);

  // ---- freshness polling (60 s) ----
  useEffect(() => {
    if (!isBoardConfigured) return undefined;
    let cancelled = false;
    const tick = () => {
      fetchBoardVersion()
        .then((v) => {
          if (cancelled || !v) return;
          setLastUpdated(v.updated_at);
          setBaselineVersion((prev) => {
            if (prev === null) return v.version;
            if (v.version > prev) setUpdateAvailable(true);
            return prev;
          });
        })
        .catch(() => { /* a failed poll retries next cycle */ });
    };
    tick();
    const id = window.setInterval(tick, 60000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, []);

  // ---- keyboard: "/" focuses search, Escape closes the drawer ----
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (drawerOpen) drawerRef.current?.querySelector('button, input, select')?.focus();
  }, [drawerOpen]);

  // ---- debounced keyword input -> URL ----
  useEffect(() => { setQueryInput(filters.q); }, [filters.q]);
  useEffect(() => {
    if (queryInput === filters.q) return undefined;
    const id = window.setTimeout(() => {
      updateFilters({ ...filters, q: queryInput, page: 1 }, true);
    }, 400);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryInput]);

  const handleToggleSave = (job) => {
    const next = toggleSavedJobId(job.public_id);
    setSavedIds(next);
    postBoardEvent({ event_type: 'save_job', job_public_id: job.public_id });
  };

  const handleApply = (job) => {
    recordRecentJobId(job.public_id);
    postBoardEvent({ event_type: 'apply_click', job_public_id: job.public_id });
  };

  const handleView = (job) => {
    recordRecentJobId(job.public_id);
    postBoardEvent({ event_type: 'view_summary', job_public_id: job.public_id });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (e) { /* clipboard unavailable */ }
  };

  const activePills = useMemo(() => {
    const pills = [];
    const labelFor = (kind, key) => taxonomyLabel(taxonomy, kind, key);
    for (const key of ARRAY_FILTER_KEYS) {
      for (const value of filters[key]) {
        let label = value;
        if (key === 'specializations') label = labelFor('specialization', value);
        if (key === 'industries') label = labelFor('industry', value);
        if (key === 'technologies') label = labelFor('technology', value);
        if (key === 'countries') label = countryName(value);
        pills.push({
          label,
          clear: () => updateFilters({ ...filters, [key]: filters[key].filter((v) => v !== value), page: 1 }),
        });
      }
    }
    if (filters.remote_country) pills.push({ label: `Remote from ${countryName(filters.remote_country)}`, clear: () => updateFilters({ ...filters, remote_country: '', page: 1 }) });
    if (filters.salary_currency || filters.salary_min || filters.salary_max) {
      pills.push({ label: `Salary ${filters.salary_currency} ${filters.salary_min || '…'} – ${filters.salary_max || '…'}`, clear: () => updateFilters({ ...filters, salary_currency: '', salary_min: '', salary_max: '', page: 1 }) });
    }
    if (filters.posted_days) pills.push({ label: `Posted in last ${filters.posted_days}d`, clear: () => updateFilters({ ...filters, posted_days: '', page: 1 }) });
    if (filters.is_new) pills.push({ label: 'Newly added', clear: () => updateFilters({ ...filters, is_new: false, page: 1 }) });
    return pills;
  }, [filters, taxonomy, updateFilters]);

  // Curated views are named URLs of this same board; when the current URL
  // matches one exactly, it is its own canonical with its own title
  // (ARCHITECTURE.md §7.4). All other filter states canonicalise to /pm-jobs.
  const curatedMatch = useMemo(() => {
    const normalise = (qs) => {
      const entries = [];
      for (const [k, v] of new URLSearchParams(qs).entries()) {
        entries.push(`${k}=${v.split(',').map((s) => s.trim()).sort().join(',')}`);
      }
      return entries.sort().join('&');
    };
    const current = normalise(searchParams.toString());
    return CURATED_VIEWS.find((v) => normalise(v.query) === current) || null;
  }, [searchParams]);
  const canonicalPath = curatedMatch ? `/pm-jobs?${curatedMatch.query}` : '/pm-jobs';
  const pageTitle = curatedMatch ? curatedMatch.label : 'PM & Implementation Jobs';

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const jobs = filters.saved_only ? (savedJobs || []) : (data ? data.jobs : []);
  const total = filters.saved_only ? jobs.length : (data ? data.total : 0);

  const filterPanel = (
    <FilterPanel
      filters={filters}
      facets={data ? data.facets : null}
      taxonomy={taxonomy}
      onChange={(next) => updateFilters(next)}
    />
  );

  return (
    <>
      <SEO
        title={pageTitle}
        description="Search project management and implementation jobs across fintech, payments, HCM, SaaS and more. One board, updated continuously, straight from employer career sites."
        canonical={canonicalPath}
        schema={boardSchema}
      />
      <Header />
      <main id="main-content" className="bg-white dark:bg-slate-950 min-h-screen">
        {/* Hero */}
        <section style={{ backgroundColor: PM_JOBS_THEME.navy }} className="text-white px-6 py-14">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl md:text-4xl">Project Management &amp; Implementation Jobs</h1>
                <p className="mt-3 max-w-2xl text-slate-300">
                  One board for project, program, implementation and delivery roles — across fintech,
                  payments, HCM, SaaS and every other industry. Aggregated directly from employer
                  career sites; apply always takes you to the original posting.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="rounded-lg border border-slate-600 p-2 text-slate-200 hover:text-white focus-visible:outline-2 shrink-0"
                style={{ ['--tw-outline-color']: PM_JOBS_THEME.teal }}
              >
                {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
              </button>
            </div>
            <form
              className="mt-6"
              role="search"
              onSubmit={(e) => { e.preventDefault(); updateFilters({ ...filters, q: queryInput, page: 1 }); }}
            >
              <label htmlFor="pmjobs-q" className="sr-only">Search jobs by title, skill or technology (English or French)</label>
              <div className="relative max-w-2xl">
                <Search size={18} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="pmjobs-q"
                  ref={searchInputRef}
                  type="search"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Try “implementation manager” or “gestionnaire d'implantation”…  ( / )"
                  className="w-full rounded-xl border-0 py-3 pl-10 pr-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2"
                  style={{ ['--tw-ring-color']: PM_JOBS_THEME.teal }}
                  autoComplete="off"
                />
              </div>
            </form>
            <nav aria-label="Popular job views" className="mt-5 flex flex-wrap gap-2">
              {CURATED_VIEWS.map((view) => (
                <Link
                  key={view.label}
                  to={`/pm-jobs?${view.query}`}
                  className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-200 hover:border-[#2DD4BF] hover:text-white transition-colors"
                >
                  {view.label}
                </Link>
              ))}
            </nav>
            {lastUpdated && (
              <p className="mt-4 text-xs text-slate-400">
                Board data last updated {new Date(lastUpdated).toLocaleString('en-CA', { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })} — sources are polled every few minutes.
              </p>
            )}
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-6 py-8">
          {!isBoardConfigured ? (
            <div className="rounded-xl border p-8 text-center" style={{ borderColor: PM_JOBS_THEME.border }} role="status">
              <Briefcase size={28} aria-hidden="true" className="mx-auto text-slate-400" />
              <h2 className="mt-3 font-serif text-xl" style={{ color: PM_JOBS_THEME.heading }}>The job board is being set up</h2>
              <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                Search will be available here shortly. In the meantime, the rest of the site works as usual.
              </p>
            </div>
          ) : (
            <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-8">
              {/* Desktop filters */}
              <aside className="hidden lg:block" aria-label="Job filters">
                <div className="rounded-xl border p-5 sticky top-24" style={{ borderColor: PM_JOBS_THEME.border }}>
                  {filterPanel}
                </div>
              </aside>

              <section aria-label="Job results">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="lg:hidden inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-2"
                    style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                    aria-haspopup="dialog"
                  >
                    <SlidersHorizontal size={16} aria-hidden="true" /> Filters
                    {activePills.length > 0 && (
                      <span className="rounded-full px-1.5 text-xs font-bold" style={{ backgroundColor: PM_JOBS_THEME.teal, color: PM_JOBS_THEME.navy }}>
                        {activePills.length}
                      </span>
                    )}
                  </button>
                  <p className="text-sm" style={{ color: PM_JOBS_THEME.body }} aria-live="polite">
                    {filters.saved_only
                      ? `${total} saved job${total === 1 ? '' : 's'}`
                      : loading ? 'Searching…' : `${total} job${total === 1 ? '' : 's'} found`}
                  </p>
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateFilters({ ...filters, saved_only: !filters.saved_only, page: 1 })}
                      aria-pressed={filters.saved_only}
                      className="rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-2"
                      style={filters.saved_only
                        ? { backgroundColor: PM_JOBS_THEME.teal, color: PM_JOBS_THEME.navy, borderColor: PM_JOBS_THEME.teal }
                        : { borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                    >
                      Saved jobs ({savedIds.length})
                    </button>
                    <label className="text-sm" style={{ color: PM_JOBS_THEME.body }}>
                      <span className="sr-only">Sort results</span>
                      <select
                        value={filters.sort}
                        onChange={(e) => updateFilters({ ...filters, sort: e.target.value, page: 1 })}
                        className="rounded-lg border px-2 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
                        style={{ borderColor: PM_JOBS_THEME.border }}
                      >
                        <option value="">{filters.q ? 'Relevance' : 'Newest posted'}</option>
                        <option value="newest_posted">Newest posted</option>
                        <option value="newest_discovered">Newly added</option>
                        <option value="relevance">Relevance</option>
                        <option value="salary_desc">Salary (high → low)</option>
                        <option value="salary_asc">Salary (low → high)</option>
                        <option value="company">Company A–Z</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={copyLink}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm focus-visible:outline-2"
                      style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                    >
                      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                      {copied ? 'Copied' : 'Copy link'}
                    </button>
                  </div>
                </div>
                {filters.sort.startsWith('salary') && !filters.salary_currency && (
                  <p className="mt-2 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
                    Salary sorting needs a single currency — pick one in the salary filter. Until then, results are sorted by newest.
                  </p>
                )}

                {/* Active filter pills */}
                {activePills.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {activePills.map((pill, i) => (
                      <button
                        key={`${pill.label}-${i}`}
                        type="button"
                        onClick={pill.clear}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold focus-visible:outline-2"
                        style={{ backgroundColor: PM_JOBS_THEME.teal, color: PM_JOBS_THEME.navy }}
                        aria-label={`Remove filter ${pill.label}`}
                      >
                        {pill.label} <X size={12} aria-hidden="true" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => updateFilters({ q: filters.q, sort: filters.sort })}
                      className="text-xs font-medium underline"
                      style={{ color: PM_JOBS_THEME.accent }}
                    >
                      Clear all filters
                    </button>
                  </div>
                )}

                {/* Freshness pill */}
                {updateAvailable && !filters.saved_only && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setRetryNonce((n) => n + 1)}
                      className="rounded-full px-4 py-1.5 text-sm font-semibold shadow focus-visible:outline-2"
                      style={{ backgroundColor: PM_JOBS_THEME.teal, color: PM_JOBS_THEME.navy }}
                    >
                      New jobs have been added — refresh results
                    </button>
                  </div>
                )}

                {/* Recently viewed */}
                {!filters.saved_only && recentJobs.length > 0 && (
                  <div className="mt-5">
                    <h2 className="text-xs font-semibold uppercase tracking-wide" style={{ color: PM_JOBS_THEME.muted }}>Recently viewed</h2>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {recentJobs.slice(0, 5).map((j) => (
                        <Link
                          key={j.public_id}
                          to={`/pm-jobs/job/${j.public_id}`}
                          className="rounded-full border px-3 py-1 text-xs hover:border-[#2B6CB0]"
                          style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.body }}
                        >
                          {j.title} · {j.company.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* States + results */}
                <div className="mt-5 space-y-4">
                  {error && error.code !== 'NOT_CONFIGURED' && (
                    <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950 p-5" role="alert">
                      <p className="flex items-center gap-2 font-medium text-red-800 dark:text-red-200">
                        <AlertTriangle size={16} aria-hidden="true" /> Job search is temporarily unavailable.
                      </p>
                      <p className="mt-1 text-sm text-red-700 dark:text-red-300">
                        The board keeps its last good data — please try again in a moment.
                      </p>
                      <button
                        type="button"
                        onClick={() => setRetryNonce((n) => n + 1)}
                        className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                  {loading && (
                    <>
                      <SkeletonCard /><SkeletonCard /><SkeletonCard />
                    </>
                  )}
                  {!loading && !error && jobs.length === 0 && (
                    <div className="rounded-xl border p-8 text-center" style={{ borderColor: PM_JOBS_THEME.border }} role="status">
                      <h2 className="font-serif text-lg" style={{ color: PM_JOBS_THEME.heading }}>
                        {filters.saved_only ? 'No saved jobs yet' : 'No jobs match those filters'}
                      </h2>
                      <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                        {filters.saved_only
                          ? 'Use the bookmark icon on any job card to save it here — saved jobs live only in this browser.'
                          : 'Try removing a filter or two, or search a broader term (search works in English and French).'}
                      </p>
                      {!filters.saved_only && activePills.length > 0 && (
                        <button
                          type="button"
                          onClick={() => updateFilters({ q: filters.q })}
                          className="mt-4 rounded-lg px-4 py-2 text-sm font-semibold text-white"
                          style={{ backgroundColor: PM_JOBS_THEME.accent }}
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  )}
                  {!loading && jobs.map((job) => (
                    job.status === 'active' || !filters.saved_only ? (
                      <JobCard
                        key={job.public_id}
                        job={job}
                        taxonomy={taxonomy}
                        isSaved={savedIds.includes(job.public_id)}
                        onToggleSave={() => handleToggleSave(job)}
                        onApplyClick={() => handleApply(job)}
                        onView={() => handleView(job)}
                      />
                    ) : (
                      <article key={job.public_id} className="rounded-xl border p-5 opacity-75" style={{ borderColor: PM_JOBS_THEME.border }}>
                        <h3 className="font-serif text-lg" style={{ color: PM_JOBS_THEME.heading }}>{job.title}</h3>
                        <p className="mt-1 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                          {job.company.name} — this posting has closed.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleToggleSave(job)}
                          className="mt-3 text-sm font-medium underline"
                          style={{ color: PM_JOBS_THEME.accent }}
                        >
                          Remove from saved
                        </button>
                      </article>
                    )
                  ))}
                </div>

                {/* Pagination */}
                {!filters.saved_only && !loading && totalPages > 1 && (
                  <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Results pages">
                    <button
                      type="button"
                      disabled={filters.page <= 1}
                      onClick={() => updateFilters({ ...filters, page: filters.page - 1 })}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm disabled:opacity-40 focus-visible:outline-2"
                      style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                    >
                      <ChevronLeft size={14} aria-hidden="true" /> Previous
                    </button>
                    <span className="text-sm" style={{ color: PM_JOBS_THEME.body }}>
                      Page {filters.page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={filters.page >= totalPages}
                      onClick={() => updateFilters({ ...filters, page: filters.page + 1 })}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm disabled:opacity-40 focus-visible:outline-2"
                      style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                    >
                      Next <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Mobile filter drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Job filters">
            <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
            <div ref={drawerRef} className="absolute inset-y-0 left-0 w-[85%] max-w-sm bg-white dark:bg-slate-900 shadow-xl overflow-y-auto p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg" style={{ color: PM_JOBS_THEME.heading }}>Filters</h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close filters"
                  className="rounded-md p-1.5 focus-visible:outline-2"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4">{filterPanel}</div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="mt-6 w-full rounded-lg py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: PM_JOBS_THEME.accent }}
              >
                Show results
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
