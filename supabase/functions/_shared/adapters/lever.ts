// Lever adapter — api.lever.co/v0/postings/{token}?mode=json (keyless,
// verified live). Bare top-level array, no pagination. Title is `text`;
// the only date is `createdAt` in epoch MILLISECONDS; salaryRange is
// board-optional (present on some boards, absent on others).

import { fetchJson, type FetchFn } from "../http.ts";
import { mapEmployment, mapInterval } from "../normalize.ts";
import type { AdapterResult, SalaryInfo, SourcePosting, SourceRow, WorkplaceType } from "../types.ts";

// deno-lint-ignore no-explicit-any
function salaryFrom(job: any): SalaryInfo | null {
  const r = job?.salaryRange;
  if (!r || (r.min == null && r.max == null)) return null;
  return {
    min: typeof r.min === "number" ? r.min : null,
    max: typeof r.max === "number" ? r.max : null,
    currency: typeof r.currency === "string" ? r.currency : null,
    period: mapInterval(typeof r.interval === "string" ? r.interval : null),
    raw: null,
  };
}

function workplaceFrom(raw: unknown): WorkplaceType {
  if (typeof raw !== "string") return "unknown";
  const v = raw.toLowerCase();
  if (v === "remote" || v === "hybrid" || v === "onsite") return v;
  return "unknown";
}

export async function fetchLever(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(source.board_token)}?mode=json`;
  const outcome = await fetchJson(url, etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const jobs = Array.isArray(outcome.json) ? outcome.json : [];
  // deno-lint-ignore no-explicit-any
  const postings: SourcePosting[] = jobs.map((job: any): SourcePosting => {
    const cats = job?.categories ?? {};
    return {
      sourceJobId: String(job.id),
      title: String(job.text ?? "").trim(),
      applyUrl: String(job.applyUrl ?? job.hostedUrl ?? ""),
      snippetText: String(job.descriptionPlain ?? ""),
      // Lever's descriptionPlain is the complete plain-text description.
      descriptionText: String(job.descriptionPlain ?? ""),
      department: (cats.department ?? cats.team) ? String(cats.department ?? cats.team) : null,
      locationRaw: cats.location ? String(cats.location) : null,
      city: null,
      region: null,
      country: typeof job?.country === "string" ? job.country : null,
      workplace: workplaceFrom(job?.workplaceType),
      employmentType: mapEmployment(typeof cats.commitment === "string" ? cats.commitment : null),
      salary: salaryFrom(job),
      postedAt: typeof job?.createdAt === "number"
        ? new Date(job.createdAt).toISOString()
        : null,
      sourceUpdatedAt: null, // Lever exposes no updated-at
      language: null,
      seniorityHint: null,
      remoteEligibleCountries: [],
    };
  });
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

