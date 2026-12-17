import React from 'react';
import { PM_JOBS_THEME, countryName, taxonomyLabel } from '../../lib/pmJobs';

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function CheckboxGroup({ legend, options, selected, onToggle, renderLabel }) {
  if (!options || options.length === 0) return null;
  return (
    <fieldset className="border-t pt-4 mt-4 first:border-t-0 first:pt-0 first:mt-0" style={{ borderColor: PM_JOBS_THEME.border }}>
      <legend className="text-sm font-semibold" style={{ color: PM_JOBS_THEME.heading }}>{legend}</legend>
      <div className="mt-2 space-y-1.5">
        {options.map((opt) => {
          const checked = selected.includes(opt.key);
          const id = `f-${legend.replace(/\W+/g, '-')}-${opt.key}`;
          return (
            <label key={opt.key} htmlFor={id} className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: PM_JOBS_THEME.body }}>
              <input
                id={id}
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(opt.key)}
                className="h-4 w-4 rounded accent-[#2B6CB0] focus-visible:outline-2"
              />
              <span className="flex-1">{renderLabel ? renderLabel(opt) : opt.label || opt.key}</span>
              {typeof opt.count === 'number' && (
                <span className="text-xs" style={{ color: PM_JOBS_THEME.muted }}>{opt.count}</span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Facet options merged with any selected values missing from the facet
 *  list (so an active filter never becomes invisible/uncheckable). */
function withSelected(facetOptions, selected) {
  const opts = [...(facetOptions || [])];
  for (const value of selected) {
    if (!opts.some((o) => o.key === value)) opts.push({ key: value, count: 0 });
  }
  return opts;
}

const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'CHF', 'SGD', 'INR'];
const REMOTE_COUNTRY_OPTIONS = ['CA', 'US', 'GB', 'FR', 'DE', 'NL', 'AU', 'IN', 'BR', 'MX'];

export default function FilterPanel({ filters, facets, taxonomy, onChange }) {
  const set = (patch) => onChange({ ...filters, ...patch, page: 1 });
  const toggle = (key) => (value) => set({ [key]: toggleValue(filters[key], value) });

  const facet = (name) => (facets && facets[name]) || [];

  return (
    <div>
      <CheckboxGroup
        legend="Specialization"
        options={withSelected(facet('specializations'), filters.specializations)}
        selected={filters.specializations}
        onToggle={toggle('specializations')}
        renderLabel={(o) => taxonomyLabel(taxonomy, 'specialization', o.key)}
      />
      <CheckboxGroup
        legend="Industry"
        options={withSelected(facet('industries'), filters.industries)}
        selected={filters.industries}
        onToggle={toggle('industries')}
        renderLabel={(o) => taxonomyLabel(taxonomy, 'industry', o.key)}
      />
      <CheckboxGroup
        legend="Company"
        options={withSelected(facet('companies').map((o) => ({ ...o, key: o.key, label: o.label })), filters.company_slugs)}
        selected={filters.company_slugs}
        onToggle={toggle('company_slugs')}
      />
      <CheckboxGroup
        legend="Country"
        options={withSelected(facet('countries'), filters.countries)}
        selected={filters.countries}
        onToggle={toggle('countries')}
        renderLabel={(o) => countryName(o.key)}
      />
      <CheckboxGroup
        legend="State / Province"
        options={withSelected(facet('regions'), filters.regions)}
        selected={filters.regions}
        onToggle={toggle('regions')}
      />
      <CheckboxGroup
        legend="City"
        options={withSelected(facet('cities'), filters.cities)}
        selected={filters.cities}
        onToggle={toggle('cities')}
      />
      <CheckboxGroup
        legend="Workplace"
        options={withSelected(facet('workplace'), filters.workplace_types)}
        selected={filters.workplace_types}
        onToggle={toggle('workplace_types')}
        renderLabel={(o) => ({ remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site', unknown: 'Not specified' }[o.key] || o.key)}
      />

      <fieldset className="border-t pt-4 mt-4" style={{ borderColor: PM_JOBS_THEME.border }}>
        <legend className="text-sm font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Remote eligibility</legend>
        <label className="mt-2 block text-sm" style={{ color: PM_JOBS_THEME.body }}>
          I can work remotely from
          <select
            value={filters.remote_country}
            onChange={(e) => set({ remote_country: e.target.value })}
            className="mt-1 w-full rounded-lg border px-3 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
            style={{ borderColor: PM_JOBS_THEME.border }}
          >
            <option value="">Any country</option>
            {REMOTE_COUNTRY_OPTIONS.map((code) => (
              <option key={code} value={code}>{countryName(code)}</option>
            ))}
          </select>
        </label>
        <p className="mt-1 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
          Matches only jobs where the employer explicitly states eligibility — never inferred.
        </p>
      </fieldset>

      <fieldset className="border-t pt-4 mt-4" style={{ borderColor: PM_JOBS_THEME.border }}>
        <legend className="text-sm font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Salary</legend>
        <label className="mt-2 block text-sm" style={{ color: PM_JOBS_THEME.body }}>
          Currency
          <select
            value={filters.salary_currency}
            onChange={(e) => set({ salary_currency: e.target.value })}
            className="mt-1 w-full rounded-lg border px-3 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
            style={{ borderColor: PM_JOBS_THEME.border }}
          >
            <option value="">Any currency</option>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="block text-sm" style={{ color: PM_JOBS_THEME.body }}>
            Min
            <input
              type="number" min="0" inputMode="numeric"
              value={filters.salary_min}
              onChange={(e) => set({ salary_min: e.target.value })}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
              style={{ borderColor: PM_JOBS_THEME.border }}
              placeholder="0"
            />
          </label>
          <label className="block text-sm" style={{ color: PM_JOBS_THEME.body }}>
            Max
            <input
              type="number" min="0" inputMode="numeric"
              value={filters.salary_max}
              onChange={(e) => set({ salary_max: e.target.value })}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
              style={{ borderColor: PM_JOBS_THEME.border }}
              placeholder="Any"
            />
          </label>
        </div>
        <p className="mt-1 text-xs" style={{ color: PM_JOBS_THEME.muted }}>
          Compares only within the chosen currency, and only against jobs with published salaries.
        </p>
      </fieldset>

      <CheckboxGroup
        legend="Seniority"
        options={withSelected(facet('seniority'), filters.seniority)}
        selected={filters.seniority}
        onToggle={toggle('seniority')}
        renderLabel={(o) => ({ entry: 'Entry level', mid: 'Mid level', senior: 'Senior', lead: 'Lead', principal: 'Principal', director: 'Director', vp: 'VP', executive: 'Executive' }[o.key] || o.key)}
      />
      <CheckboxGroup
        legend="Employment type"
        options={withSelected(facet('employment'), filters.employment_types)}
        selected={filters.employment_types}
        onToggle={toggle('employment_types')}
        renderLabel={(o) => ({ full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract', temporary: 'Temporary', internship: 'Internship', freelance: 'Freelance' }[o.key] || o.key)}
      />
      <CheckboxGroup
        legend="Technology"
        options={withSelected(facet('technologies'), filters.technologies)}
        selected={filters.technologies}
        onToggle={toggle('technologies')}
        renderLabel={(o) => taxonomyLabel(taxonomy, 'technology', o.key)}
      />
      <CheckboxGroup
        legend="Language required"
        options={[{ key: 'en', label: 'English' }, { key: 'fr', label: 'French' }]}
        selected={filters.languages}
        onToggle={toggle('languages')}
      />

      <fieldset className="border-t pt-4 mt-4" style={{ borderColor: PM_JOBS_THEME.border }}>
        <legend className="text-sm font-semibold" style={{ color: PM_JOBS_THEME.heading }}>Date posted</legend>
        <label className="mt-2 block text-sm" style={{ color: PM_JOBS_THEME.body }}>
          <span className="sr-only">Posted within</span>
          <select
            value={filters.posted_days}
            onChange={(e) => set({ posted_days: e.target.value })}
            className="w-full rounded-lg border px-3 py-2 text-sm bg-white dark:bg-slate-900 focus-visible:outline-2"
            style={{ borderColor: PM_JOBS_THEME.border }}
          >
            <option value="">Any time</option>
            <option value="1">Last 24 hours</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </label>
        <label className="mt-3 flex items-center gap-2 text-sm cursor-pointer" style={{ color: PM_JOBS_THEME.body }}>
          <input
            type="checkbox"
            checked={filters.is_new}
            onChange={(e) => set({ is_new: e.target.checked })}
            className="h-4 w-4 rounded accent-[#2B6CB0]"
          />
          Newly added (last 72 hours)
        </label>
      </fieldset>
    </div>
  );
}
