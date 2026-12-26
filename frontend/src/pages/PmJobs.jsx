import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowUp, Briefcase, Check, Copy,
  Search, SlidersHorizontal, X,
} from 'lucide-react';
import Header from '../components/Header';
import SEO, { buildBreadcrumb } from '../components/SEO';
import JobCard from '../components/pm-jobs/JobCard';
import FilterPanel from '../components/pm-jobs/FilterPanel';
import BookPromoBanner from '../components/pm-jobs/BookPromoBanner';
import BookRailPromo from '../components/pm-jobs/BookRailPromo';
import BookBottomBar from '../components/pm-jobs/BookBottomBar';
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

// Curated views are named URLs of this one board. Each carries its own
// query-targeted title, meta description, H1 and a short editorial intro
// (SEO program, 2026-12-18): when the current URL matches a view exactly,
// the page presents that view's identity instead of the generic board one.
const CURATED_VIEWS = [
  {
    label: 'Implementation Manager Jobs',
    query: 'specializations=implementation-manager',
    title: 'Implementation Manager Jobs',
    h1: 'Implementation Manager Jobs',
    description: 'Browse live implementation manager jobs across fintech, payments, HCM, SaaS and more. Every posting is sourced from the employer’s own career site and updated continuously — apply on the original listing.',
    intro: 'Implementation managers own the stretch between a signed contract and a working system: discovery, configuration, data migration, testing, training and go-live. The openings below are collected directly from employer career sites and refreshed every few minutes, spanning fintech, payments, HCM, SaaS and other industries. Filter by country, workplace type, seniority and technology — search works in English and French.',
  },
  {
    label: 'Implementation Consultant Jobs',
    query: 'specializations=implementation-consultant',
    title: 'Implementation Consultant Jobs',
    h1: 'Implementation Consultant Jobs',
    description: 'Browse live implementation consultant jobs with software vendors, consulting firms and in-house delivery teams. Sourced from employer career sites, updated continuously — apply on the original posting.',
    intro: 'Implementation consultants deliver new platforms inside client organizations: running workshops, configuring systems, migrating data and getting users live. These openings come from software vendors, consulting firms and in-house teams, collected directly from their career sites and refreshed every few minutes. Filter by industry, location, seniority and technology to find the delivery model that fits you.',
  },
  {
    label: 'Project Manager Jobs',
    query: 'specializations=project-manager',
    title: 'Project Manager Jobs',
    h1: 'Project Manager Jobs',
    description: 'Browse live project manager jobs across fintech, payments, HCM, SaaS and more — sourced directly from employer career sites, updated continuously, and apply on the original posting.',
    intro: 'Project managers keep scope, schedule, budget and stakeholders moving in the same direction. The openings below are collected from employer career sites every few minutes and cover delivery roles across fintech, payments, HCM, SaaS and other industries — from coordinator-level roles to senior delivery leads. Narrow the list by country, city, workplace type, seniority and salary.',
  },
  {
    label: 'Program Manager Jobs',
    query: 'specializations=program-manager',
    title: 'Program Manager Jobs',
    h1: 'Program Manager Jobs',
    description: 'Browse live program manager jobs — multi-project and transformation leadership roles across fintech, HCM, SaaS and more. Sourced from employer career sites and updated continuously.',
    intro: 'Program managers coordinate portfolios of related projects and own the benefits those projects add up to. These openings are collected directly from employer career sites and refreshed every few minutes, covering transformation, platform and delivery programs across fintech, payments, HCM and SaaS. Filter by location, seniority and workplace type — and search in English or French.',
  },
  {
    label: 'Fintech PM Jobs',
    query: 'industries=fintech&specializations=project-manager,program-manager,implementation-manager',
    title: 'Fintech Project Manager Jobs',
    h1: 'Fintech Project Manager Jobs',
    description: 'Browse project, program and implementation manager jobs in fintech and payments. Sourced directly from employer career sites and updated continuously — apply on the original posting.',
    intro: 'Fintech and payments run on delivery: platform migrations, regulatory deadlines, integrations and launches that cannot slip. The roles below — project managers, program managers and implementation managers in financial technology — are collected from employer career sites and refreshed every few minutes. Filter by country, seniority and workplace type to find your next fintech delivery role.',
  },
  {
    label: 'HCM Implementation Jobs',
    query: 'industries=hcm-hr-tech&specializations=implementation-manager,implementation-consultant,hcm-implementation-consultant',
    title: 'HCM Implementation Jobs',
    h1: 'HCM Implementation Jobs',
    description: 'Browse implementation manager and consultant jobs in HCM and HR technology — payroll, time, talent and core HR rollouts. Sourced from employer career sites and updated continuously.',
    intro: 'HCM implementations put new payroll, time, talent and core HR platforms into the hands of every employee — and they need people who can deliver them. These implementation manager and consultant openings in HR technology are collected directly from employer career sites and refreshed every few minutes. Filter by location, seniority and technology, and search in English or French.',
  },
  {
    label: 'Remote Implementation Jobs',
    query: 'specializations=implementation-manager&workplace_types=remote',
    title: 'Remote Implementation Manager Jobs',
    h1: 'Remote Implementation Manager Jobs',
    description: 'Browse remote implementation manager jobs — deliver client go-lives from anywhere. Sourced directly from employer career sites and updated continuously; check each posting for eligible countries.',
    intro: 'Implementation work travels well: discovery workshops, configuration, testing and go-live support all run remotely for many employers. The openings below are remote implementation manager roles collected from employer career sites and refreshed every few minutes. Check each posting for the countries it hires from, and use the remote-eligibility filter to match roles to where you live.',
  },
  {
    label: 'Canadian PM Jobs',
    query: 'countries=CA',
    title: 'Project Manager Jobs in Canada',
    h1: 'PM & Implementation Jobs in Canada',
    description: 'Browse project manager, program manager and implementation jobs in Canada — Toronto, Montreal, Vancouver, Calgary and remote-from-Canada roles. Sourced from employer career sites; search in English and French.',
    intro: 'Canada’s delivery market spans Toronto’s financial district, Montreal’s bilingual technology sector, Vancouver, Calgary and a large remote workforce. The openings below are project, program and implementation roles located in Canada or open to Canadian residents, collected from employer career sites every few minutes. Search works in English and French — try a French title, like gestionnaire d’implantation, to see both sides of the market.',
  },
  // SEO expansion (2026-12-22): role- and geography-led views, each added
  // only where the live board carries real inventory for it (counts
  // measured 2026-12-22; see SEO-EXPANSION-REPORT-2026-12-22.md).
  {
    label: 'Delivery Manager Jobs',
    query: 'specializations=delivery-manager',
    title: 'Delivery Manager Jobs',
    h1: 'Delivery Manager Jobs',
    description: 'Browse live delivery manager jobs — client delivery, service delivery and delivery leadership roles sourced directly from employer career sites, updated continuously.',
    intro: 'Delivery managers keep client commitments on track after the sale: they sequence the work, manage dependencies across teams, and report progress in language executives trust. The openings below are collected directly from employer career sites and refreshed every few minutes, spanning software, fintech, consulting and professional services. Filter by country, city, workplace type and seniority. Search works in English and French, so bilingual delivery roles surface either way.',
  },
  {
    label: 'Scrum Master Jobs',
    query: 'specializations=scrum-master',
    title: 'Scrum Master Jobs',
    h1: 'Scrum Master Jobs',
    description: 'Browse live scrum master jobs — agile delivery roles sourced directly from employer career sites, updated continuously, and apply on the original posting.',
    intro: 'Scrum masters make agile teams effective: facilitating the events, removing impediments, coaching the team and protecting focus so increments ship every sprint. These openings are collected directly from employer career sites and refreshed every few minutes — most are remote, and they span software, fintech, consulting and product companies. Filter by country, seniority and workplace type, and check each posting for the countries it hires from before you apply.',
  },
  {
    label: 'Implementation Jobs',
    query: 'specializations=implementation-manager,implementation-consultant,implementation-specialist',
    title: 'Implementation Jobs',
    h1: 'Implementation Jobs',
    description: 'Browse live implementation jobs — implementation manager, consultant and specialist roles from software vendors, consulting firms and in-house teams. Sourced from employer career sites.',
    intro: 'Implementation work is where software becomes real: discovery, configuration, data migration, integration, testing, training and go-live, owned end to end. This view brings together implementation manager, consultant and specialist openings from vendors, consulting firms and in-house teams, collected directly from employer career sites and refreshed every few minutes. Filter by industry, technology, location and seniority — whether you run the programme or configure the platform, start here.',
  },
  {
    label: 'US Project Manager Jobs',
    query: 'countries=US&specializations=project-manager',
    title: 'Project Manager Jobs in the United States',
    h1: 'Project Manager Jobs in the United States',
    description: 'Browse live project manager jobs in the United States — sourced directly from employer career sites, updated continuously, and apply on the original posting.',
    intro: 'The United States is the largest market on this board for project managers: platform rollouts, regulatory programmes and product launches across fintech, healthcare, SaaS and consulting. The openings below are collected directly from employer career sites and refreshed every few minutes. Remote and hybrid roles are labelled as the employer states them. Filter by city, workplace type and seniority, and use the salary filter where employers publish pay — then apply on the employer’s original posting.',
  },
  {
    label: 'US Program Manager Jobs',
    query: 'countries=US&specializations=program-manager',
    title: 'Program Manager Jobs in the United States',
    h1: 'Program Manager Jobs in the United States',
    description: 'Browse live program manager jobs in the United States — transformation and portfolio leadership roles sourced directly from employer career sites, updated continuously.',
    intro: 'Program managers in the United States run the portfolios behind platform migrations, regulatory change and company-wide transformation. These openings are collected directly from employer career sites and refreshed every few minutes, spanning technology, financial services, healthcare and consulting. Many publish salary bands — use the salary filter to compare them — and filter by city, workplace type and seniority to narrow the list to the scale of programme you want to own.',
  },
  {
    label: 'US Implementation Manager Jobs',
    query: 'countries=US&specializations=implementation-manager',
    title: 'Implementation Manager Jobs in the United States',
    h1: 'Implementation Manager Jobs in the United States',
    description: 'Browse live implementation manager jobs in the United States — client go-live leadership roles sourced directly from employer career sites, updated continuously.',
    intro: 'Implementation managers in the United States lead client go-lives for software vendors and services firms: discovery, configuration, migration, testing and launch. These openings are collected directly from employer career sites and refreshed every few minutes, across fintech, HCM, healthcare and SaaS. Filter by city, workplace type and seniority — and check the salary guide on this board for the pay bands employers are publishing for implementation roles.',
  },
  {
    label: 'Canadian Program Manager Jobs',
    query: 'countries=CA&specializations=program-manager',
    title: 'Program Manager Jobs in Canada',
    h1: 'Program Manager Jobs in Canada',
    description: 'Browse live program manager jobs in Canada — Toronto, Montreal and remote-from-Canada portfolio leadership roles. Sourced from employer career sites; search in English and French.',
    intro: 'Program managers in Canada coordinate multi-project portfolios for banks, technology firms, public-sector suppliers and growing SaaS companies. The openings below are collected directly from employer career sites and refreshed every few minutes, including Toronto, Montreal and remote-from-Canada roles. Search works in English and French — bilingual programme leadership is a real requirement in much of this market — and the salary filter compares the roles that publish pay.',
  },
  {
    label: 'Implementation Jobs in Canada',
    query: 'countries=CA&specializations=implementation-manager,implementation-consultant,implementation-specialist,hcm-implementation-consultant',
    title: 'Implementation Jobs in Canada',
    h1: 'Implementation Jobs in Canada',
    description: 'Browse live implementation manager, consultant and specialist jobs in Canada — sourced directly from employer career sites; search in English and French.',
    intro: 'Canadian employers hire implementation managers, consultants and specialists to put payroll, HCM and business platforms into production — often bilingually. These openings are collected directly from employer career sites and refreshed every few minutes, spanning Toronto, Montreal, Vancouver and remote-from-Canada roles. Search in English or French (try gestionnaire d’implantation), and filter by city, technology and seniority to find the delivery model that fits your experience. Every listing routes to the employer’s own posting.',
  },
  {
    label: 'Toronto PM Jobs',
    query: 'countries=CA&cities=Toronto',
    title: 'Project Manager Jobs in Toronto',
    h1: 'Project Manager Jobs in Toronto',
    description: 'Browse live project manager, program manager, implementation and delivery jobs in Toronto — sourced directly from employer career sites, updated continuously.',
    intro: 'Toronto is Canada’s delivery hub — financial services, technology and consulting employers run their largest programmes from here. The openings below are project, program, implementation and delivery roles located in Toronto, collected directly from employer career sites and refreshed every few minutes. The list is deliberately focused: this board tracks delivery roles only, not every management posting in the city. Filter by specialization, seniority and workplace type to narrow it further.',
  },
  {
    label: 'UK PM Jobs',
    query: 'countries=GB',
    title: 'Project Manager Jobs in the United Kingdom',
    h1: 'PM & Implementation Jobs in the United Kingdom',
    description: 'Browse live project manager, program manager and implementation jobs in the United Kingdom — London and beyond. Sourced directly from employer career sites, updated continuously.',
    intro: 'The United Kingdom’s delivery market runs through London’s financial and technology sectors, with growing hubs in Manchester, Edinburgh and beyond. The openings below are project, program, implementation and delivery roles located in the UK, collected directly from employer career sites and refreshed every few minutes. Filter by city, workplace type and seniority — and note that most UK postings on this board do not publish salary, so check each listing at the source.',
  },
  {
    label: 'Remote Project Manager Jobs',
    query: 'specializations=project-manager,program-manager&workplace_types=remote',
    title: 'Remote Project Manager Jobs',
    h1: 'Remote Project & Program Manager Jobs',
    description: 'Browse remote project manager and program manager jobs — sourced directly from employer career sites, updated continuously; check each posting for eligible countries.',
    intro: 'Remote project and program managers run delivery across time zones: stand-ups, steering committees and go-lives all happen on video now. The openings below are remote project manager and program manager roles collected directly from employer career sites and refreshed every few minutes. Remote does not always mean work-from-anywhere — use the remote-eligibility filter to match roles to the country you live in, and check each posting before applying.',
  },
  {
    label: 'Remote Delivery Manager Jobs',
    query: 'specializations=delivery-manager&workplace_types=remote',
    title: 'Remote Delivery Manager Jobs',
    h1: 'Remote Delivery Manager Jobs',
    description: 'Browse remote delivery manager jobs — client and service delivery roles sourced directly from employer career sites, updated continuously.',
    intro: 'Delivery managers keep client work shipping after the contract is signed — and much of that coordination now happens remotely. These remote delivery manager openings are collected directly from employer career sites and refreshed every few minutes, spanning software services, consulting and product companies. Use the remote-eligibility filter to find roles open to your country, and filter by seniority and industry to match the kind of delivery you run.',
  },
];

