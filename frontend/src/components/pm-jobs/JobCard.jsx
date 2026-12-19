import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, ExternalLink, MapPin, Building2 } from 'lucide-react';
import {
  ADAPTER_LABELS,
  EMPLOYMENT_LABELS,
  PM_JOBS_THEME,
  SENIORITY_LABELS,
  WORKPLACE_LABELS,
  countryName,
  formatDate,
  formatSalary,
  taxonomyLabel,
} from '../../lib/pmJobs';

const focusRing = {
  outline: 'none',
};

/**
 * Summary card — the board's unit of display. Shows only source-published
 * facts; missing data is omitted, never invented. Apply routes directly
 * to the employer's original posting.
 */
export default function JobCard({ job, taxonomy, isSaved, onToggleSave, onApplyClick, onView }) {
  const salary = formatSalary(job);
  const locationBits = [job.location_city, job.location_region, job.location_country ? countryName(job.location_country) : null]
    .filter(Boolean);
  const posted = formatDate(job.posted_at);
  const discovered = formatDate(job.discovered_at);
  const specs = (job.specializations || []).slice(0, 3);
  const techs = (job.technologies || []).slice(0, 3);
  // Brief plain-text excerpt from the source posting (the board API cuts
  // it to <= 320 chars at a word boundary). Rendered as text only, never
  // HTML; the block is omitted entirely when the source carried none.
  const snippet = typeof job.description_snippet === 'string'
    ? job.description_snippet.trim()
    : '';

  return (
    <article
      className="rounded-xl border bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm hover:shadow-md hover:-translate-y-px transition duration-200"
      style={{ borderColor: PM_JOBS_THEME.border }}
      aria-label={`${job.title} at ${job.company.name}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-lg leading-snug" style={{ color: PM_JOBS_THEME.heading }}>
            <Link
              to={`/pm-jobs/job/${job.public_id}`}
              onClick={onView}
              className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ ['--tw-outline-color']: PM_JOBS_THEME.teal }}
            >
              {job.title}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm" style={{ color: PM_JOBS_THEME.body }}>
            <Building2 size={14} aria-hidden="true" />
            <span className="font-medium">{job.company.name}</span>
            {job.department ? <span className="text-slate-400">· {job.department}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {job.is_new && (
            <span
              className="rounded-full px-2 py-0.5 text-xs font-semibold"
              style={{ backgroundColor: PM_JOBS_THEME.teal, color: PM_JOBS_THEME.navy }}
            >
              New
            </span>
          )}
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={isSaved}
            aria-label={isSaved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
            title={isSaved ? 'Saved' : 'Save job'}
            className="rounded-md p-1.5 text-slate-500 hover:text-[#2B6CB0] focus-visible:outline-2"
            style={focusRing}
          >
            {isSaved ? <BookmarkCheck size={18} aria-hidden="true" /> : <Bookmark size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" style={{ color: PM_JOBS_THEME.body }}>
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={14} aria-hidden="true" />
          {locationBits.length ? locationBits.join(', ') : (job.location_raw || 'Location not specified')}
        </span>
        <span className="rounded bg-[#F0F4F8] dark:bg-slate-800 px-2 py-0.5 text-xs font-medium">
          {WORKPLACE_LABELS[job.workplace_type] || job.workplace_type}
        </span>
        {job.employment_type && <span className="text-xs">{EMPLOYMENT_LABELS[job.employment_type] || job.employment_type}</span>}
        {job.seniority && <span className="text-xs">{SENIORITY_LABELS[job.seniority] || job.seniority}</span>}
      </div>

      {job.workplace_type === 'remote' && job.remote_eligible_countries && job.remote_eligible_countries.length > 0 && (
        <p className="mt-2 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
          Remote work permitted from: {job.remote_eligible_countries.map(countryName).join(', ')}
          {' '}(as stated by the employer)
        </p>
      )}

      {salary && (
        <p className="mt-2 text-sm font-semibold" style={{ color: PM_JOBS_THEME.heading }}>
          {salary}
          <span className="ml-2 text-xs font-normal" style={{ color: PM_JOBS_THEME.muted }}>as published by the employer</span>
        </p>
      )}

      {(specs.length > 0 || techs.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {specs.map((key) => (
            <span key={`s-${key}`} className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.body }}>
              {taxonomyLabel(taxonomy, 'specialization', key)}
            </span>
          ))}
          {techs.map((key) => (
            <span key={`t-${key}`} className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: PM_JOBS_THEME.border, color: PM_JOBS_THEME.body }}>
              {taxonomyLabel(taxonomy, 'technology', key)}
            </span>
          ))}
        </div>
      )}

      {snippet && (
        <p
          className="mt-3 text-sm leading-relaxed line-clamp-3"
          style={{ color: PM_JOBS_THEME.body }}
        >
          {snippet}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs" style={{ color: PM_JOBS_THEME.muted }}>
          {posted ? <>Posted {posted}</> : <>Posting date not specified</>}
          {discovered ? <> · Found by the board {discovered}</> : null}
          {job.source_adapter ? <> · via {ADAPTER_LABELS[job.source_adapter] || job.source_adapter}</> : null}
        </p>
        <a
          href={job.apply_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onApplyClick}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ backgroundColor: PM_JOBS_THEME.accent, ['--tw-outline-color']: PM_JOBS_THEME.teal }}
          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = PM_JOBS_THEME.teal; e.currentTarget.style.color = PM_JOBS_THEME.navy; }}
          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = PM_JOBS_THEME.accent; e.currentTarget.style.color = '#fff'; }}
        >
          Apply
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
