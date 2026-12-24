// Shared types for the PM & Implementation Job Board Edge Functions.

export type WorkplaceType = "onsite" | "hybrid" | "remote" | "unknown";
export type EmploymentType =
  | "full_time" | "part_time" | "contract" | "temporary" | "internship" | "freelance";
export type SalaryPeriod = "year" | "month" | "week" | "day" | "hour";
export type Seniority =
  | "entry" | "mid" | "senior" | "lead" | "principal" | "director" | "vp" | "executive";

export interface SalaryInfo {
  min: number | null;
  max: number | null;
  currency: string | null; // ISO 4217, as published
  period: SalaryPeriod | null;
  raw: string | null; // employer's own wording, displayed verbatim
}

/** What an ATS adapter produces per posting, before classification. */
export interface SourcePosting {
  sourceJobId: string;
  title: string;
  applyUrl: string;
  /** Plain text (pipeline truncates to the snippet limit). */
  snippetText: string;
  /** Full plain-text description as carried by the feed (the pipeline
   *  caps it at DESCRIPTION_LIMIT in normalize.ts). Adapters fill it
   *  from the same feed field as snippetText wherever the feed carries
   *  the complete description; a feed that only carries a short text
   *  repeats that text here. Rendered ONLY on the detail view
   *  (owner decision 2026-12-24). */
  descriptionText: string;
  department: string | null;
  locationRaw: string | null;
  city: string | null;
  region: string | null;
  /** ISO 3166-1 alpha-2 if the source states a code, otherwise a country
   *  name the pipeline maps, otherwise null. */
  country: string | null;
  workplace: WorkplaceType;
  employmentType: EmploymentType | null;
  salary: SalaryInfo | null;
  postedAt: string | null; // ISO timestamp
  sourceUpdatedAt: string | null;
  /** Posting language if the ATS states it (NOT a requirement signal). */
  language: string | null;
  /** Explicit seniority signal from the source (e.g. SmartRecruiters
   *  experienceLevel); used only when the title carries no token. */
  seniorityHint: Seniority | null;
  /** Permitted remote-work countries — ONLY when the source states them. */
  remoteEligibleCountries: string[];
  /** Aggregator sources (RemoteOK / Jobicy / Himalayas) carry a real
   *  employer per posting; single-employer ATS adapters leave these null
   *  and the job files under the source's own company. (Present in the
   *  deployed v6 types; restored here from the deployed adapters' usage —
   *  types.ts itself is erased from deployed source maps.) */
  companyName?: string | null;
  companyWebsite?: string | null;
}

export interface AdapterResult {
  httpStatus: number;
  /** true when the source answered 304 to our conditional request. */
  notModified: boolean;
  etag: string | null;
  postings: SourcePosting[];
  /** SmartRecruiters-style flows track list-level ids for expiry even for
   *  postings that were never stored (out of scope). Other adapters leave
   *  this null and expiry uses `postings` ids. */
  seenIds: string[] | null;
}

export interface SourceRow {
  id: number;
  company_id: number;
  adapter: string;
  board_token: string;
  base_url: string | null;
  poll_interval_seconds: number;
  is_enabled: boolean;
  last_polled_at: string | null;
  last_success_at: string | null;
  last_etag: string | null;
  consecutive_failures: number;
  company_name: string;
  company_slug: string;
  company_industries: string[];
}

export interface TaxonomyTerm {
  kind: "specialization" | "industry" | "technology" | "skill" | "title_equivalence" | "synonym";
  key: string;
  label_en: string;
  label_fr: string | null;
  aliases: string[];
  patterns: string[];
}

export interface ClassifiedPosting extends SourcePosting {
  locationCountry: string | null;
  locationRegion: string | null;
  locationCity: string | null;
  specializations: string[];
  technologies: string[];
  skills: string[];
  industries: string[];
  seniority: Seniority | null;
  languagesRequired: string[];
  dedupeFingerprint: string;
  contentHash: string;
}