const BOARD_TITLE = 'Project Manager & Implementation Jobs';
const BOARD_DESCRIPTION = 'Search live project manager, program manager and implementation jobs across fintech, payments, HCM and SaaS — sourced directly from employer career sites, updated continuously, and apply on the original posting.';

// Editorial intro for the board's home view (rendered below the results and
// mirrored into the prerendered HTML by scripts/prerender-blog.js — keep the
// two in sync). Plain paragraphs; the link lists under it are rendered from
// CURATED_VIEWS and the blog links in the section markup.
const BOARD_ABOUT = [
  'Most job sites bury delivery roles under generic management listings, mixed with recruiter reposts and postings that closed weeks ago. This board exists for one slice of the market: project managers, program managers, implementation managers and consultants, delivery leads and the PMO and scrum roles around them — the people who turn signed contracts and new platforms into working systems.',
  'Every listing here is collected directly from employers’ own career sites and refreshed every few minutes. Postings are deduplicated, expired roles drop off automatically, and nothing is copied from other job boards. Search works in English and French, and the filters narrow by specialization, industry, country and city, workplace type, seniority, technology and salary — or save jobs in your browser and come back to them.',
  'When you find a role that fits, Apply takes you to the employer’s original posting — this board is a discovery layer, not an application portal, so your application always goes to the source. The board is maintained by Karim Chaouki, a Toronto-based implementation consultant, alongside a blog of practical guides to implementation delivery and delivery careers.',
];

const boardSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      name: 'Project Manager & Implementation Jobs',
      url: 'https://www.karimchaouki.com/pm-jobs',
      description:
        'Search live project manager, program manager and implementation jobs across fintech, payments, HCM and SaaS — sourced directly from employer career sites, updated continuously, and apply on the original posting.',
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

// The site header is fixed and 80px tall (h-20 in Header.jsx); sticky
// elements and scroll targets on this page offset by exactly that.
const HEADER_OFFSET = 80;

function SkeletonCard() {
  return (
    <div className="rounded-xl border p-5 motion-safe:animate-pulse" style={{ borderColor: PM_JOBS_THEME.border }} aria-hidden="true">
      <div className="h-5 w-2/3 rounded bg-slate-200" />
      <div className="mt-2 h-4 w-1/3 rounded bg-slate-200" />
      <div className="mt-4 h-4 w-1/2 rounded bg-slate-200" />
      <div className="mt-2 h-4 w-1/4 rounded bg-slate-200" />
    </div>
  );
}

/** Append `incoming` to `existing`, dropping jobs already present (the
 *  underlying result set can shift between page fetches as new jobs are
 *  ingested; a card must never appear twice). */
function mergeJobs(existing, incoming) {
  const seen = new Set(existing.map((j) => j.public_id));
  const out = [...existing];
  for (const job of incoming || []) {
    if (!seen.has(job.public_id)) {
      seen.add(job.public_id);
      out.push(job);
    }
  }
  return out;
}

