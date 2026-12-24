// Reconcile Edge Function — accuracy safeguard 2 (2026-12-23).
// One source per invocation, fired daily by pg_cron via
// dispatch_reconcile() (migration 20261223000200), or manually with
// { "source_id": <id> }. Auth is the INGEST_SECRET shared secret
// (header x-ingest-secret); deployed with verify_jwt = false.
//
// What it does: fetch the source's live feed (full fetch, no ETag — the
// same adapters ingestion uses), classify every posting with the same
// classifier + taxonomy, count how many the board WOULD carry, and
// compare against the board's stored active count for the source. The
// result lands in public.reconciliation_checks. This job only REPORTS
// divergence — it never inserts, deletes or expires jobs; expiry stays
// with the ingest two-missed-polls rule.
//
// Flag rule: |delta| > 2, or delta <> 0 on two consecutive ok checks.
// A small one-day delta is normal timing noise (postings change at the
// source between this check and the last ingest poll; expiry has a
// two-miss grace). A small delta that persists is real drift.
//
// A failed check (feed down, adapter error, CPU termination upstream)
// is recorded as status 'check_failed' with the error — never thrown,
// never silently skipped.

import { ADAPTERS } from "../_shared/adapters/index.ts";
import { corsHeaders, jsonResponse, preflight } from "../_shared/cors.ts";
import { serviceClient } from "../_shared/db.ts";
import { classifyPosting, isHttpsUrl } from "../_shared/normalize.ts";
import type { SourceRow, TaxonomyTerm } from "../_shared/types.ts";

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

async function runReconcile(source: SourceRow): Promise<Record<string, unknown>> {
  const db = serviceClient();
  try {
    const { data: taxRows, error: taxErr } = await db
      .from("taxonomy_terms")
      .select("kind, key, label_en, label_fr, aliases, patterns")
      .eq("is_active", true);
    if (taxErr) throw new Error(`taxonomy load failed: ${taxErr.message}`);
    const taxonomy = (taxRows ?? []) as TaxonomyTerm[];

    const adapter = ADAPTERS[source.adapter];
    if (!adapter) throw new Error(`no adapter registered for '${source.adapter}'`);

    // Full fetch (etag null): reconciliation must see the whole feed,
    // not a 304. Same adapter + classifier path as ingestion.
    const result = await adapter(source, null, fetch, taxonomy);
    const fetched = result.seenIds?.length ?? result.postings.length;

    let inScope = 0;
    for (const posting of result.postings) {
      if (!posting.title || !isHttpsUrl(posting.applyUrl)) continue;
      // CPU discipline: specializations match on the TITLE ONLY
      // (normalize.ts: matchKeys(byKind("specialization"), [titleNorm])),
      // so the snippet — which for Greenhouse is the full description —
      // cannot change the scope verdict. Classify a snippet-stripped
      // copy: identical in-scope count at a fraction of the CPU. (The
      // full classification still happens in ingest, where technology /
      // skill extraction needs the text.) Without this, the largest
      // feeds' checks were hard-terminated by the platform (HTTP 546)
      // before they could record anything.
      const classified = classifyPosting({ ...posting, snippetText: "" }, {
        taxonomy,
        companyIndustries: source.company_industries,
      });
      if (classified.specializations.length > 0) inScope++;
    }

    const { count, error: countErr } = await db
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("source_id", source.id)
      .eq("status", "active");
    if (countErr) throw new Error(`board count failed: ${countErr.message}`);
    const boardActive = count ?? 0;

    const delta = inScope - boardActive;

    // Previous ok check, for the persistence half of the flag rule.
    const { data: prev } = await db
      .from("reconciliation_checks")
      .select("delta")
      .eq("source_id", source.id)
      .eq("status", "ok")
      .order("checked_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const prevDelta = (prev?.delta as number | null) ?? null;
    const flagged = Math.abs(delta) > 2 || (delta !== 0 && prevDelta !== null && prevDelta !== 0);

    const { error: insErr } = await db.from("reconciliation_checks").insert({
      source_id: source.id,
      status: "ok",
      feed_fetched_count: fetched,
      feed_in_scope_count: inScope,
      board_active_count: boardActive,
      delta,
      flagged,
    });
    if (insErr) throw new Error(`check insert failed: ${insErr.message}`);

    return {
      status: "ok", source_id: source.id, company: source.company_name,
      feed_fetched_count: fetched, feed_in_scope_count: inScope,
      board_active_count: boardActive, delta, flagged,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Record the failure itself — a missing row would look identical to
    // "never checked". If even this insert fails there is nothing more
    // to do; the summary still reports it.
    try {
      await db.from("reconciliation_checks").insert({
        source_id: source.id,
        status: "check_failed",
        error: message.slice(0, 500),
      });
    } catch { /* nowhere left to record it */ }
    return { status: "check_failed", source_id: source.id, error: message };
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
    // No shard requested: pick the first enabled source with no ok
    // check yet today (dispatcher normally names the source explicitly).
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { data: doneRows } = await db
      .from("reconciliation_checks")
      .select("source_id")
      .eq("status", "ok")
      .gte("checked_at", startOfDay.toISOString());
    const done = new Set((doneRows ?? []).map((r) => r.source_id as number));
    target = sources.find((s) => !done.has(s.id));
    if (!target) return jsonResponse(req, { status: "idle", due: 0 }, 200);
  }

  const summary = await runReconcile(target);
  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { "Content-Type": "application/json", ...corsHeaders(req) },
  });
});
