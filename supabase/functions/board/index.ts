// Board Edge Function — the public API + owner admin for /pm-jobs.
// Routes (after /functions/v1/board):
//   GET  /search?...        search + facets + total + version (ETag-aware)
//   GET  /version           freshness probe for the client's 60 s poll
//   GET  /job/:publicId     thin summary data (active or closed)
//   GET  /taxonomy          EN/FR labels for filter UI
//   GET  /salaries          live salary aggregates for /pm-jobs/salaries
//   POST /event             analytics events (validated, no PII)
//   GET  /admin/health      owner-only (x-admin-token = ADMIN_TOKEN)
//   POST /admin/poll        owner-only: forward a poll-now to ingest
// All heavy lifting lives in the SECURITY DEFINER SQL functions
// (migration 3); this layer validates, clamps, and adds CORS/ETag.

import { corsHeaders, jsonResponse, preflight } from "../_shared/cors.ts";
import { serviceClient } from "../_shared/db.ts";

const SORTS = new Set([
  "relevance", "newest_posted", "newest_discovered",
  "salary_desc", "salary_asc", "company",
]);
const EVENT_TYPES = new Set([
  "search", "filter_apply", "apply_click", "save_job", "view_summary",
]);
const ARRAY_PARAMS: Record<string, string> = {
  specializations: "specializations",
  industries: "industries",
  technologies: "technologies",
  skills: "skills",
  company_slugs: "company_slugs",
  countries: "countries",
  regions: "regions",
  cities: "cities",
  workplace_types: "workplace_types",
  seniority: "seniority",
  employment_types: "employment_types",
  languages: "languages",
};

// Response-shape version for the search endpoint. The ETag below is
// keyed to the board DATA version, which only moves when job data
// changes — so a pure shape change (e.g. migration adding
// description_snippet to the search_jobs output) previously produced
// the IDENTICAL ETag, and browsers holding the old body were told
// 304 Not Modified and kept rendering the stale shape. Bump this
// constant whenever the /search response shape changes; every ETag
// issued before the bump then misses and clients get a fresh 200.
//   1 = pre-description_snippet shape
//   2 = description_snippet included in search results
const API_SHAPE_VERSION = 2;

function fnvHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function cleanValues(values: string[]): string[] {
  const out: string[] = [];
  for (const v of values) {
    for (const part of v.split(",")) {
      const t = part.trim().slice(0, 100);
      if (t) out.push(t);
    }
  }
  return out.slice(0, 20);
}

function buildSearchParams(url: URL): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  const q = url.searchParams.get("q");
  if (q) p.q = q.slice(0, 200);
  for (const [param, key] of Object.entries(ARRAY_PARAMS)) {
    const values = cleanValues(url.searchParams.getAll(param));
    if (values.length > 0) p[key] = values;
  }
  const remote = url.searchParams.get("remote_country");
  if (remote && /^[A-Za-z]{2}$/.test(remote)) p.remote_country = remote.toUpperCase();
  const currency = url.searchParams.get("salary_currency");
  if (currency && /^[A-Za-z]{3}$/.test(currency)) p.salary_currency = currency.toUpperCase();
  for (const key of ["salary_min", "salary_max"] as const) {
    const raw = url.searchParams.get(key);
    if (raw !== null && /^\d+(\.\d+)?$/.test(raw)) p[key] = Number(raw);
  }
  for (const key of ["posted_days", "discovered_days"] as const) {
    const raw = url.searchParams.get(key);
    if (raw !== null && /^\d+$/.test(raw)) {
      p[key] = Math.min(3650, Math.max(1, Number(raw)));
    }
  }
  if (url.searchParams.get("is_new") === "true") p.is_new = true;
  const sort = url.searchParams.get("sort");
  if (sort && SORTS.has(sort)) p.sort = sort;
  const page = url.searchParams.get("page");
  if (page && /^\d+$/.test(page)) p.page = Number(page);
  const size = url.searchParams.get("page_size");
  if (size && /^\d+$/.test(size)) p.page_size = Number(size);
  return p;
}

// Best-effort in-memory rate limit for the event endpoint (per isolate).
const eventHits = new Map<string, { count: number; resetAt: number }>();
function eventRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = eventHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    eventHits.set(ip, { count: 1, resetAt: now + 60000 });
    return false;
  }
  entry.count++;
  return entry.count > 60;
}

