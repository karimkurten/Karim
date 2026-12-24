import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Header from '../components/Header';
import SEO, { buildBreadcrumb } from '../components/SEO';
import {
  PM_JOBS_THEME,
  countryName,
  fetchSalaryStats,
  fetchTaxonomy,
  isBoardConfigured,
  taxonomyLabel,
} from '../lib/pmJobs';

// Salary guide (/pm-jobs/salaries) — SEO expansion, 2026-12-22.
// Every figure is a live aggregate from the board's own postings that
// disclose pay (get_salary_stats RPC via the board Edge Function). The
// methodology paragraphs below are mirrored into the prerendered HTML by
// scripts/prerender-blog.js — keep the two in sync. No figure is ever
// hard-coded here: if the API is down the page says so rather than
// showing stale numbers.
export const SALARY_METHODOLOGY = [
  'Every figure on this page is calculated from the live postings on this board whose employers chose to publish pay. Nothing is surveyed, estimated or imported from other salary sites: when a posting states a salary range, it counts; when it does not, it is left out — which is why every figure shows its sample size.',
  'Figures are grouped by role, country, currency and pay period exactly as employers state them. Currencies are never mixed in a single figure, and hourly or monthly rates are never converted into annual ones. A role and country combination appears only where at least five current postings disclose pay, so small samples never pose as market rates.',
  'The medians are the middle of the ranges employers publish — the median of stated minimums and the median of stated maximums — not offers, not negotiated outcomes, and not total compensation. Use them to sanity-check a posting or a negotiation, then read the employer’s own listing for the role you actually want.',
];

const PERIOD_LABELS = {
  year: 'per year', month: 'per month', week: 'per week', day: 'per day', hour: 'per hour',
};

const salarySchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      name: 'Project Manager & Implementation Salaries',
      url: 'https://www.karimchaouki.com/pm-jobs/salaries',
      description:
        'Median salary bands for project manager, program manager, implementation and delivery roles, calculated live from the postings on this board that disclose pay.',
      // NOTE: deliberately NO JobPosting markup (search-and-route model,
      // ARCHITECTURE.md §7) and no fabricated salary claims — the figures
      // on this page are rendered from live board data only.
    },
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'PM & Implementation Jobs', path: '/pm-jobs' },
      { name: 'Salaries', path: '/pm-jobs/salaries' },
    ]),
  ],
};

function formatMoney(value, currency) {
  if (value == null) return '—';
  try {
    return new Intl.NumberFormat('en-CA', {
      style: 'currency', currency, maximumFractionDigits: 0,
    }).format(value);
  } catch (e) {
    return `${currency} ${Math.round(value).toLocaleString('en-CA')}`;
  }
}

