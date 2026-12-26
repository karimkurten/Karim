import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, BookmarkCheck, Building2, ExternalLink, MapPin } from 'lucide-react';
import Header from '../components/Header';
import SEO from '../components/SEO';
import BookRailPromo from '../components/pm-jobs/BookRailPromo';
import {
  ADAPTER_LABELS,
  EMPLOYMENT_LABELS,
  PM_JOBS_THEME,
  SENIORITY_LABELS,
  WORKPLACE_LABELS,
  countryName,
  fetchJobSummary,
  fetchTaxonomy,
  formatDate,
  formatSalary,
  getSavedJobIds,
  isBoardConfigured,
  postBoardEvent,
  recordRecentJobId,
  taxonomyLabel,
  toggleSavedJobId,
} from '../lib/pmJobs';

/**
 * Job detail route (/pm-jobs/job/:publicId). Shows the summary fields
 * plus the FULL job description exactly as the employer's permitted
 * feed carries it (owner decision 2026-12-24, superseding the
 * 2026-12-16 summary-only note for this view). The description is
 * stored as sanitised plain text and rendered as text — never as
 * markup. The single Apply button routes to the employer's original
 * posting; the board never takes applications. noindex + excluded
 * from the sitemap; no JobPosting markup (owner has not asked for it).
 * On wide viewports (>= 1520px) the book rail (BookRailPromo, job
 * variant) accompanies the description card, bounded to the article
 * below and revealed once the reader has been on the platform for
 * 2 minutes (Karim, 2026-12-25).
 */
