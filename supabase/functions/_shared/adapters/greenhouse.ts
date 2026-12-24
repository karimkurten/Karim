// Greenhouse adapter — boards-api.greenhouse.io (keyless, verified live).
// Envelope { jobs: [...], meta: { total } }; one call returns the board.
// content=true is required for descriptions AND departments/offices.
// `content` is entity-escaped HTML. Location is free text only
// ({ name: "San Francisco, CA" }) — the pipeline parses it. Salary exists
// only inside board-specific `metadata` currency_range entries (strings).

import { fetchJson, type FetchFn } from "../http.ts";
import { stripHtml, unescapeHtml } from "../normalize.ts";
import type { AdapterResult, SalaryInfo, SourcePosting, SourceRow } from "../types.ts";

// deno-lint-ignore no-explicit-any
function salaryFromMetadata(job: any): SalaryInfo | null {
  const meta = Array.isArray(job?.metadata) ? job.metadata : [];
  for (const entry of meta) {
    if (entry?.value_type === "currency_range" && entry?.value) {
      const min = entry.value.min_value != null ? Number(entry.value.min_value) : null;
      const max = entry.value.max_value != null ? Number(entry.value.max_value) : null;
      if (min !== null || max !== null) {
        return {
          min: Number.isFinite(min) ? min : null,
          max: Number.isFinite(max) ? max : null,
          currency: typeof entry.value.unit === "string" ? entry.value.unit : null,
          period: null, // the range carries no period; never guessed
          raw: null,
        };
      }
    }
  }
  return null;
}

export async function fetchGreenhouse(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(source.board_token)}/jobs?content=true`;
  const outcome = await fetchJson(url, etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const jobs = Array.isArray(outcome.json?.jobs) ? outcome.json.jobs : [];
  // deno-lint-ignore no-explicit-any
  const postings: SourcePosting[] = jobs.map((job: any): SourcePosting => {
    const departments = Array.isArray(job?.departments) ? job.departments : [];
    // `content` (with content=true) is the FULL description HTML.
    const fullText = stripHtml(unescapeHtml(String(job.content ?? "")));
    return {
      sourceJobId: String(job.id),
      title: String(job.title ?? "").trim(),
      applyUrl: String(job.absolute_url ?? ""),
      snippetText: fullText,
      descriptionText: fullText,
      department: departments.length > 0 ? String(departments[0].name ?? "") || null : null,
      locationRaw: job?.location?.name ? String(job.location.name) : null,
      city: null,
      region: null,
      country: null, // free text only; pipeline parses locationRaw
      workplace: "unknown",
      employmentType: null, // Greenhouse exposes no reliable employment field
      salary: salaryFromMetadata(job),
      postedAt: job?.first_published ?? null,
      sourceUpdatedAt: job?.updated_at ?? null,
      language: typeof job?.language === "string" ? job.language : null,
      seniorityHint: null,
      remoteEligibleCountries: [], // never stated by this source
    };
  });
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