export default function PmJobSalaries() {
  const [stats, setStats] = useState(null);
  const [taxonomy, setTaxonomy] = useState(null);
  const [state, setState] = useState('loading'); // loading | ok | error

  useEffect(() => {
    if (!isBoardConfigured) { setState('error'); return undefined; }
    const ctrl = new AbortController();
    fetchTaxonomy(ctrl.signal).then(setTaxonomy).catch(() => setTaxonomy(null));
    fetchSalaryStats(ctrl.signal)
      .then((data) => { setStats(data); setState('ok'); })
      .catch((err) => { if (err.name !== 'AbortError') setState('error'); });
    return () => ctrl.abort();
  }, []);

  const groups = useMemo(() => {
    if (!stats || !Array.isArray(stats.segments)) return [];
    const bySpec = new Map();
    for (const seg of stats.segments) {
      if (!bySpec.has(seg.specialization)) bySpec.set(seg.specialization, []);
      bySpec.get(seg.specialization).push(seg);
    }
    return [...bySpec.entries()];
  }, [stats]);

  const coveragePct = stats && stats.total_active
    ? Math.round((stats.with_salary / stats.total_active) * 100)
    : null;

  return (
    <>
      <SEO
        title="Project Manager & Implementation Salaries"
        description="Median salary bands for project manager, program manager, implementation and delivery roles — calculated live from the postings on this board that disclose pay, by role and country."
        canonical="/pm-jobs/salaries"
        schema={salarySchema}
      />
      <Header />
      <main id="main-content" className="bg-white min-h-screen">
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
            <h1 className="font-serif text-3xl md:text-4xl" style={{ color: PM_JOBS_THEME.heading }}>Project &amp; Implementation Salaries</h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
              What the postings on this board actually offer — median pay bands by role and country,
              calculated live from the listings that disclose salary.
            </p>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-6 py-10">
          <Link to="/pm-jobs" className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: PM_JOBS_THEME.accentText }}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to the job board
          </Link>

          {state === 'loading' && (
            <p className="mt-8 text-sm" style={{ color: PM_JOBS_THEME.body }}>Loading salary data…</p>
          )}
          {state === 'error' && (
            <div className="mt-8 rounded-xl border p-8 text-center" style={{ borderColor: PM_JOBS_THEME.border }} role="alert">
              <h2 className="font-serif text-xl" style={{ color: PM_JOBS_THEME.heading }}>Salary data unavailable</h2>
              <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                The live figures could not be loaded. Rather than show stale numbers, this page waits —
                please try again in a moment.
              </p>
            </div>
          )}

          {state === 'ok' && stats && (
            <>
              <p className="mt-6 max-w-3xl text-[15px] leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
                Calculated from {stats.total_active.toLocaleString('en-CA')} live postings, of which{' '}
                {stats.with_salary.toLocaleString('en-CA')} ({coveragePct}%) disclose pay. The rest state no
                salary at all — employers who publish pay are a minority, so read these bands as what
                disclosing employers offer, not as a survey of the whole market.
              </p>

              {groups.map(([spec, rows]) => (
                <section key={spec} aria-label={`${taxonomyLabel(taxonomy, 'specialization', spec)} salaries`} className="mt-10">
                  <h2 className="font-serif text-2xl" style={{ color: PM_JOBS_THEME.heading }}>
                    {taxonomyLabel(taxonomy, 'specialization', spec)}
                  </h2>
                  <div className="mt-4 overflow-x-auto rounded-xl border" style={{ borderColor: PM_JOBS_THEME.border }}>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left" style={{ color: PM_JOBS_THEME.muted }}>
                          <th scope="col" className="px-4 py-3 font-semibold">Country</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Pay period</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Postings with pay</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Median minimum</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Median maximum</th>
                          <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Jobs</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((seg) => (
                          <tr key={`${seg.country}-${seg.currency}-${seg.period}`} className="border-t" style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.body }}>
                            <td className="px-4 py-3 font-medium" style={{ color: PM_JOBS_THEME.heading }}>{countryName(seg.country)}</td>
                            <td className="px-4 py-3">{seg.currency} · {PERIOD_LABELS[seg.period] || seg.period}</td>
                            <td className="px-4 py-3">{seg.n}</td>
                            <td className="px-4 py-3">{formatMoney(seg.median_min, seg.currency)}</td>
                            <td className="px-4 py-3">{formatMoney(seg.median_max, seg.currency)}</td>
                            <td className="px-4 py-3">
                              <Link
                                to={`/pm-jobs?specializations=${spec}&countries=${seg.country}`}
                                className="underline whitespace-nowrap"
                                style={{ color: PM_JOBS_THEME.accentText }}
                              >
                                View jobs
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}

              {groups.length === 0 && (
                <p className="mt-8 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                  No role and country combination currently has five or more postings disclosing pay, so no
                  bands are shown right now. The figures appear automatically as more employers publish salaries.
                </p>
              )}
            </>
          )}

          <section aria-labelledby="salary-methodology-heading" className="mt-12 border-t pt-8" style={{ borderColor: PM_JOBS_THEME.border }}>
            <h2 id="salary-methodology-heading" className="font-serif text-2xl" style={{ color: PM_JOBS_THEME.heading }}>
              How these figures are calculated
            </h2>
            <div className="mt-4 max-w-3xl space-y-4 text-[15px] leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
              {SALARY_METHODOLOGY.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </div>
            <p className="mt-6 text-sm" style={{ color: PM_JOBS_THEME.body }}>
              Looking for the roles behind the numbers? Start from the{' '}
              <Link to="/pm-jobs" className="underline" style={{ color: PM_JOBS_THEME.accentText }}>
                job board
              </Link>{' '}
              — every band above links to the live postings for that role and country.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}