function isAdmin(req: Request): boolean {
  const token = Deno.env.get("ADMIN_TOKEN");
  return !!token && req.headers.get("x-admin-token") === token;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;

  const url = new URL(req.url);
  const segments = url.pathname.split("/").filter(Boolean);
  // segments: [functions, v1, board, ...rest] in production; be lenient.
  const boardIdx = segments.indexOf("board");
  const rest = boardIdx >= 0 ? segments.slice(boardIdx + 1) : segments;
  const db = serviceClient();

  try {
    if (req.method === "GET" && rest[0] === "search") {
      const params = buildSearchParams(url);
      const { data, error } = await db.rpc("search_jobs", { p: params });
      if (error) return jsonResponse(req, { error: error.message }, 500);
      const etag = `W/"s${API_SHAPE_VERSION}-v${data.version}-${data.total}-${data.page}-${fnvHash(url.search)}"`;
      if (req.headers.get("if-none-match") === etag) {
        return new Response(null, {
          status: 304,
          headers: { ...corsHeaders(req), "ETag": etag, "Cache-Control": "private, max-age=0, must-revalidate" },
        });
      }
      return jsonResponse(req, data, 200, {
        "ETag": etag,
        "Cache-Control": "private, max-age=0, must-revalidate",
      });
    }

    if (req.method === "GET" && rest[0] === "version") {
      const { data, error } = await db.rpc("get_board_version");
      if (error) return jsonResponse(req, { error: error.message }, 500);
      return jsonResponse(req, data, 200, { "Cache-Control": "no-store" });
    }

    if (req.method === "GET" && rest[0] === "job" && rest[1]) {
      const { data, error } = await db.rpc("get_job_summary", {
        p_public_id: rest[1].slice(0, 40),
      });
      if (error) return jsonResponse(req, { error: error.message }, 500);
      if (!data) return jsonResponse(req, { error: "not found" }, 404);
      return jsonResponse(req, data, 200, { "Cache-Control": "private, max-age=60" });
    }

    if (req.method === "GET" && rest[0] === "taxonomy") {
      const { data, error } = await db.rpc("get_taxonomy");
      if (error) return jsonResponse(req, { error: error.message }, 500);
      return jsonResponse(req, data, 200, { "Cache-Control": "public, max-age=300" });
    }

    if (req.method === "GET" && rest[0] === "salaries") {
      const { data, error } = await db.rpc("get_salary_stats");
      if (error) return jsonResponse(req, { error: error.message }, 500);
      return jsonResponse(req, data, 200, { "Cache-Control": "public, max-age=300" });
    }

    if (req.method === "POST" && rest[0] === "event") {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
      if (eventRateLimited(ip)) return jsonResponse(req, { error: "rate limited" }, 429);
      const body = await req.json().catch(() => null);
      if (!body || !EVENT_TYPES.has(String(body.event_type))) {
        return jsonResponse(req, { error: "invalid event" }, 400);
      }
      let jobId: number | null = null;
      if (typeof body.job_public_id === "string") {
        const { data: job } = await db
          .from("jobs").select("id").eq("public_id", body.job_public_id.slice(0, 40))
          .maybeSingle();
        jobId = job?.id ?? null;
      }
      const filters = body.filters && typeof body.filters === "object"
        && JSON.stringify(body.filters).length <= 4096 ? body.filters : null;
      const { error } = await db.from("analytics_events").insert({
        event_type: String(body.event_type),
        query_text: typeof body.query_text === "string" ? body.query_text.slice(0, 200) : null,
        filters,
        job_id: jobId,
      });
      if (error) return jsonResponse(req, { error: error.message }, 500);
      return new Response(null, { status: 204, headers: corsHeaders(req) });
    }

    if (rest[0] === "admin") {
      if (!isAdmin(req)) return jsonResponse(req, { error: "unauthorized" }, 401);
      if (req.method === "GET" && rest[1] === "health") {
        const { data, error } = await db.rpc("admin_health");
        if (error) return jsonResponse(req, { error: error.message }, 500);
        return jsonResponse(req, data, 200, { "Cache-Control": "no-store" });
      }
      if (req.method === "POST" && rest[1] === "poll") {
        const body = await req.json().catch(() => ({}));
        const sourceId = typeof body?.source_id === "number" ? body.source_id : null;
        if (!sourceId) return jsonResponse(req, { error: "source_id required" }, 400);
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const ingestSecret = Deno.env.get("INGEST_SECRET");
        if (!supabaseUrl || !ingestSecret) {
          return jsonResponse(req, { error: "ingest is not configured" }, 500);
        }
        const res = await fetch(`${supabaseUrl}/functions/v1/ingest`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-ingest-secret": ingestSecret },
          body: JSON.stringify({ source_id: sourceId }),
        });
        const payload = await res.json().catch(() => ({}));
        return jsonResponse(req, payload, res.status);
      }
      return jsonResponse(req, { error: "not found" }, 404);
    }

    return jsonResponse(req, { error: "not found" }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse(req, { error: message }, 500);
  }
});


