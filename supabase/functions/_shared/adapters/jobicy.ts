// Jobicy adapter — jobicy.com/api/v2 (keyless public API, documented
// for third-party job boards with attribution; cards show
// "via Jobicy"). We pull the Project & Program Management industry
// feed — Jobicy's own PM slice — and let the board classifier apply
// the taxonomy on top. applyUrl is the Jobicy posting page, which is
// where Jobicy's model routes applicants onward to the employer.

import { fetchJson, type FetchFn } from "../http.ts";
import { mapEmployment, normaliseText, seniorityFromTitle, stripHtml } from "../normalize.ts";
import type { AdapterResult, SourcePosting, SourceRow } from "../types.ts";

export async function fetchJobicy(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const url = "https://jobicy.com/api/v2/remote-jobs?count=100&industry=project-management";
  const outcome = await fetchJson(url, etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const jobs = Array.isArray(outcome.json?.jobs) ? outcome.json.jobs : [];
  // deno-lint-ignore no-explicit-any
  const postings: SourcePosting[] = jobs.map((job: any): SourcePosting => {
    const types = Array.isArray(job?.jobType) ? job.jobType : [];
    return {
      sourceJobId: String(job?.id ?? ""),
      title: String(job?.jobTitle ?? "").trim(),
      applyUrl: String(job?.url ?? ""),
      snippetText: stripHtml(String(job?.jobDescription ?? "")) || String(job?.jobExcerpt ?? ""),
      // jobDescription is Jobicy's complete description HTML.
      descriptionText: stripHtml(String(job?.jobDescription ?? "")) || String(job?.jobExcerpt ?? ""),
      department: null,
      locationRaw: job?.jobGeo ? String(job.jobGeo) : null,
      city: null,
      region: null,
      country: null, // jobGeo is a place name; pipeline parses it
      workplace: "remote", // Jobicy lists remote jobs only
      employmentType: mapEmployment(types.length > 0 ? String(types[0]) : null),
      salary: null, // the v2 payload carries no structured salary
      postedAt: typeof job?.pubDate === "string" ? job.pubDate : null,
      sourceUpdatedAt: null,
      language: null,
      seniorityHint: typeof job?.jobLevel === "string"
        ? seniorityFromTitle(normaliseText(job.jobLevel))
        : null,
      remoteEligibleCountries: [],
      companyName: job?.companyName ? String(job.companyName).trim() : null,
      companyWebsite: null,
    };
  });
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

