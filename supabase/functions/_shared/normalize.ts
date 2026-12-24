// Normalisation + classification pipeline (ARCHITECTURE.md §3.4).
// Pure functions — unit-tested against recorded ATS fixtures and live
// payloads. Mirrors public.pm_normalise() in SQL (migration 1) so the
// classifier and the search engine agree on canonical forms.

import type {
  ClassifiedPosting,
  EmploymentType,
  SalaryInfo,
  SalaryPeriod,
  Seniority,
  SourcePosting,
  TaxonomyTerm,
} from "./types.ts";

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const ENTITY_MAP: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'",
  "&apos;": "'", "&nbsp;": " ",
};

/** Decode HTML entities (Greenhouse ships entity-escaped HTML). */
export function unescapeHtml(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&[a-zA-Z#0-9]+;/g, (m) => ENTITY_MAP[m] ?? m);
}

/** HTML -> plain text (for the internal snippet; never rendered as HTML). */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return unescapeHtml(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

const SPECIAL_FOLD: Record<string, string> = {
  "œ": "oe", "æ": "ae", "ß": "ss", "ø": "o", "đ": "d", "ł": "l", "þ": "th", "ð": "d",
};

/** JS mirror of SQL pm_normalise(): lowercase, unaccent, punct -> space. */
export function normaliseText(input: string | null | undefined): string {
  if (!input) return "";
  let s = input.toLowerCase();
  s = s.replace(/[œæßøđłþð]/g, (ch) => SPECIAL_FOLD[ch] ?? ch);
  s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  return s;
}

export const SNIPPET_LIMIT = 1000;
export function toSnippet(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= SNIPPET_LIMIT ? clean : clean.slice(0, SNIPPET_LIMIT);
}

// Full-description storage cap (owner decision 2026-12-24: the detail
// view shows the complete description the feed carries). Measured across
// every adapter's live feeds on 2026-12-24, plain-text descriptions run
// ~4-6k chars on average with a p95 of ~8.5k and an observed max of
// ~14k; 30,000 chars therefore truncates nothing real today and only
// bounds pathological outliers. The cut lands on a line boundary where
// one is near.
export const DESCRIPTION_LIMIT = 30000;
export function toDescription(text: string | null | undefined): string {
  const clean = (text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  if (clean.length <= DESCRIPTION_LIMIT) return clean;
  const cut = clean.slice(0, DESCRIPTION_LIMIT);
  const lastBreak = cut.lastIndexOf("\n");
  return (lastBreak > DESCRIPTION_LIMIT * 0.8 ? cut.slice(0, lastBreak) : cut).trim();
}

// ---------------------------------------------------------------------------
// Geography. Country names (EN/FR) -> ISO 3166-1 alpha-2; US states and
// Canadian provinces by code or name. Parsing the employer's published
// location text — location_raw is always preserved for audit.
// ---------------------------------------------------------------------------

const COUNTRY_NAMES: Record<string, string> = {
  "united states": "US", "united states of america": "US", "usa": "US", "u s a": "US",
  "canada": "CA", "canada en": "CA",
  "united kingdom": "GB", "uk": "GB", "great britain": "GB", "england": "GB",
  "scotland": "GB", "wales": "GB",
  "france": "FR", "germany": "DE", "deutschland": "DE", "netherlands": "NL",
  "nederland": "NL", "holland": "NL", "australia": "AU", "india": "IN",
  "singapore": "SG", "ireland": "IE", "spain": "ES", "espana": "ES",
  "italy": "IT", "italia": "IT", "poland": "PL", "polska": "PL",
  "brazil": "BR", "brasil": "BR", "mexico": "MX", "japan": "JP",
  "switzerland": "CH", "schweiz": "CH", "suisse": "CH", "austria": "AT",
  "belgium": "BE", "belgique": "BE", "sweden": "SE", "sverige": "SE",
  "norway": "NO", "denmark": "DK", "finland": "FI", "portugal": "PT",
  "israel": "IL", "united arab emirates": "AE", "uae": "AE",
  "south korea": "KR", "korea": "KR", "china": "CN", "hong kong": "HK",
  "new zealand": "NZ", "south africa": "ZA", "argentina": "AR",
  "chile": "CL", "colombia": "CO", "romania": "RO", "czechia": "CZ",
  "czech republic": "CZ", "hungary": "HU", "greece": "GR", "turkey": "TR",
  "turkiye": "TR", "ukraine": "UA", "philippines": "PH", "indonesia": "ID",
  "malaysia": "MY", "vietnam": "VN", "thailand": "TH", "egypt": "EG",
  "nigeria": "NG", "kenya": "KE", "pakistan": "PK", "bangladesh": "BD",
  "sri lanka": "LK", "nepal": "NP", "estonia": "EE", "latvia": "LV",
  "lithuania": "LT", "slovakia": "SK", "slovenia": "SI", "croatia": "HR",
  "serbia": "RS", "bulgaria": "BG", "bulgarien": "BG", "iceland": "IS", "luxembourg": "LU",
  "costa rica": "CR", "peru": "PE", "uruguay": "UY", "ecuador": "EC",
};

const US_STATES: Record<string, string> = {
  "al": "Alabama", "ak": "Alaska", "az": "Arizona", "ar": "Arkansas",
  "ca": "California", "co": "Colorado", "ct": "Connecticut", "de": "Delaware",
  "dc": "District of Columbia", "fl": "Florida", "ga": "Georgia", "hi": "Hawaii",
  "id": "Idaho", "il": "Illinois", "in": "Indiana", "ia": "Iowa",
  "ks": "Kansas", "ky": "Kentucky", "la": "Louisiana", "me": "Maine",
  "md": "Maryland", "ma": "Massachusetts", "mi": "Michigan", "mn": "Minnesota",
  "ms": "Mississippi", "mo": "Missouri", "mt": "Montana", "ne": "Nebraska",
  "nv": "Nevada", "nh": "New Hampshire", "nj": "New Jersey", "nm": "New Mexico",
  "ny": "New York", "nc": "North Carolina", "nd": "North Dakota", "oh": "Ohio",
  "ok": "Oklahoma", "or": "Oregon", "pa": "Pennsylvania", "ri": "Rhode Island",
  "sc": "South Carolina", "sd": "South Dakota", "tn": "Tennessee", "tx": "Texas",
  "ut": "Utah", "vt": "Vermont", "va": "Virginia", "wa": "Washington",
  "wv": "West Virginia", "wi": "Wisconsin", "wy": "Wyoming",
};

const CA_PROVINCES: Record<string, string> = {
  "on": "Ontario", "qc": "Quebec", "bc": "British Columbia", "ab": "Alberta",
  "mb": "Manitoba", "sk": "Saskatchewan", "ns": "Nova Scotia",
  "nb": "New Brunswick", "nl": "Newfoundland and Labrador", "pe": "Prince Edward Island",
  "yt": "Yukon", "nt": "Northwest Territories", "nu": "Nunavut",
};

// Well-known Canadian cities — disambiguates "Toronto, CA"-style strings
// and bare "CA" region codes (California vs Canada).
const CA_CITIES = new Set([
  "toronto", "montreal", "vancouver", "calgary", "ottawa", "edmonton",
  "winnipeg", "quebec city", "hamilton", "kitchener", "waterloo",
  "halifax", "victoria", "mississauga", "brampton", "markham", "vaughan",
  "gatineau", "laval", "longueuil", "burnaby", "surrey", "kelowna",
  "kingston", "london", "windsor", "saskatoon", "regina", "st johns",
  "moncton", "fredericton", "charlottetown", "whitehorse", "yellowknife",
]);

function regionNameToCode(country: string, region: string): string | null {
  const n = normaliseText(region);
  const table = country === "US" ? US_STATES : country === "CA" ? CA_PROVINCES : null;
  if (!table) return null;
  for (const [code, name] of Object.entries(table)) {
    if (n === code || n === normaliseText(name)) return code.toUpperCase();
  }
  return null;
}

export interface ParsedLocation {
  country: string | null;
  region: string | null;
  city: string | null;
  workplaceRemote: boolean;
}

/**
 * Parse a free-text location ("San Francisco, CA", "Toronto, Ontario",
 * "Remote - Canada", "London, UK") into structured fields. Conservative:
 * anything unrecognised stays null and location_raw carries the truth.
 */
export function parseLocationText(raw: string | null | undefined): ParsedLocation {
  const out: ParsedLocation = { country: null, region: null, city: null, workplaceRemote: false };
  if (!raw) return out;
  let text = raw.trim();
  if (/remote/i.test(text)) out.workplaceRemote = true;
  text = text.replace(/^remote\s*[-—–(/,]*\s*/i, "").replace(/\)$/, "");
  // Trailing remote labels — "Ontario - Remote", "US-Remote", "US Remote",
  // "United States | Remote": the remote flag is already captured above;
  // the label itself is not a city and must not be stored as one.
  text = text.replace(/\s*[-—–|]\s*remote\s*$/i, "").replace(/\s+remote\s*$/i, "").trim();
  const parts = text.split(/[,;]/)
    .map((p) => p.trim().replace(/^[-—–\s]+|[-—–\s]+$/g, ""))
    .filter(Boolean)
    .filter((p) => !/^remote$/i.test(p));
  if (parts.length === 0) return out;

  const last = parts[parts.length - 1];
  const lastNorm = normaliseText(last);

  // Last part is a country name?
  if (COUNTRY_NAMES[lastNorm]) {
    out.country = COUNTRY_NAMES[lastNorm];
    parts.pop();
  } else if (parts.length >= 2) {
    // Last part is a state/province code or name?
    const codeGuess = last.toUpperCase();
    if (CA_PROVINCES[lastNorm] || CA_PROVINCES[codeGuess.toLowerCase()]) {
      // "Toronto, CA" ambiguity: a bare "CA" after a Canadian city = Canada.
      out.country = "CA";
      out.region = regionNameToCode("CA", last);
      parts.pop();
    } else if (US_STATES[lastNorm] || (US_STATES[codeGuess.toLowerCase()] && codeGuess.length === 2)) {
      out.country = "US";
      out.region = regionNameToCode("US", last);
      parts.pop();
      // "San Francisco, CA": city says California, not Canada — unless the
      // city is a known Canadian city.
      if (codeGuess === "CA" && parts.length >= 1 && CA_CITIES.has(normaliseText(parts[0]))) {
        out.country = "CA";
        out.region = regionNameToCode("CA", last);
      }
    } else if (/^[A-Z]{2}$/.test(codeGuess) && COUNTRY_NAMES[lastNorm] === undefined && parts.length >= 2 && codeGuess !== "CA") {
      // A trailing 2-letter token we don't recognise as a state: leave
      // country null rather than guess.
    }
  }
  if (!out.country && parts.length === 1) {
    // Single token: could be a bare country name or a bare city.
    if (COUNTRY_NAMES[lastNorm]) out.country = COUNTRY_NAMES[lastNorm];
    else if (lastNorm === "us") out.country = "US";
  }

  // Remaining parts: [city, region?] or [city].
  if (parts.length >= 2) {
    // Region-first lists ("Ontario; Quebec; Toronto"): when the first part
    // is a province/state name and a later part is neither a region nor a
    // country, the later part is the city and the first part the region.
    const firstCa = regionNameToCode("CA", parts[0]);
    const firstUs = firstCa ? null : regionNameToCode("US", parts[0]);
    if ((firstCa || firstUs) && !out.region) {
      const cityIdx = parts.findIndex((p, i) => i > 0
        && !regionNameToCode("CA", p) && !regionNameToCode("US", p)
        && !COUNTRY_NAMES[normaliseText(p)]);
      if (cityIdx > 0) {
        out.region = firstCa ?? firstUs;
        out.country = out.country ?? (firstCa ? "CA" : "US");
        out.city = parts[cityIdx];
      }
    }
    if (!out.city) {
      out.city = parts[0];
      if (!out.region) {
        const regionGuess = parts[parts.length - 1];
        if (out.country) out.region = regionNameToCode(out.country, regionGuess) ?? regionGuess;
        else out.region = regionGuess;
      }
    }
  } else if (parts.length === 1) {
    const token = parts[0];
    const tokenNorm = normaliseText(token);
    let resolvedAsGeo = false;
    // A lone province/state name is a region, not a city ("Ontario").
    // Names that are also major cities stay cities.
    const REGION_ONLY_SKIP = new Set(["new york", "georgia"]);
    if (!out.region && !REGION_ONLY_SKIP.has(tokenNorm) && !CA_CITIES.has(tokenNorm)) {
      const caCode = regionNameToCode("CA", token);
      const usCode = caCode ? null : regionNameToCode("US", token);
      if (caCode) { out.country = out.country ?? "CA"; out.region = caCode; resolvedAsGeo = true; }
      else if (usCode) { out.country = out.country ?? "US"; out.region = usCode; resolvedAsGeo = true; }
    }
    // A lone "XX-XX" code pair ("US-DC") is country + region, not a city.
    if (!resolvedAsGeo && !out.region && /^[A-Za-z]{2}-[A-Za-z]{2}$/.test(token)) {
      const [cc, rc] = token.toUpperCase().split("-");
      if ((cc === "US" || cc === "CA") && regionNameToCode(cc, rc)) {
        out.country = out.country ?? cc;
        out.region = regionNameToCode(cc, rc);
        resolvedAsGeo = true;
      }
    }
    if (!resolvedAsGeo && (!out.country || tokenNorm !== lastNorm || parts.length < 1)) {
      out.city = out.country && COUNTRY_NAMES[tokenNorm] ? null : token;
    }
  }
  if (out.city && out.country && CA_CITIES.has(normaliseText(out.city)) && !out.region && out.country === "US") {
    // "Toronto, CA" handled above; nothing else to do.
  }
  return out;
}

/** Country value from an adapter -> ISO code (accepts code or name). */
export function toCountryCode(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase();
  return COUNTRY_NAMES[normaliseText(v)] ?? null;
}

// ---------------------------------------------------------------------------
// Salary. Structured values pass through; free text is parsed ONLY for
// unambiguous patterns (currency symbol/code + amounts + range). Numbers
// are never invented — unparseable text stays salary_raw only.
// ---------------------------------------------------------------------------

const CURRENCY_TOKENS: Array<[RegExp, string]> = [
  [/\bCA\$|\bCAD\b|\$CA/i, "CAD"],
  [/\bUS\$|\bUSD\b/i, "USD"],
  [/\bA\$|\bAUD\b/i, "AUD"],
  [/\bNZ\$|\bNZD\b/i, "NZD"],
  [/£|\bGBP\b/i, "GBP"],
  [/€|\bEUR\b/i, "EUR"],
  [/\$|USD/i, "USD"],
];

function parseAmount(s: string): number | null {
  const m = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (m[2]) n *= 1000;
  return Number.isFinite(n) ? n : null;
}

export function parseSalaryText(text: string | null | undefined): SalaryInfo | null {
  if (!text) return null;
  const t = stripHtml(text);
  // Look for the first money-looking window in the text.
  const moneyRe = /(CA\$|US\$|A\$|NZ\$|CAD|USD|AUD|NZD|GBP|EUR|[$£€])\s*\d[\d,]*(?:\.\d+)?\s*[kK]?(?:\s*(?:[-–—]|to|à)\s*(CA\$|US\$|A\$|NZ\$|CAD|USD|AUD|NZD|GBP|EUR|[$£€])?\s*\d[\d,]*(?:\.\d+)?\s*[kK]?)?/;
  const m = t.match(moneyRe);
  if (!m) return null;
  const windowText = t.slice(Math.max(0, m.index! - 10), m.index! + m[0].length + 40);
  let currency: string | null = null;
  for (const [re, code] of CURRENCY_TOKENS) {
    if (re.test(windowText)) { currency = code; break; }
  }
  if (!currency) return null;
  const amounts = m[0].match(/\d[\d,]*(?:\.\d+)?\s*[kK]?/g) ?? [];
  const firstAmount: string | undefined = amounts[0];
  const secondAmount: string | undefined = amounts[1];
  const min = firstAmount !== undefined ? parseAmount(firstAmount) : null;
  const max = secondAmount !== undefined ? parseAmount(secondAmount) : null;
  if (min === null && max === null) return null;
  let period: SalaryPeriod | null = null;
  const tail = t.slice(m.index!, m.index! + m[0].length + 60).toLowerCase();
  if (/per hour|\/hr|\/hour|hourly|de l'heure|\/heure/.test(tail)) period = "hour";
  else if (/per month|monthly|\/month|par mois/.test(tail)) period = "month";
  else if (/per week|weekly|par semaine/.test(tail)) period = "week";
  else if (/per year|annual|yearly|salary|par an|annuel/.test(tail)) period = "year";
  return { min, max, currency, period, raw: m[0].trim() };
}

export function mapInterval(raw: string | null | undefined): SalaryPeriod | null {
  if (!raw) return null;
  const n = normaliseText(raw);
  if (n.includes("hour")) return "hour";
  if (n.includes("month")) return "month";
  if (n.includes("week")) return "week";
  if (n.includes("day")) return "day";
  if (n.includes("year") || n.includes("annual")) return "year";
  return null;
}

export function mapEmployment(raw: string | null | undefined): EmploymentType | null {
  if (!raw) return null;
  const n = normaliseText(raw);
  if (/full ?time|fulltime|permanent|temps plein/.test(n)) return "full_time";
  if (/part ?time|parttime|temps partiel/.test(n)) return "part_time";
  if (/intern/.test(n)) return "internship";
  if (/freelance|self employed/.test(n)) return "freelance";
  if (/contract|fixed term|contractor/.test(n)) return "contract";
  if (/temporary|temp\b|seasonal/.test(n)) return "temporary";
  return null;
}

// ---------------------------------------------------------------------------
// Classification (taxonomy-driven; patterns are normalised substrings)
// ---------------------------------------------------------------------------

// Memoised per term object: the taxonomy is loaded once per ingest run
// and the same term objects are matched against every posting, so the
// normalised forms are computed once per run, not once per posting.
// (With the 2026-12-23 taxonomy expansion, recomputing forms per posting
// pushed the largest feeds over the Edge Function CPU limit.)
const formsCache = new WeakMap<TaxonomyTerm, string[]>();

function formsOf(term: TaxonomyTerm): string[] {
  const cached = formsCache.get(term);
  if (cached) return cached;
  const forms = new Set<string>();
  for (const raw of [term.label_en, term.label_fr ?? "", ...term.aliases, ...term.patterns]) {
    const n = normaliseText(raw);
    if (n) forms.add(n);
  }
  const out = [...forms];
  formsCache.set(term, out);
  return out;
}

function matchKeys(
  terms: TaxonomyTerm[],
  haystacks: string[],
): string[] {
  const matched: Array<{ key: string; specificity: number }> = [];
  for (const term of terms) {
    let best = 0;
    for (const form of formsOf(term)) {
      for (const hay of haystacks) {
        if (form.length >= 3 && hay.includes(form)) best = Math.max(best, form.length);
      }
    }
    if (best > 0) matched.push({ key: term.key, specificity: best });
  }
  matched.sort((a, b) => b.specificity - a.specificity);
  return matched.map((m) => m.key);
}

const SENIORITY_TOKENS: Array<[RegExp, Seniority]> = [
  [/\b(chief|executive)\b/, "executive"],
  [/\b(vp|vice president)\b/, "vp"],
  [/\bdirector\b|\bdirecteur\b|\bhead of\b/, "director"],
  [/\bprincipal\b/, "principal"],
  [/\blead\b|\bchef d equipe\b/, "lead"],
  [/\b(senior|sr|senior)\b|\bexpérimenté\b/, "senior"],
  [/\b(junior|jr|associate|entry level|debutant)\b/, "entry"],
];

export function seniorityFromTitle(titleNormalised: string): Seniority | null {
  for (const [re, level] of SENIORITY_TOKENS) {
    if (re.test(titleNormalised)) return level;
  }
  return null;
}

const BILINGUAL_SIGNALS: Array<[RegExp, string[]]> = [
  [/\b(bilingual|bilingue)\b/, ["en", "fr"]],
  [/\b(english and french|english\/french|en\/fr)\b/, ["en", "fr"]],
  [/\b(anglais et francais|francais et anglais)\b/, ["en", "fr"]],
  [/\b(french (is )?required|francais requis|french mandatory)\b/, ["fr"]],
];

export function languagesFromText(titleNormalised: string, snippet: string): string[] {
  const hay = titleNormalised + " " + normaliseText(snippet);
  const langs = new Set<string>();
  for (const [re, codes] of BILINGUAL_SIGNALS) {
    if (re.test(hay)) codes.forEach((c) => langs.add(c));
  }
  return [...langs];
}

export interface ClassifyContext {
  taxonomy: TaxonomyTerm[];
  companyIndustries: string[];
}

/**
 * Turn an adapter's SourcePosting into a ClassifiedPosting.
 * `inScope` is decided by the caller: specializations.length > 0.
 */
export function classifyPosting(
  posting: SourcePosting,
  ctx: ClassifyContext,
): ClassifiedPosting {
  const titleNorm = normaliseText(posting.title);
  const snippetNorm = normaliseText(posting.snippetText);
  const byKind = (kind: TaxonomyTerm["kind"]) => ctx.taxonomy.filter((t) => t.kind === kind);

  const specializations = matchKeys(byKind("specialization"), [titleNorm]);
  const technologies = matchKeys(byKind("technology"), [titleNorm, snippetNorm]);
  const skills = matchKeys(byKind("skill"), [titleNorm, snippetNorm]);
  const industryFromText = matchKeys(byKind("industry"), [titleNorm]);
  const industries = [...new Set([...ctx.companyIndustries, ...industryFromText])];

  // Geography: adapter-structured fields win; free text fills the gaps.
  let country = toCountryCode(posting.country);
  let region = posting.region;
  let city = posting.city;
  const parsed = parseLocationText(posting.locationRaw);
  if (!country) country = parsed.country;
  if (!region) region = parsed.region;
  if (!city) city = parsed.city;
  if (country && region) region = regionNameToCode(country, region) ?? region;

  // Title-suffix city: some feeds carry no city at all (Ashby gives
  // "Ontario - Remote" with an empty address locality) while the
  // employer's own title names the city as a trailing segment
  // ("Support Delivery Lead - Toronto"). Fill ONLY a missing city, only
  // for Canada where a known-city list exists, and only on an exact
  // trailing-segment match — a feed-supplied city always wins.
  if (!city && country === "CA" && posting.title) {
    const segments = posting.title.split(/[-—–,]/).map((s) => s.trim()).filter(Boolean);
    const lastSeg = segments[segments.length - 1];
    if (lastSeg && CA_CITIES.has(normaliseText(lastSeg))) city = lastSeg;
  }

  let workplace = posting.workplace;
  if (workplace === "unknown" && parsed.workplaceRemote) workplace = "remote";
  if (workplace === "unknown" && /\bremote\b/.test(titleNorm)) workplace = "remote";

  const seniority = seniorityFromTitle(titleNorm) ?? posting.seniorityHint;
  const languagesRequired = languagesFromText(titleNorm, posting.snippetText);

  return {
    ...posting,
    snippetText: toSnippet(posting.snippetText),
    descriptionText: toDescription(posting.descriptionText || posting.snippetText),
    locationCountry: country,
    locationRegion: region,
    locationCity: city,
    workplace,
    specializations,
    technologies,
    skills,
    industries,
    seniority,
    languagesRequired,
    dedupeFingerprint: "",
    contentHash: "",
  };
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function fingerprintFor(
  companySlug: string,
  classified: ClassifiedPosting,
): Promise<string> {
  const parts = [
    companySlug,
    normaliseText(classified.title),
    classified.locationCountry ?? "",
    normaliseText(classified.locationCity ?? ""),
  ];
  return sha256Hex(parts.join("|"));
}

export async function contentHashFor(classified: ClassifiedPosting): Promise<string> {
  const parts = [
    classified.title,
    classified.applyUrl,
    classified.snippetText.slice(0, 300),
    // Full description (2026-12-24): a feed-side description edit now
    // refreshes the stored row, and adding this input changed every
    // hash once — that one-time wave IS the description backfill, as
    // each source's next ordinary poll rewrites its rows with the
    // full text attached.
    classified.descriptionText,
    classified.locationRaw ?? "",
    String(classified.salary?.min ?? ""),
    String(classified.salary?.max ?? ""),
    classified.salary?.currency ?? "",
    classified.postedAt ?? "",
    classified.sourceUpdatedAt ?? "",
  ];
  return sha256Hex(parts.join("|"));
}

export function isHttpsUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