export default function PmJobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => filtersFromSearchParams(searchParams), [searchParams]);
  const filtersKey = useMemo(() => filtersToSearchParams(filters).toString(), [filters]);
  // Everything except the page: when this changes the result set is a new
  // search (reset + refetch from page 1); a page-only change means "load
  // more of the same search" (append).
  const queryKey = useMemo(
    () => filtersToSearchParams({ ...filters, page: 1 }).toString(),
    [filters],
  );

  const [taxonomy, setTaxonomy] = useState(null);
  const [jobsAccum, setJobsAccum] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [facets, setFacets] = useState(null);
  const [loading, setLoading] = useState(isBoardConfigured);
  const [appending, setAppending] = useState(false);
  const [error, setError] = useState(null);
  const [loadMoreError, setLoadMoreError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [loadMoreNonce, setLoadMoreNonce] = useState(0);
  const [savedIds, setSavedIds] = useState(() => getSavedJobIds());
  const [savedJobs, setSavedJobs] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [baselineVersion, setBaselineVersion] = useState(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [copied, setCopied] = useState(false);
  const [queryInput, setQueryInput] = useState(filters.q);
  const [showBackTop, setShowBackTop] = useState(false);
  const searchInputRef = useRef(null);
  const toolbarSearchRef = useRef(null);
  const resultsTopRef = useRef(null);
  const sentinelRef = useRef(null);

  // Mirrors for use inside async fetches / observers without re-subscribing.
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const pagesLoadedRef = useRef(0);
  const jobsAccumRef = useRef([]);
  const runRef = useRef(0);
  const appendInFlightRef = useRef(false);
  const lastQueryKeyRef = useRef(null);
  const lastRetryNonceRef = useRef(0);
  const firstRunRef = useRef(true);
  const uiRef = useRef({ loading: false, appending: false, loadMoreError: null, hasMore: false });
  uiRef.current = {
    loading,
    appending,
    loadMoreError,
    hasMore: !filters.saved_only && totalCount > 0 && jobsAccum.length < totalCount,
  };

  const applyAccum = useCallback((list, pages) => {
    jobsAccumRef.current = list;
    pagesLoadedRef.current = pages;
    setJobsAccum(list);
  }, []);

  const updateFilters = useCallback((next, replace = false) => {
    setSearchParams(filtersToSearchParams(next), { replace });
  }, [setSearchParams]);

  // Smooth-scroll so the sticky results toolbar sits exactly under the
  // fixed site header — no jump to the page top, no hero in between.
  const scrollToResults = useCallback(() => {
    const el = resultsTopRef.current;
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }, []);

  const loadMore = useCallback(() => {
    const f = filtersRef.current;
    if (f.saved_only || !uiRef.current.hasMore) return;
    if (uiRef.current.loading || uiRef.current.appending) return;
    updateFilters({ ...f, page: pagesLoadedRef.current + 1 }, true);
  }, [updateFilters]);
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;

  // ---- theme: unified site look (2026-12-24) ----
  // The board always presents the site's single light look; the former
  // board-scoped dark-mode toggle was removed at Karim's request so the
  // whole website looks the same. Clear any stored dark preference and
  // make sure a .dark class from an older visit is never left behind.
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try { window.localStorage.removeItem('pmjobs.theme'); } catch (e) { /* ignore */ }
  }, []);

  // ---- taxonomy (once) ----
  useEffect(() => {
    if (!isBoardConfigured) return undefined;
    const ctrl = new AbortController();
    fetchTaxonomy(ctrl.signal).then(setTaxonomy).catch(() => setTaxonomy(null));
    return () => ctrl.abort();
  }, []);

  // ---- search: reset on any non-page filter change; append on page change ----
  useEffect(() => {
    if (!isBoardConfigured || filters.saved_only) return undefined;
    const ctrl = new AbortController();
    // A retry/refresh (retryNonce bump) is a reset too, even when the
    // query itself has not changed.
    const isReset = lastQueryKeyRef.current !== queryKey
      || lastRetryNonceRef.current !== retryNonce;

    if (isReset) {
      lastQueryKeyRef.current = queryKey;
      lastRetryNonceRef.current = retryNonce;
      const run = ++runRef.current;
      setLoading(true);
      setError(null);
      setLoadMoreError(null);
      applyAccum([], 0);
      // A committed search/filter/sort change brings the results back
      // into view (the very first load of the page does not scroll).
      if (firstRunRef.current) {
        firstRunRef.current = false;
      } else {
        scrollToResults();
      }
      (async () => {
        let collected = [];
        let lastRes = null;
        let fetchedPage = 0;
        try {
          // A shared link can carry ?page=N: load pages 1..N so the
          // visitor sees everything the link promised, appended.
          const target = Math.max(1, filtersRef.current.page);
          for (let p = 1; p <= target; p += 1) {
            // eslint-disable-next-line no-await-in-loop
            const res = await searchJobs({ ...filtersRef.current, page: p }, ctrl.signal);
            if (runRef.current !== run) return;
            if (res && res.notModified) break;
            lastRes = res;
            fetchedPage = p;
            collected = mergeJobs(collected, res.jobs);
            if (collected.length >= res.total) break;
          }
          if (runRef.current !== run || !lastRes) { setLoading(false); return; }
          applyAccum(collected, fetchedPage);
          setTotalCount(lastRes.total);
          setFacets(lastRes.facets);
          setBaselineVersion(lastRes.version);
          setUpdateAvailable(false);
          setLoading(false);
          postBoardEvent({
            event_type: 'search',
            query_text: filtersRef.current.q || null,
            filters: { ...filtersRef.current, saved_only: undefined },
          });
        } catch (err) {
          if (err.name === 'AbortError' || runRef.current !== run) return;
          if (lastRes) {
            // A deep-link pre-load failed partway: keep the pages that
            // arrived, rewind the URL to the depth actually loaded, and
            // let the visitor continue with Load more.
            applyAccum(collected, fetchedPage);
            setTotalCount(lastRes.total);
            setFacets(lastRes.facets);
            updateFilters({ ...filtersRef.current, page: Math.max(1, fetchedPage) }, true);
            setLoadMoreError(err);
          } else {
            setError(err);
          }
          setLoading(false);
        }
      })();
      return () => ctrl.abort();
    }

    // Page-only change: append the missing pages to the current results.
    if (filters.page > pagesLoadedRef.current && pagesLoadedRef.current >= 1 && !appendInFlightRef.current) {
      appendInFlightRef.current = true;
      setAppending(true);
      setLoadMoreError(null);
      (async () => {
        try {
          let collected = jobsAccumRef.current;
          let fetchedPage = pagesLoadedRef.current;
          for (let p = pagesLoadedRef.current + 1; p <= filtersRef.current.page; p += 1) {
            // eslint-disable-next-line no-await-in-loop
            const res = await searchJobs({ ...filtersRef.current, page: p }, ctrl.signal);
            if (res && res.notModified) break;
            fetchedPage = p;
            collected = mergeJobs(collected, res.jobs);
            setTotalCount(res.total);
            setFacets(res.facets);
            if (collected.length >= res.total) break;
          }
          applyAccum(collected, fetchedPage);
        } catch (err) {
          if (err.name !== 'AbortError') setLoadMoreError(err);
        } finally {
          appendInFlightRef.current = false;
          setAppending(false);
          // If the sentinel is still near the viewport (short list, tall
          // screen), keep filling without waiting for a scroll.
          window.requestAnimationFrame(() => {
            const el = sentinelRef.current;
            if (el && el.getBoundingClientRect().top < window.innerHeight + 800) {
              loadMoreRef.current();
            }
          });
        }
      })();
      return () => ctrl.abort();
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey, retryNonce, loadMoreNonce]);

  // ---- infinite-scroll sentinel ----
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) loadMoreRef.current();
    }, { rootMargin: '800px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [loading, error]);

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

  // ---- back-to-top visibility ----
  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 900);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ---- keyboard: "/" focuses search, Escape closes the mobile filters ----
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileFiltersOpen(false);
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        // Focus whichever search box is on screen: the sticky toolbar's
        // once the visitor has scrolled past the hero.
        if (window.scrollY > 300 && toolbarSearchRef.current) {
          toolbarSearchRef.current.focus();
        } else {
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
  const pageTitle = curatedMatch ? curatedMatch.title : BOARD_TITLE;
  const pageDescription = curatedMatch ? curatedMatch.description : BOARD_DESCRIPTION;

  const jobs = filters.saved_only ? (savedJobs || []) : jobsAccum;
  const total = filters.saved_only ? jobs.length : totalCount;
  const hasMore = !filters.saved_only && totalCount > 0 && jobsAccum.length < totalCount;

  const filterPanel = (
    <FilterPanel
      filters={filters}
      facets={facets}
      taxonomy={taxonomy}
      onChange={(next) => updateFilters(next)}
    />
  );

  return (
    <>
      <SEO
        title={pageTitle}
        description={pageDescription}
        canonical={canonicalPath}
        schema={boardSchema}
      />
      <Header />
      <main id="main-content" className="bg-white min-h-screen">
        {/* Hero — compact: the board starts as high on the page as possible */}
        <section className="relative overflow-hidden px-6 pt-24 pb-7 md:pt-28 md:pb-9">
        <div className="absolute inset-0 bg-[#F0F4F8]">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: 'url(https://images.pexels.com/photos/373965/pexels-photo-373965.jpeg?auto=compress&cs=tinysrgb&w=1920)',
              opacity: 0.06,
              filter: 'grayscale(100%) brightness(1.2)',
            }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(43,108,176,0.06)_0%,_transparent_60%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(43,108,176,0.04)_0%,_transparent_60%)]" />
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(43,108,176,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(43,108,176,0.3) 1px, transparent 1px)',
              backgroundSize: '60px 60px',
            }}
          />
        </div>
          <div className="relative z-10 max-w-6xl mx-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="font-serif text-3xl md:text-4xl" style={{ color: PM_JOBS_THEME.heading }}>{curatedMatch ? curatedMatch.h1 : 'Project Management & Implementation Jobs'}</h1>
                <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
                  {curatedMatch ? curatedMatch.intro : (
                    <>
                      One board for project, program, implementation and delivery roles — across fintech,
                      payments, HCM, SaaS and every other industry. Aggregated directly from employer
                      career sites; apply always takes you to the original posting.
                    </>
                  )}
                </p>
              </div>
            </div>
            <form
              className="mt-4"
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
                  className="w-full rounded-xl border border-[#E2E8F0] shadow-sm py-3 pl-10 pr-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2"
                  style={{ ['--tw-ring-color']: PM_JOBS_THEME.accent }}
                  autoComplete="off"
                />
              </div>
            </form>
            <nav aria-label="Popular job views" className="mt-3.5 flex flex-wrap gap-2">
              {CURATED_VIEWS.map((view) => (
                <Link
                  key={view.label}
                  to={`/pm-jobs?${view.query}`}
                  className="rounded-full border border-[#2B6CB0]/30 bg-white px-3 py-1 text-xs font-medium text-[#2B6CB0] hover:bg-[#2B6CB0]/5 transition-colors"
                >
                  {view.label}
                </Link>
              ))}
            </nav>
            {lastUpdated && (
              <p className="mt-3 text-xs text-[#64748B]">
                Board data last updated {new Date(lastUpdated).toLocaleString('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric', timeZoneName: 'short' })} (Toronto time) — sources are polled every few minutes.
              </p>
            )}
          </div>
        </section>

        {/* Relative wrapper bounding the book rail's sticky column:
            the rail (BookRailPromo, board variant) is absolutely
            positioned against this container, so it spans exactly the
            board content area — from the top of the results area to
            the end of the results — and stops there instead of
            floating over the footer (Karim, 2026-12-25). */}
        <div className="relative">
        <div className="max-w-6xl mx-auto px-6 pt-5 pb-10">
          {/* Book promo — three presentations, exactly one visible at any
              viewport width (each is CSS-gated; curated views render
              through this same page, so all three apply there too):
              under-hero banner at 768–1519px, sticky right rail at
              >= 1520px, sticky bottom bar below 768px. */}
          <BookPromoBanner />
          {/* Book promo right rail — sticky inside a full-height
              right-margin column bounded by the relative wrapper
              around this content area: it starts at the top of the
              results area, travels while the results scroll and stops
              at the end of the results rather than floating over the
              footer (Karim, 2026-12-25). CSS-gated to >= 1520px, where
              the centred max-w-6xl column leaves a wide enough right
              margin that the rail can never overlap the content. It
              also appears only after the reader has been on the
              platform for 2 minutes (one clock shared with the job
              detail pages). */}
          <BookRailPromo />
          {/* Book promo bottom bar — position:fixed at the bottom of the
              viewport on phones (< 768px), dismissible for the session;
              it reserves matching space at the end of the document while
              visible so the page bottom is never trapped underneath it. */}
          <BookBottomBar />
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
              {/* Desktop filters — sticky, with their own scroll when tall */}
              <aside className="hidden lg:block" aria-label="Job filters">
                <div
                  className="rounded-xl border p-5 sticky top-24 max-h-[calc(100vh-7.5rem)] overflow-y-auto overscroll-contain [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300"
                  style={{ borderColor: PM_JOBS_THEME.border }}
                >
                  {filterPanel}
                </div>
              </aside>

              <section aria-label="Job results">
                {/* Sticky results toolbar */}
                <div
                  ref={resultsTopRef}
                  className="sticky top-20 z-30 border-b bg-white/95 backdrop-blur py-3"
                  style={{ borderColor: PM_JOBS_THEME.border }}
                >
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen((open) => !open)}
                      className="lg:hidden inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-2"
                      style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                      aria-expanded={mobileFiltersOpen}
                      aria-controls="pmjobs-mobile-filters"
                    >
                      <SlidersHorizontal size={16} aria-hidden="true" /> Filters
                      {activePills.length > 0 && (
                        <span className="rounded-full px-1.5 text-xs font-bold" style={{ backgroundColor: PM_JOBS_THEME.accent, color: '#FFFFFF' }}>
                          {activePills.length}
                        </span>
                      )}
                    </button>
                    <div className="relative order-first basis-full sm:order-none sm:basis-auto sm:flex-1 sm:max-w-xs">
                      <Search size={15} aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        ref={toolbarSearchRef}
                        type="search"
                        value={queryInput}
                        onChange={(e) => setQueryInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            updateFilters({ ...filters, q: queryInput, page: 1 });
                          }
                        }}
                        placeholder="Search jobs…"
                        aria-label="Search jobs"
                        className="w-full rounded-lg border py-2 pl-8 pr-3 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2"
                        style={{ borderColor: PM_JOBS_THEME.border, ['--tw-ring-color']: PM_JOBS_THEME.accent }}
                        autoComplete="off"
                      />
                    </div>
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
                          ? { backgroundColor: PM_JOBS_THEME.accent, color: '#FFFFFF', borderColor: PM_JOBS_THEME.accent }
                          : { borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                      >
                        Saved jobs ({savedIds.length})
                      </button>
                      <label className="text-sm" style={{ color: PM_JOBS_THEME.body }}>
                        <span className="sr-only">Sort results</span>
                        <select
                          value={filters.sort}
                          onChange={(e) => updateFilters({ ...filters, sort: e.target.value, page: 1 })}
                          className="rounded-lg border px-2 py-2 text-sm bg-white focus-visible:outline-2"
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
                  {/* Active filter pills */}
                  {activePills.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {activePills.map((pill, i) => (
                        <button
                          key={`${pill.label}-${i}`}
                          type="button"
                          onClick={pill.clear}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold focus-visible:outline-2"
                          style={{ backgroundColor: PM_JOBS_THEME.accent, color: '#FFFFFF' }}
                          aria-label={`Remove filter ${pill.label}`}
                        >
                          {pill.label} <X size={12} aria-hidden="true" />
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => updateFilters({ q: filters.q, sort: filters.sort })}
                        className="text-xs font-medium underline"
                        style={{ color: PM_JOBS_THEME.accentText }}
                      >
                        Clear all filters
                      </button>
                    </div>
                  )}
                </div>
                {filters.sort.startsWith('salary') && !filters.salary_currency && (
                  <p className="mt-2 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
                    Salary sorting needs a single currency — pick one in the salary filter. Until then, results are sorted by newest.
                  </p>
                )}

                {/* Mobile filters — collapsible panel under the toolbar */}
                {mobileFiltersOpen && (
                  <div id="pmjobs-mobile-filters" className="lg:hidden mt-4 rounded-xl border p-5" style={{ borderColor: PM_JOBS_THEME.border }}>
                    {filterPanel}
                    <button
                      type="button"
                      onClick={() => { setMobileFiltersOpen(false); scrollToResults(); }}
                      className="mt-6 w-full rounded-lg py-2.5 text-sm font-semibold text-white"
                      style={{ backgroundColor: PM_JOBS_THEME.accent }}
                    >
                      Show results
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
                      style={{ backgroundColor: PM_JOBS_THEME.accent, color: '#FFFFFF' }}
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
                <div className="mt-4 space-y-3">
                  {error && error.code !== 'NOT_CONFIGURED' && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-5" role="alert">
                      <p className="flex items-center gap-2 font-medium text-red-800">
                        <AlertTriangle size={16} aria-hidden="true" /> Job search is temporarily unavailable.
                      </p>
                      <p className="mt-1 text-sm text-red-700">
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
                          style={{ color: PM_JOBS_THEME.accentText }}
                        >
                          Remove from saved
                        </button>
                      </article>
                    )
                  ))}
                </div>

                {/* Continuous browsing: sentinel + Load more + end state */}
                {!filters.saved_only && (
                  <div className="mt-6">
                    <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />
                    {!loading && !error && totalCount > 0 && hasMore && (
                      <div className="flex flex-col items-center gap-2">
                        {loadMoreError ? (
                          <>
                            <p className="text-sm" style={{ color: PM_JOBS_THEME.body }}>
                              More jobs could not be loaded.
                            </p>
                            <button
                              type="button"
                              onClick={() => setLoadMoreNonce((n) => n + 1)}
                              className="rounded-lg border px-5 py-2.5 text-sm font-semibold focus-visible:outline-2"
                              style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                            >
                              Retry loading more
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={loadMore}
                            disabled={appending}
                            className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-60 focus-visible:outline-2"
                            style={{ backgroundColor: PM_JOBS_THEME.accent, ['--tw-outline-color']: PM_JOBS_THEME.accent }}
                          >
                            {appending ? 'Loading more jobs…' : 'Load more jobs'}
                          </button>
                        )}
                        <p className="text-xs" style={{ color: PM_JOBS_THEME.muted }} aria-live="polite">
                          Showing {jobsAccum.length} of {totalCount} jobs
                        </p>
                      </div>
                    )}
                    {!loading && !error && totalCount > 0 && !hasMore && jobsAccum.length > 0 && (
                      <div className="text-center">
                        <p className="text-sm" style={{ color: PM_JOBS_THEME.body }}>
                          You&rsquo;ve seen all {totalCount} job{totalCount === 1 ? '' : 's'}.
                        </p>
                        <button
                          type="button"
                          onClick={scrollToResults}
                          className="mt-1.5 text-sm font-medium underline"
                          style={{ color: PM_JOBS_THEME.accentText }}
                        >
                          Back to the top of the results
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
        </div>

        {/* Editorial intro — the board's home view only (no filters/search
            applied). Real indexable text about what this board is, who it
            serves and how the roles are sourced; mirrored into the
            prerendered HTML by scripts/prerender-blog.js. */}
        {isBoardConfigured && queryKey === '' && (
          <section aria-labelledby="pmjobs-about-heading" className="border-t" style={{ borderColor: PM_JOBS_THEME.border }}>
            <div className="max-w-6xl mx-auto px-6 py-10">
              <h2 id="pmjobs-about-heading" className="font-serif text-2xl" style={{ color: PM_JOBS_THEME.heading }}>
                About this job board
              </h2>
              <div className="mt-4 max-w-3xl space-y-4 text-[15px] leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
                {BOARD_ABOUT.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>
              <h3 className="mt-8 text-xs font-semibold uppercase tracking-wide" style={{ color: PM_JOBS_THEME.muted }}>
                Popular searches
              </h3>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {CURATED_VIEWS.map((view) => (
                  <li key={view.label}>
                    <Link to={`/pm-jobs?${view.query}`} className="underline" style={{ color: PM_JOBS_THEME.accentText }}>
                      {view.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <h3 className="mt-8 text-xs font-semibold uppercase tracking-wide" style={{ color: PM_JOBS_THEME.muted }}>
                Salary data
              </h3>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
                Curious what these roles pay? The board’s{' '}
                <Link to="/pm-jobs/salaries" className="underline" style={{ color: PM_JOBS_THEME.accentText }}>
                  salary guide
                </Link>{' '}
                shows the median pay bands from the postings on this board that disclose salary, broken down
                by role and country — calculated live from the listings themselves, never from a survey.
              </p>
              <h3 className="mt-8 text-xs font-semibold uppercase tracking-wide" style={{ color: PM_JOBS_THEME.muted }}>
                Go deeper on the blog
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to="/blog/building-a-career-in-hcm-implementation-consulting" className="underline" style={{ color: PM_JOBS_THEME.accentText }}>
                    Building a Career in HCM Implementation Consulting
                  </Link>
                  {' '}— the routes into delivery work, and how careers in it actually grow.
                </li>
                <li>
                  <Link to="/blog/complete-guide-hcm-implementation" className="underline" style={{ color: PM_JOBS_THEME.accentText }}>
                    The Complete Guide to HCM Implementation
                  </Link>
                  {' '}— what the work itself looks like, phase by phase.
                </li>
              </ul>
            </div>
          </section>
        )}

        {/* Back to top of results — on phones it sits higher (bottom-24)
            so it clears the book promo's sticky bottom bar; from the md
            breakpoint up it keeps its usual bottom-6 offset. */}
        {showBackTop && (
          <button
            type="button"
            onClick={scrollToResults}
            aria-label="Back to the top of the results"
            className="fixed bottom-24 right-6 md:bottom-6 z-40 rounded-full p-3 text-white shadow-lg transition-shadow hover:shadow-xl focus-visible:outline-2"
            style={{ backgroundColor: PM_JOBS_THEME.accent, ['--tw-outline-color']: PM_JOBS_THEME.accent }}
          >
            <ArrowUp size={18} aria-hidden="true" />
          </button>
        )}
      </main>
    </>
  );
}




