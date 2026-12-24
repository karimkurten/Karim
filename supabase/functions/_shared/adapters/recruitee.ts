// Recruitee adapter — {token}.recruitee.com/api/offers/ (keyless; the
// public API Recruitee provides for careers-site embedding). One call
// returns every live offer with description, structured location and
// explicit remote/hybrid/on-site flags.

import { fetchJson, type FetchFn } from "../http.ts";
import { mapEmployment, mapInterval, stripHtml } from "../normalize.ts";
import type { AdapterResult, SalaryInfo, SourcePosting, SourceRow, WorkplaceType } from "../types.ts";

// deno-lint-ignore no-explicit-any
function salaryFrom(offer: any): SalaryInfo | null {
  const s = offer?.salary;
  if (!s || typeof s !== "object") return null;
  const min = typeof s.min === "number" ? s.min : null;
  const max = typeof s.max === "number" ? s.max : null;
  if (min === null && max === null) return null;
  return {
    min,
    max,
    currency: typeof s.currency === "string" ? s.currency : null,
    period: mapInterval(typeof s.period === "string" ? s.period : null),
    raw: null,
  };
}

// Recruitee timestamps arrive as "2026-12-15 10:49:36 UTC".
function toIso(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  const t = raw.trim().replace(" UTC", "Z").replace(" ", "T");
  return Number.isNaN(Date.parse(t)) ? null : t;
}

export async function fetchRecruitee(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  const url = `https://${encodeURIComponent(source.board_token)}.recruitee.com/api/offers/`;
  const outcome = await fetchJson(url, etag, fetchFn);
  if (outcome.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: null };
  }
  const offers = Array.isArray(outcome.json?.offers) ? outcome.json.offers : [];
  // deno-lint-ignore no-explicit-any
  const postings: SourcePosting[] = offers.map((offer: any): SourcePosting => {
    let workplace: WorkplaceType = "unknown";
    if (offer?.remote === true) workplace = "remote";
    else if (offer?.hybrid === true) workplace = "hybrid";
    else if (offer?.on_site === true) workplace = "onsite";
    // description + requirements together are the complete posting text.
    const fullText = stripHtml(
      [offer?.description, offer?.requirements].filter(Boolean).join("\n"),
    );
    return {
      sourceJobId: String(offer?.id ?? ""),
      title: String(offer?.title ?? "").trim(),
      applyUrl: String(offer?.careers_url ?? ""),
      snippetText: fullText,
      descriptionText: fullText,
      department: offer?.department ? String(offer.department) : null,
      locationRaw: offer?.location ? String(offer.location) : null,
      city: offer?.city ? String(offer.city) : null,
      region: offer?.state_name ? String(offer.state_name) : null,
      country: offer?.country_code ? String(offer.country_code).toUpperCase() : null,
      workplace,
      employmentType: mapEmployment(
        typeof offer?.employment_type_code === "string" ? offer.employment_type_code : null,
      ),
      salary: salaryFrom(offer),
      postedAt: toIso(offer?.published_at) ?? toIso(offer?.created_at),
      sourceUpdatedAt: toIso(offer?.updated_at),
      language: null,
      seniorityHint: null,
      remoteEligibleCountries: [],
    };
  });
  return { httpStatus: outcome.status, notModified: false, etag: outcome.etag, postings, seenIds: null };
}

