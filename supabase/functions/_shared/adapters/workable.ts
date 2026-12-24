// Workable adapter — apply.workable.com widget API (keyless; the public
// embedding API Workable provides for careers pages). ?details=true
// carries the description and structured location. `url` is the public
// posting page; `application_url` is the apply form behind it — the
// board's search-and-route model links to the posting page.

import { fetchJson, type FetchFn } from "../http.ts";
import { mapEmployment, stripHtml } from "../normalize.ts";
import type { AdapterResult, SourcePosting, SourceRow, WorkplaceType } from "../types.ts";

export async function fetchWorkable(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const url = `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(source.board_token)}?details=true`;
  const outcome = await fetchJson(url, etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const jobs = Array.isArray(outcome.json?.jobs) ? outcome.json.jobs : [];
  // deno-lint-ignore no-explicit-any
  const postings: SourcePosting[] = jobs.map((job: any): SourcePosting => {
    // With details=true, `description` is the full description HTML.
    const fullText = stripHtml(String(job?.description ?? ""));
    const locs = Array.isArray(job?.locations) ? job.locations : [];
    const loc0 = locs[0] ?? {};
    const city = job?.city ?? loc0?.city ?? null;
    const region = job?.state ?? loc0?.region ?? null;
    const country = job?.country ?? loc0?.country ?? null;
    const locationRaw = [city, region, country].filter(Boolean).join(", ") || null;
    let workplace: WorkplaceType = "unknown";
    if (typeof job?.workplace === "string") {
      const w = job.workplace.toLowerCase();
      if (w === "remote" || w === "hybrid" || w === "onsite") workplace = w;
    } else if (job?.telecommuting === true) {
      workplace = "remote"; // Workable's own flag for remote-eligible jobs
    }
    return {
      sourceJobId: String(job?.shortcode ?? job?.code ?? job?.id ?? ""),
      title: String(job?.title ?? "").trim(),
      applyUrl: String(job?.url ?? ""),
      snippetText: fullText,
      descriptionText: fullText,
      department: job?.department ? String(job.department) : null,
      locationRaw,
      city: city ? String(city) : null,
      region: region ? String(region) : null,
      country: country ? String(country) : null, // full name; pipeline maps
      workplace,
      employmentType: mapEmployment(
        typeof job?.employment_type === "string" ? job.employment_type : null,
      ),
      salary: null, // the widget API exposes no structured salary
      postedAt: typeof job?.published_on === "string" ? job.published_on
        : (typeof job?.created_at === "string" ? job.created_at : null),
      sourceUpdatedAt: null,
      language: null,
      seniorityHint: null,
      remoteEligibleCountries: [],
    };
  });
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

