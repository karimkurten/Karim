// SmartRecruiters adapter — api.smartrecruiters.com/v1 (keyless list,
// verified live). The LIST is a stub: no description, no posting/apply
// URL (only an API self-link in `ref`). The DETAIL endpoint adds
// postingUrl/applyUrl and the jobAd sections — but drops `department`,
// so list and detail are merged, never replaced.
//
// Cost discipline: details are fetched ONLY for postings whose title
// classifies in-scope (a small minority of any board). Expiry still
// works off the full list via `seenIds`.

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
  const seenIds: string[] = [];
  // deno-lint-ignore no-explicit-any
  const items: any[] = [];
  let total = Number.POSITIVE_INFINITY;
  let offset = 0;
  let firstEtag: string | null = null;

  while (items.length < total && offset / PAGE_SIZE < MAX_PAGES) {
    const outcome = await fetchJson(
      `${base}?limit=${PAGE_SIZE}&offset=${offset}`,
      offset === 0 ? etag : null,
      fetchFn,
    );
    if (offset === 0 && outcome.status === 304) {
      return { httpStatus: 304, notModified: true, etag, postings: [], seenIds: [] };
    }
    if (offset === 0) firstEtag = outcome.etag;
    const content = Array.isArray(outcome.json?.content) ? outcome.json.content : [];
    total = typeof outcome.json?.totalFound === "number" ? outcome.json.totalFound : content.length;
    items.push(...content);
    offset += PAGE_SIZE;
    if (content.length === 0) break;
  }

  const postings: SourcePosting[] = [];
  for (const item of items) {
    const id = String(item.id);
    seenIds.push(id);
    const loc = item?.location ?? {};
    const partial: SourcePosting = {
      sourceJobId: id,
      title: String(item?.name ?? "").trim(),
      applyUrl: "", // detail only — filled below for in-scope postings
      snippetText: "",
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

    const detail = await fetchJson(`${base}/${encodeURIComponent(id)}`, null, fetchFn);
    // deno-lint-ignore no-explicit-any
    const d: any = detail.json ?? {};
    const sections = d?.jobAd?.sections ?? {};
    const descText = stripHtml(
      [sections.jobDescription?.text, sections.qualifications?.text]
        .filter(Boolean).join("\n"),
    );
    const additional = stripHtml(sections.additionalInformation?.text ?? "");
    partial.snippetText = descText || additional;
    partial.applyUrl = String(d.applyUrl ?? d.postingUrl ?? "");
    // Salary exists only as prose in additionalInformation — parse it
    // there, never from the description body.
    partial.salary = parseSalaryText(additional);
    postings.push(partial);
  }

  return { httpStatus: 200, notModified: false, etag: firstEtag, postings, seenIds };
}
