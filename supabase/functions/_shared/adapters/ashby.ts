// Ashby adapter — api.ashbyhq.com/posting-api/job-board/{board}
// (keyless, verified live). Envelope { jobs: [...], apiVersion: 1 }.
// Best structured compensation of the four ATSs (with
// includeCompensation=true) — but the compensation object is an empty
// shell when the employer does not disclose. workplaceType / isRemote
// are null on many jobs: null means unknown, never "onsite".

import { fetchJson, type FetchFn } from "../http.ts";
import { mapEmployment, mapInterval } from "../normalize.ts";
import type { AdapterResult, SalaryInfo, SourcePosting, SourceRow, WorkplaceType } from "../types.ts";

// deno-lint-ignore no-explicit-any
function salaryFrom(job: any): SalaryInfo | null {
  const comp = job?.compensation;
  if (!comp || !Array.isArray(comp.summaryComponents)) return null;
  const salary = comp.summaryComponents.find(
    // deno-lint-ignore no-explicit-any
    (c: any) => c?.compensationType === "Salary" && (c.minValue != null || c.maxValue != null),
  );
  if (!salary) return null;
  return {
    min: typeof salary.minValue === "number" ? salary.minValue : null,
    max: typeof salary.maxValue === "number" ? salary.maxValue : null,
    currency: typeof salary.currencyCode === "string" ? salary.currencyCode : null,
    period: mapInterval(typeof salary.interval === "string" ? salary.interval : null),
    raw: typeof comp.compensationTierSummary === "string" ? comp.compensationTierSummary : null,
  };
}

function workplaceFrom(job: { workplaceType?: unknown; isRemote?: unknown }): WorkplaceType {
  if (typeof job?.workplaceType === "string") {
    const v = job.workplaceType.toLowerCase();
    if (v === "remote" || v === "hybrid" || v === "onsite") return v;
  }
  if (job?.isRemote === true) return "remote";
  return "unknown";
}

export async function fetchAshby(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(source.board_token)}?includeCompensation=true`;
  const outcome = await fetchJson(url, etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const jobs = Array.isArray(outcome.json?.jobs) ? outcome.json.jobs : [];
  // deno-lint-ignore no-explicit-any
  const postings: SourcePosting[] = jobs.map((job: any): SourcePosting => {
    const addr = job?.address?.postalAddress ?? {};
    return {
      sourceJobId: String(job.id),
      title: String(job.title ?? "").trim(),
      applyUrl: String(job.applyUrl ?? job.jobUrl ?? ""),
      snippetText: String(job.descriptionPlain ?? ""),
      // Ashby's descriptionPlain is the complete plain-text description.
      descriptionText: String(job.descriptionPlain ?? ""),
      department: job?.department ? String(job.department) : (job?.team ? String(job.team) : null),
      locationRaw: job?.location ? String(job.location) : null,
      city: addr.addressLocality ? String(addr.addressLocality) : null,
      region: addr.addressRegion ? String(addr.addressRegion) : null,
      country: addr.addressCountry ? String(addr.addressCountry) : null, // full name; pipeline maps
      workplace: workplaceFrom(job ?? {}),
      employmentType: mapEmployment(typeof job?.employmentType === "string" ? job.employmentType : null),
      salary: salaryFrom(job),
      postedAt: job?.publishedAt ?? null,
      sourceUpdatedAt: null, // Ashby exposes no updated-at
      language: null,
      seniorityHint: null,
      remoteEligibleCountries: [],
    };
  });
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

