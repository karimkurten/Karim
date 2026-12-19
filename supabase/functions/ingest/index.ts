// Ingest Edge Function — one source shard per invocation.
// Triggered every minute by pg_cron (migration 6) via pg_net, or manually
// with { "source_id": <id> } (admin poll-now forwards here). Auth is the
// INGEST_SECRET shared secret (header x-ingest-secret); this function is
// deployed with verify_jwt = false and is useless without the secret.
//
// Pipeline per ARCHITECTURE.md §3: fetch (ETag-conditional) -> validate ->
// classify (taxonomy) -> dedupe (source id, then cross-source fingerprint)
// -> store -> expire-on-absence (only after a SUCCESSFUL full poll, with
// a one-cycle grace). A failing source never degrades the board: its last
// good dataset stays live and backoff stretches its interval.

import { ADAPTERS } from "../_shared/adapters/index.ts";
import { corsHeaders, jsonResponse, preflight } from "../_shared/cors.ts";
import { serviceClient } from "../_shared/db.ts";
import {
  classifyPosting,
  contentHashFor,
  fingerprintFor,
  isHttpsUrl,
} from "../_shared/normalize.ts";
import type {
  ClassifiedPosting,
  SourcePosting,
  SourceRow,
  TaxonomyTerm,
} from "../_shared/types.ts";

const MAX_BACKOFF_SECONDS = 4 * 60 * 60;

function effectiveIntervalSeconds(source: SourceRow): number {
  const mult = Math.pow(2, Math.min(source.consecutive_failures, 5));
  return Math.min(source.poll_interval_seconds * mult, MAX_BACKOFF_SECONDS);
}

function isDue(source: SourceRow, now: number): boolean {
  if (!source.last_polled_at) return true;
  const last = new Date(source.last_polled_at).getTime();
  return last + effectiveIntervalSeconds(source) * 1000 <= now;
}

// deno-lint-ignore no-explicit-any
function toSourceRow(row: any): SourceRow {
  return {
    id: row.id,
    company_id: row.company_id,
    adapter: row.adapter,
    board_token: row.board_token,
    base_url: row.base_url,
    poll_interval_seconds: row.poll_interval_seconds,
    is_enabled: row.is_enabled,
    last_polled_at: row.last_polled_at,
    last_success_at: row.last_success_at,
    last_etag: row.last_etag,
    consecutive_failures: row.consecutive_failures,
    company_name: row.companies?.name ?? "",
    company_slug: row.companies?.slug ?? "",
    company_industries: row.companies?.industries ?? [],
  };
}

