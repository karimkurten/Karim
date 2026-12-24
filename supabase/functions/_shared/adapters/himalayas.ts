// Himalayas adapter — himalayas.app/jobs/api (keyless public API with
// documented search + pagination; applicationLink already carries
// ?utm_source=api attribution, and cards show "via Himalayas").
// There is no single full feed worth mirroring, so the adapter runs
// Himalayas' own search for the board's core role phrases and unions
// the results (dedupe by guid). Jobs that fall out of the search
// window age out through the normal two-miss expiry.

import { fetchJson, type FetchFn } from "../http.ts";
import { mapEmployment, mapInterval, stripHtml, toCountryCode } from "../normalize.ts";
import type {
  AdapterResult,
  SalaryInfo,
  Seniority,
  SourcePosting,
  SourceRow,
} from "../types.ts";

const QUERIES = [
  "project manager",
  "program manager",
  "implementation",
  "scrum master",
  "delivery manager",
];
const PAGES_PER_QUERY = 5; // 20 results per page
const MAX_POSTINGS = 600;

// deno-lint-ignore no-explicit-any
function salaryFrom(job: any): SalaryInfo | null {
  const min = typeof job?.minSalary === "number" && job.minSalary > 0 ? job.minSalary : null;
  const max = typeof job?.maxSalary === "number" && job.maxSalary > 0 ? job.maxSalary : null;
  if (min === null && max === null) return null;
  return {
    min,
    max,
    currency: typeof job?.currency === "string" ? job.currency : null,
    period: mapInterval(typeof job?.salaryPeriod === "string" ? job.salaryPeriod : null),
    raw: null,
  };
}

function seniorityFrom(values: unknown): Seniority | null {
  if (!Array.isArray(values)) return null;
  for (const v of values) {
    const s = String(v).toLowerCase();
    if (s.includes("executive")) return "executive";
    if (s.includes("vp") || s.includes("vice president")) return "vp";
    if (s.includes("director")) return "director";
    if (s.includes("principal")) return "principal";
    if (s.includes("lead")) return "lead";
    if (s.includes("senior")) return "senior";
    if (s.includes("junior") || s.includes("entry")) return "entry";
    if (s.includes("mid")) return "mid";
  }
  return null;
}

export async function fetchHimalayas(
  source: SourceRow,
  _etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  // Search responses are query-shaped; ETag caching does not apply.
  const byGuid = new Map<string, SourcePosting>();
  for (const q of QUERIES) {
    for (let page = 1; page <= PAGES_PER_QUERY; page++) {
      const url = `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&page=${page}`;
      const outcome = await fetchJson(url, null, fetchFn);
      const jobs = Array.isArray(outcome.json?.jobs) ? outcome.json.jobs : [];
      if (jobs.length === 0) break;
      for (const job of jobs) {
        const guid = String(job?.guid ?? job?.applicationLink ?? "");
        if (!guid || byGuid.has(guid)) continue;
        const restrictions = Array.isArray(job?.locationRestrictions)
          ? job.locationRestrictions.map((r: unknown) => String(r))
          : [];
        const eligible = restrictions
          .map((r) => toCountryCode(r))
          .filter((c): c is string => typeof c === "string");
        const posting: SourcePosting = {
          sourceJobId: guid,
          title: String(job?.title ?? "").trim(),
          applyUrl: String(job?.applicationLink ?? ""),
          snippetText: String(job?.excerpt ?? "") || stripHtml(String(job?.description ?? "")),
          // The search payload also carries the FULL description HTML
          // (measured 2026-12-24: excerpts run ~100 chars, descriptions
          // ~4k) — the detail view uses it; the snippet keeps the
          // excerpt so card/search behaviour is unchanged.
          descriptionText: stripHtml(String(job?.description ?? "")) || String(job?.excerpt ?? ""),
          department: null,
          locationRaw: restrictions.length > 0 ? restrictions.join(", ") : null,
          city: null,
          region: null,
          country: restrictions.length === 1 ? restrictions[0] : null,
          workplace: "remote", // Himalayas lists remote jobs only
          employmentType: mapEmployment(
            typeof job?.employmentType === "string" ? job.employmentType : null,
          ),
          salary: salaryFrom(job),
          postedAt: typeof job?.pubDate === "number"
            ? new Date(job.pubDate * 1000).toISOString()
            : null,
          sourceUpdatedAt: null,
          language: null,
          seniorityHint: seniorityFrom(job?.seniority),
          remoteEligibleCountries: eligible,
          companyName: job?.companyName ? String(job.companyName).trim() : null,
          companyWebsite: null,
        };
        byGuid.set(guid, posting);
        if (byGuid.size >= MAX_POSTINGS) break;
      }
      if (jobs.length < 20 || byGuid.size >= MAX_POSTINGS) break;
    }
    if (byGuid.size >= MAX_POSTINGS) break;
  }
  return {
    httpStatus: 200,
    notModified: false,
    etag: null,
    postings: [...byGuid.values()],
    seenIds: null,
  };
}

