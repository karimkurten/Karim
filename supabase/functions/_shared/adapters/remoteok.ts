// RemoteOK adapter — remoteok.com/api (keyless public API).
// Terms carried in the payload itself: link back to the Remote OK job
// URL and name Remote OK as the source. The board complies on both
// counts — applyUrl IS the RemoteOK posting URL, and every card shows
// "via RemoteOK". The feed's first element is that legal notice, not a
// job; jobs are the elements carrying a numeric id + position.
// Salaries in this API are USD per year (RemoteOK's own convention).
// One feed of the latest ~100 remote jobs across all categories; the
// classifier keeps the PM/implementation slice.

import { fetchJson, type FetchFn } from "../http.ts";
import { stripHtml } from "../normalize.ts";
import type { AdapterResult, SalaryInfo, SourcePosting, SourceRow } from "../types.ts";

// deno-lint-ignore no-explicit-any
function salaryFrom(job: any): SalaryInfo | null {
  const min = typeof job?.salary_min === "number" ? job.salary_min : null;
  const max = typeof job?.salary_max === "number" ? job.salary_max : null;
  if (!min && !max) return null; // RemoteOK uses 0 for "not stated"
  return {
    min: min || null,
    max: max || null,
    currency: "USD",
    period: "year",
    raw: null,
  };
}

export async function fetchRemoteOk(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const outcome = await fetchJson("https://remoteok.com/api", etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const items = Array.isArray(outcome.json) ? outcome.json : [];
  const postings: SourcePosting[] = [];
  for (const job of items) {
    if (!job || typeof job.id !== "number" || !job.position || !job.company) continue;
    postings.push({
      sourceJobId: String(job.id),
      title: String(job.position).trim(),
      applyUrl: String(job.url ?? ""), // the RemoteOK posting page (terms: link back)
      snippetText: stripHtml(String(job.description ?? "")),
      // RemoteOK's `description` is the complete description HTML.
      descriptionText: stripHtml(String(job.description ?? "")),
      department: null,
      locationRaw: job.location ? String(job.location) : null,
      city: null,
      region: null,
      country: null, // free text ("Worldwide", "EMEA", ...); pipeline parses
      workplace: "remote", // RemoteOK lists remote jobs only
      employmentType: null,
      salary: salaryFrom(job),
      postedAt: typeof job.date === "string" ? job.date
        : (typeof job.epoch === "number" ? new Date(job.epoch * 1000).toISOString() : null),
      sourceUpdatedAt: null,
      language: null,
      seniorityHint: null,
      remoteEligibleCountries: [],
      companyName: String(job.company).trim(),
      companyWebsite: null,
    });
  }
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

