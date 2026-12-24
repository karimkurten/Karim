// SmartRecruiters adapter — api.smartrecruiters.com/v1 (keyless list,
// verified live). The LIST is a stub: no description, no posting/apply
// URL (only an API self-link in `ref`). The DETAIL endpoint adds
// postingUrl/applyUrl and the jobAd sections — but drops `department`,
// so list and detail are merged, never replaced.
//
// Cost discipline: details are fetched ONLY for postings whose title
// classifies in-scope (a small minority of any board). Expiry still
// works off the full list via `seenIds`.
//
// Concurrency (added in the source-expansion round): the largest
// boards run to ~5,000 list items (50 pages) plus hundreds of in-scope
// details. Fetched strictly sequentially, that outlived the Edge
// Function wall clock and the run died mid-walk. List pages after the
// first and the detail fetches now run in small concurrent chunks —
// same data, same merge, same seenIds; only the order of network
// waits changes.

import { fetchJson, type FetchFn } from "../http.ts";
import { classifyPosting, mapEmployment, parseSalaryText, stripHtml } from "../normalize.ts";
import type {
  AdapterResult,
  Seniority,
  SourcePosting,
  SourceRow,
  TaxonomyTerm,
  WorkplaceType,
} from "../types.ts";

const PAGE_SIZE = 100;
const MAX_PAGES = 50; // hard stop: 5,000 postings per board
const PAGE_CHUNK = 6; // concurrent list pages after page 0
const DETAIL_CHUNK = 8; // concurrent detail fetches

// deno-lint-ignore no-explicit-any
function seniorityHintFrom(item: any): Seniority | null {
  const id = String(item?.experienceLevel?.id ?? "").toLowerCase();
  if (id.includes("director")) return "director";
  if (id.includes("executive") || id.includes("vp")) return "vp";
  if (id.includes("senior")) return "senior";
  if (id.includes("lead")) return "lead";
  if (id.includes("entry") || id.includes("student")) return "entry";
  if (id.includes("mid")) return "mid";
  return null;
}

// deno-lint-ignore no-explicit-any
function workplaceFrom(item: any): WorkplaceType {
  if (item?.location?.remote === true) return "remote";
  if (item?.location?.hybrid === true) return "hybrid";
  // Both flags are explicit source fields; neither set = the source's own
  // classification of the posting as on-site.
  if (item?.location && (item.location.remote === false || item.location.hybrid === false)) {
    return "onsite";
  }
  return "unknown";
}

export async function fetchSmartRecruiters(
  source: SourceRow,
  etag: string | null,
  fetchFn: FetchFn = fetch,
  taxonomy: TaxonomyTerm[] = [],
): Promise<AdapterResult> {
  const base = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(source.board_token)}/postings`;

  // Page 0 carries the conditional request and the total.
  const first = await fetchJson(`${base}?limit=${PAGE_SIZE}&offset=0`, etag, fetchFn);
  if (first.status === 304) {
    return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: [] };
  }
  const firstEtag = first.etag;
  // deno-lint-ignore no-explicit-any
  const items: any[] = Array.isArray(first.json?.content) ? [...first.json.content] : [];
  const total = typeof first.json?.totalFound === "number"
    ? first.json.totalFound
    : items.length;
  const pageCount = Math.min(Math.ceil(total / PAGE_SIZE), MAX_PAGES);

  // Remaining pages in concurrent chunks (no etag beyond page 0).
  for (let start = 1; start < pageCount; start += PAGE_CHUNK) {
    const ends = Math.min(start + PAGE_CHUNK, pageCount);
    const pages = await Promise.all(
      Array.from({ length: ends - start }, (_, k) =>
        fetchJson(`${base}?limit=${PAGE_SIZE}&offset=${(start + k) * PAGE_SIZE}`, null, fetchFn)),
    );
    for (const page of pages) {
      const content = Array.isArray(page.json?.content) ? page.json.content : [];
      items.push(...content);
    }
    if (items.length >= total) break;
  }

  const seenIds: string[] = [];
  const inScope: SourcePosting[] = [];
  for (const item of items) {
    const id = String(item.id);
    seenIds.push(id);
    const loc = item?.location ?? {};
    const partial: SourcePosting = {
      sourceJobId: id,
      title: String(item?.name ?? "").trim(),
      applyUrl: "", // detail only — filled below for in-scope postings
      snippetText: "",
      descriptionText: "", // detail only — filled below for in-scope postings
      department: item?.department?.label ? String(item.department.label) : null,
      locationRaw: loc.fullLocation ? String(loc.fullLocation) : null,
      city: loc.city ? String(loc.city) : null,
      region: loc.region ? String(loc.region) : null,
      country: loc.country ? String(loc.country).toUpperCase() : null,
      workplace: workplaceFrom(item),
      employmentType: mapEmployment(
        item?.typeOfEmployment?.label ? String(item.typeOfEmployment.label) : null,
      ),
      salary: null,
      postedAt: item?.releasedDate ?? null,
      sourceUpdatedAt: null,
      language: item?.language?.code ? String(item.language.code) : null,
      seniorityHint: seniorityHintFrom(item),
      remoteEligibleCountries: [],
    };

    // Detail fetch only when the title classifies in-scope.
    const probe = classifyPosting(partial, { taxonomy, companyIndustries: [] });
    if (probe.specializations.length === 0) continue;
    inScope.push(partial);
  }

  // Details in concurrent chunks; results land in original list order.
  const postings: SourcePosting[] = new Array(inScope.length);
  for (let start = 0; start < inScope.length; start += DETAIL_CHUNK) {
    const chunk = inScope.slice(start, start + DETAIL_CHUNK);
    await Promise.all(chunk.map(async (partial, k) => {
      const detail = await fetchJson(
        `${base}/${encodeURIComponent(partial.sourceJobId)}`, null, fetchFn);
      // deno-lint-ignore no-explicit-any
      const d: any = detail.json ?? {};
      const sections = d?.jobAd?.sections ?? {};
      const descText = stripHtml(
        [sections.jobDescription?.text, sections.qualifications?.text]
          .filter(Boolean).join("\n"),
      );
      const additional = stripHtml(sections.additionalInformation?.text ?? "");
      partial.snippetText = descText || additional;
      // The detail view shows the complete job ad: description +
      // qualifications + additional information, in the employer's
      // own section order.
      partial.descriptionText = [descText, additional].filter(Boolean).join("\n");
      partial.applyUrl = String(d.applyUrl ?? d.postingUrl ?? "");
      // Salary exists only as prose in additionalInformation — parse it
      // there, never from the description body.
      partial.salary = parseSalaryText(additional);
      postings[start + k] = partial;
    }));
  }

  return { httpStatus: 200, notModified: false, etag: firstEtag, postings, seenIds };
}