export default function PmJobSummary() {
  const { publicId } = useParams();
  const [job, setJob] = useState(null);
  const [taxonomy, setTaxonomy] = useState(null);
  const [state, setState] = useState('loading'); // loading | ok | missing | error
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(getSavedJobIds().includes(publicId));
    if (!isBoardConfigured) { setState('error'); return undefined; }
    const ctrl = new AbortController();
    fetchTaxonomy(ctrl.signal).then(setTaxonomy).catch(() => setTaxonomy(null));
    fetchJobSummary(publicId, ctrl.signal)
      .then((data) => {
        setJob(data);
        setState('ok');
        recordRecentJobId(publicId);
        postBoardEvent({ event_type: 'view_summary', job_public_id: publicId });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setState(err.status === 404 ? 'missing' : 'error');
      });
    return () => ctrl.abort();
  }, [publicId]);

  const closed = job && job.status !== 'active';
  const salary = job ? formatSalary(job) : null;
  const locationBits = job
    ? [job.location_city, job.location_region, job.location_country ? countryName(job.location_country) : null].filter(Boolean)
    : [];

  return (
    <>
      <SEO
        title={job ? `${job.title} — ${job.company.name}` : 'Job Summary'}
        description="Job summary from the PM & Implementation Jobs board. Apply on the employer's own site."
        canonical={`/pm-jobs/job/${publicId}`}
        noindex
      />
      <Header />
      <main id="main-content" className="bg-white min-h-screen px-6 pt-24 pb-10 md:pt-28">
        <div className="max-w-3xl mx-auto">
          <Link to="/pm-jobs" className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: PM_JOBS_THEME.accentText }}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to the job board
          </Link>

          {state === 'loading' && <p className="mt-8 text-sm" style={{ color: PM_JOBS_THEME.body }}>Loading job summary…</p>}
          {state === 'missing' && (
            <div className="mt-8 rounded-xl border p-8 text-center" style={{ borderColor: PM_JOBS_THEME.border }} role="status">
              <h1 className="font-serif text-xl" style={{ color: PM_JOBS_THEME.heading }}>This job could not be found</h1>
              <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                It may have been removed. Browse the board for current openings.
              </p>
            </div>
          )}
          {state === 'error' && (
            <div className="mt-8 rounded-xl border p-8 text-center" style={{ borderColor: PM_JOBS_THEME.border }} role="alert">
              <h1 className="font-serif text-xl" style={{ color: PM_JOBS_THEME.heading }}>Job summary unavailable</h1>
              <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>Please try again in a moment.</p>
            </div>
          )}
        </div>

        {state === 'ok' && job && (
          /* Relative wrapper bounding the book rail's sticky column
             to the job description card (see BookRailPromo): the rail
             starts at the top of the JD, travels while the reader
             scrolls through it and stops at its end, above the promo
             band App.js renders below this page. The rail is
             CSS-gated to viewports >= 1520px, where this page's
             centred max-w-3xl (768px) column leaves 376px side
             margins — more than the rail's 260px full-card
             footprint — so it can never overlap the JD. */
          <div className="relative">
            <div className="max-w-3xl mx-auto">
            <article className="mt-6 rounded-xl border p-6" style={{ borderColor: PM_JOBS_THEME.border }}>
              {closed && (
                <p className="mb-4 rounded-lg bg-amber-50 border border-amber-200 px-4 py-2 text-sm text-amber-800" role="status">
                  This posting has closed — it is no longer listed by the employer.
                </p>
              )}
              <div className="flex items-start justify-between gap-3">
                <h1 className="font-serif text-2xl leading-snug" style={{ color: PM_JOBS_THEME.heading }}>{job.title}</h1>
                {job.is_new && !closed && (
                  <span className="rounded-full px-2 py-0.5 text-xs font-semibold shrink-0" style={{ backgroundColor: PM_JOBS_THEME.accent, color: '#FFFFFF' }}>
                    New
                  </span>
                )}
              </div>
              <p className="mt-2 flex items-center gap-1.5" style={{ color: PM_JOBS_THEME.body }}>
                <Building2 size={15} aria-hidden="true" /> <span className="font-medium">{job.company.name}</span>
                {job.department ? <span className="text-slate-400">· {job.department}</span> : null}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                <MapPin size={14} aria-hidden="true" />
                {locationBits.length ? locationBits.join(', ') : (job.location_raw || 'Location not specified')}
                {' · '}{WORKPLACE_LABELS[job.workplace_type] || job.workplace_type}
              </p>
              {job.workplace_type === 'remote' && job.remote_eligible_countries?.length > 0 && (
                <p className="mt-2 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                  Remote work permitted from: {job.remote_eligible_countries.map(countryName).join(', ')} (as stated by the employer).
                </p>
              )}
              <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {salary && (<><dt className="font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Salary (as published)</dt><dd style={{ color: PM_JOBS_THEME.body }}>{salary}</dd></>)}
                {job.seniority && (<><dt className="font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Seniority</dt><dd style={{ color: PM_JOBS_THEME.body }}>{SENIORITY_LABELS[job.seniority] || job.seniority}</dd></>)}
                {job.employment_type && (<><dt className="font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Employment type</dt><dd style={{ color: PM_JOBS_THEME.body }}>{EMPLOYMENT_LABELS[job.employment_type] || job.employment_type}</dd></>)}
                <dt className="font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Posted</dt>
                <dd style={{ color: PM_JOBS_THEME.body }}>{formatDate(job.posted_at) || 'Not specified by the employer'}</dd>
                <dt className="font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Found by the board</dt>
                <dd style={{ color: PM_JOBS_THEME.body }}>{formatDate(job.discovered_at)}</dd>
                {job.source_adapter && (<><dt className="font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Source</dt><dd style={{ color: PM_JOBS_THEME.body }}>{ADAPTER_LABELS[job.source_adapter] || job.source_adapter} (employer&apos;s career site)</dd></>)}
              </dl>

              {(job.specializations?.length > 0 || job.technologies?.length > 0 || job.skills?.length > 0) && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {[...(job.specializations || []), ...(job.technologies || []), ...(job.skills || [])].map((key) => (
                    <span key={key} className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.body }}>
                      {taxonomyLabel(taxonomy, 'specialization', key) !== key.replace(/-/g, ' ')
                        ? taxonomyLabel(taxonomy, 'specialization', key)
                        : taxonomyLabel(taxonomy, 'technology', key)}
                    </span>
                  ))}
                </div>
              )}

              {typeof job.description_text === 'string' && job.description_text.trim() ? (
                <section aria-label="Job description" className="mt-6">
                  <h2 className="font-serif text-lg" style={{ color: PM_JOBS_THEME.heading }}>Job description</h2>
                  <p className="mt-1 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
                    Full description as published by {job.company.name}
                    {job.source_adapter ? ` via ${ADAPTER_LABELS[job.source_adapter] || job.source_adapter}` : ''}.
                  </p>
                  <div className="mt-3 text-sm leading-relaxed" style={{ color: PM_JOBS_THEME.body }}>
                    {job.description_text.split('\n').map((line) => line.trim()).filter(Boolean).map((line, i) => (
                      <p key={i} className="mt-3 first:mt-0">{line}</p>
                    ))}
                  </div>
                </section>
              ) : (
                <p className="mt-5 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                  {job.description_snippet
                    ? <>{job.description_snippet} </>
                    : null}
                  The full description for this posting is on the employer&apos;s own site — the Apply
                  button below takes you straight to it.
                </p>
              )}

              <p className="mt-6 text-sm" style={{ color: PM_JOBS_THEME.body }}>
                Ready to apply? The button below takes you to this posting on the employer&apos;s own
                site — applications always go to the source.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                {!closed && (
                  <a
                    href={job.apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => postBoardEvent({ event_type: 'apply_click', job_public_id: job.public_id })}
                    className="inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ backgroundColor: PM_JOBS_THEME.accent, ['--tw-outline-color']: PM_JOBS_THEME.accent }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = PM_JOBS_THEME.accentHover; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = PM_JOBS_THEME.accent; }}
                  >
                    Apply on the employer&apos;s site <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  aria-pressed={saved}
                  onClick={() => { toggleSavedJobId(job.public_id); setSaved(!saved); postBoardEvent({ event_type: 'save_job', job_public_id: job.public_id }); }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2.5 text-sm font-medium focus-visible:outline-2"
                  style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.heading }}
                >
                  {saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
                  {saved ? 'Saved' : 'Save job'}
                </button>
              </div>
            </article>
            </div>
            <BookRailPromo variant="job" />
          </div>
        )}
      </main>
    </>
  );
}