function slugifyCompany(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function jobPayload(c: ClassifiedPosting, sourceId: number) {
  return {
    source_id: sourceId,
    source_job_id: c.sourceJobId,
    title: c.title,
    apply_url: c.applyUrl,
    description_snippet: c.snippetText || null,
    department: c.department,
    specializations: c.specializations,
    industries: c.industries,
    technologies: c.technologies,
    skills: c.skills,
    languages_required: c.languagesRequired,
    seniority: c.seniority,
    employment_type: c.employmentType,
    workplace_type: c.workplace,
    location_country: c.locationCountry,
    location_region: c.locationRegion,
    location_city: c.locationCity,
    location_raw: c.locationRaw,
    remote_eligible_countries: c.remoteEligibleCountries,
    salary_min: c.salary?.min ?? null,
    salary_max: c.salary?.max ?? null,
    salary_currency: c.salary?.currency ?? null,
    salary_period: c.salary?.period ?? null,
    salary_raw: c.salary?.raw ?? null,
    posted_at: c.postedAt,
    source_updated_at: c.sourceUpdatedAt,
    expires_at: null,
    dedupe_fingerprint: c.dedupeFingerprint,
    content_hash: c.contentHash,
  };
}

async function runIngest(source: SourceRow): Promise<Record<string, unknown>> {
  const db = serviceClient();
  const { data: runRow, error: runErr } = await db
    .from("ingestion_runs")
    .insert({ source_id: source.id, status: "running" })
    .select("id")
    .single();
  if (runErr || !runRow) throw new Error(`could not open ingestion run: ${runErr?.message}`);
  const runId = runRow.id as number;

  const counts = {
    fetched: 0, new: 0, updated: 0, expired: 0, duplicates: 0, rejected: 0,
  };

  try {
    const { data: taxRows, error: taxErr } = await db
      .from("taxonomy_terms")
      .select("kind, key, label_en, label_fr, aliases, patterns")
      .eq("is_active", true);
    if (taxErr) throw new Error(`taxonomy load failed: ${taxErr.message}`);
    const taxonomy = (taxRows ?? []) as TaxonomyTerm[];

    const adapter = ADAPTERS[source.adapter];
    if (!adapter) throw new Error(`no adapter registered for '${source.adapter}'`);

    const result = await adapter(source, source.last_etag, fetch, taxonomy);

    const nowIso = new Date().toISOString();

    if (result.notModified) {
      await db.from("sources").update({
        last_polled_at: nowIso, last_success_at: nowIso, consecutive_failures: 0,
      }).eq("id", source.id);
      await db.from("ingestion_runs").update({
        status: "ok", finished_at: nowIso, http_status: 304, fetched_count: 0,
      }).eq("id", runId);
      return { status: "not_modified", source_id: source.id, run_id: runId };
    }

    const seenIds = new Set<string>(result.seenIds ?? result.postings.map((p) => p.sourceJobId));
    counts.fetched = seenIds.size;

    // Aggregator sources (RemoteOK / Jobicy / Himalayas) carry a real
    // employer per posting. Resolve — or create — that company row and
    // file the job under it; single-employer ATS sources keep the
    // source's own company. Cached per run.
    const companyCache = new Map<string, { id: number; slug: string }>();
    const resolveCompany = async (
      posting: SourcePosting,
    ): Promise<{ id: number; slug: string }> => {
      const fallback = { id: source.company_id, slug: source.company_slug };
      const name = posting.companyName?.trim();
      if (!name) return fallback;
      const slug = slugifyCompany(name);
      if (!slug) return fallback;
      const hit = companyCache.get(slug);
      if (hit) return hit;
      const { data: found } = await db
        .from("companies").select("id, slug").eq("slug", slug).maybeSingle();
      if (found) {
        const v = { id: found.id as number, slug: found.slug as string };
        companyCache.set(slug, v);
        return v;
      }
      const { data: created } = await db
        .from("companies")
        .insert({ name, slug, website_url: posting.companyWebsite ?? null, industries: [] })
        .select("id, slug")
        .single();
      if (created) {
        const v = { id: created.id as number, slug: created.slug as string };
        companyCache.set(slug, v);
        return v;
      }
      // Insert raced or was refused: re-read once, else fall back.
      const { data: retry } = await db
        .from("companies").select("id, slug").eq("slug", slug).maybeSingle();
      if (retry) {
        const v = { id: retry.id as number, slug: retry.slug as string };
        companyCache.set(slug, v);
        return v;
      }
      return fallback;
    };

    for (const posting of result.postings) {
      // Validate (required: title, company, apply_url) — else reject.
      if (!posting.title || !isHttpsUrl(posting.applyUrl)) {
        counts.rejected++;
        continue;
      }
      const classified = classifyPosting(posting, {
        taxonomy,
        companyIndustries: source.company_industries,
      });
      // Scope gate: the classifier decides. Out-of-scope postings are
      // counted, never stored (see ARCHITECTURE.md addendum).
      if (classified.specializations.length === 0) {
        counts.rejected++;
        continue;
      }
      const resolved = await resolveCompany(posting);
      classified.dedupeFingerprint = await fingerprintFor(resolved.slug, classified);
      classified.contentHash = await contentHashFor(classified);

      const { data: existing } = await db
        .from("jobs")
        .select("id, content_hash, status")
        .eq("source_id", source.id)
        .eq("source_job_id", posting.sourceJobId)
        .maybeSingle();

      if (existing) {
        const payload = jobPayload(classified, source.id);
        if (existing.content_hash !== classified.contentHash || existing.status !== "active") {
          const { error } = await db.from("jobs").update({
            ...payload, status: "active", expired_at: null, miss_count: 0,
            last_seen_at: nowIso,
          }).eq("id", existing.id);
          if (error) throw new Error(`job update failed: ${error.message}`);
          counts.updated++;
        } else {
          await db.from("jobs").update({ last_seen_at: nowIso, miss_count: 0 })
            .eq("id", existing.id);
        }
        await db.from("job_sources").upsert({
          job_id: existing.id, source_id: source.id,
          source_job_id: posting.sourceJobId, apply_url: posting.applyUrl,
          last_seen_at: nowIso,
        }, { onConflict: "source_id,source_job_id" });
        continue;
      }

      // Cross-source dedupe by fingerprint.
      const { data: dupe } = await db
        .from("jobs")
        .select("id")
        .eq("dedupe_fingerprint", classified.dedupeFingerprint)
        .limit(1)
        .maybeSingle();
      if (dupe) {
        await db.from("job_sources").upsert({
          job_id: dupe.id, source_id: source.id,
          source_job_id: posting.sourceJobId, apply_url: posting.applyUrl,
          last_seen_at: nowIso,
        }, { onConflict: "source_id,source_job_id" });
        await db.from("jobs").update({ last_seen_at: nowIso }).eq("id", dupe.id);
        counts.duplicates++;
        continue;
      }

      const payload = jobPayload(classified, source.id);
      const insertPayload = { ...payload, company_id: resolved.id, status: "active" };
      const { data: inserted, error: insErr } = await db
        .from("jobs")
        .insert(insertPayload)
        .select("id")
        .single();
      if (insErr || !inserted) throw new Error(`job insert failed: ${insErr?.message}`);
      counts.new++;
      await db.from("job_sources").upsert({
        job_id: inserted.id, source_id: source.id,
        source_job_id: posting.sourceJobId, apply_url: posting.applyUrl,
        last_seen_at: nowIso,
      }, { onConflict: "source_id,source_job_id" });
    }

    // Expiry: stored active jobs of this source absent from a SUCCESSFUL
    // poll. One-cycle grace: expire on the second consecutive absence.
    const { data: stored } = await db
      .from("jobs")
      .select("id, source_job_id, miss_count")
      .eq("source_id", source.id)
      .eq("status", "active");
    for (const row of stored ?? []) {
      if (seenIds.has(row.source_job_id)) continue;
      const misses = (row.miss_count ?? 0) + 1;
      if (misses >= 2) {
        await db.from("jobs").update({
          status: "expired", expired_at: nowIso, miss_count: misses,
        }).eq("id", row.id);
        counts.expired++;
      } else {
        await db.from("jobs").update({ miss_count: misses }).eq("id", row.id);
      }
    }

    await db.from("sources").update({
      last_polled_at: nowIso, last_success_at: nowIso,
      last_etag: result.etag, consecutive_failures: 0, last_error: null,
    }).eq("id", source.id);
    await db.from("ingestion_runs").update({
      status: "ok", finished_at: nowIso, http_status: result.httpStatus,
      fetched_count: counts.fetched, new_count: counts.new,
      updated_count: counts.updated, expired_count: counts.expired,
      duplicates_prevented: counts.duplicates, rejected_count: counts.rejected,
    }).eq("id", runId);

    return { status: "ok", source_id: source.id, run_id: runId, ...counts };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const nowIso = new Date().toISOString();
    await db.from("ingestion_runs").update({
      status: "error", finished_at: nowIso, error: message.slice(0, 500),
      fetched_count: counts.fetched, new_count: counts.new,
      updated_count: counts.updated, expired_count: counts.expired,
      duplicates_prevented: counts.duplicates, rejected_count: counts.rejected,
    }).eq("id", runId);
    await db.from("sources").update({
      last_polled_at: nowIso,
      consecutive_failures: source.consecutive_failures + 1,
      last_error: message.slice(0, 500),
    }).eq("id", source.id);
    return { status: "error", source_id: source.id, run_id: runId, error: message };
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST" && req.method !== "GET") {
    return jsonResponse(req, { error: "method not allowed" }, 405);
  }
  const secret = Deno.env.get("INGEST_SECRET");
  if (!secret || req.headers.get("x-ingest-secret") !== secret) {
    return jsonResponse(req, { error: "unauthorized" }, 401);
  }

  const db = serviceClient();
  let requestedSourceId: number | null = null;
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("source_id");
    if (q) requestedSourceId = Number(q);
    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      if (body && typeof body.source_id === "number") requestedSourceId = body.source_id;
    }
  } catch { /* body optional */ }

  const { data: rows, error } = await db
    .from("sources")
    .select("*, companies(name, slug, industries)")
    .eq("is_enabled", true);
  if (error) return jsonResponse(req, { error: error.message }, 500);
  const sources = (rows ?? []).map(toSourceRow);

  let target: SourceRow | undefined;
  if (requestedSourceId !== null) {
    target = sources.find((s) => s.id === requestedSourceId);
    if (!target) return jsonResponse(req, { error: "source not found or disabled" }, 404);
  } else {
    const now = Date.now();
    const due = sources
      .filter((s) => isDue(s, now))
      .sort((a, b) => {
        const aOver = now - (new Date(a.last_polled_at ?? 0).getTime() + effectiveIntervalSeconds(a) * 1000);
        const bOver = now - (new Date(b.last_polled_at ?? 0).getTime() + effectiveIntervalSeconds(b) * 1000);
        return bOver - aOver;
      });
    target = due[0];
    if (!target) return jsonResponse(req, { status: "idle", due: 0 }, 200);
  }

  // Overlap guard: a run for this source started < 10 min ago and is
  // still marked running -> do not pile on.
  const { data: lastRun } = await db
    .from("ingestion_runs")
    .select("status, started_at")
    .eq("source_id", target.id)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastRun?.status === "running"
      && Date.now() - new Date(lastRun.started_at).getTime() < 10 * 60 * 1000) {
    return jsonResponse(req, { status: "busy", source_id: target.id }, 200);
  }

  const summary = await runIngest(target);
  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { "Content-Type": "application/json", ...corsHeaders(req) },
  });
});
