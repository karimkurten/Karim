// Conditional-fetch helper shared by the ATS adapters.
// Every probed ATS returns a weak ETag and no Last-Modified, so change
// detection is If-None-Match only (ATS-FIELD-REPORT.md).

export interface FetchOutcome {
  status: number;
  etag: string | null;
  // deno-lint-ignore no-explicit-any
  json: any;
}

export type FetchFn = typeof fetch;

export async function fetchJson(
  url: string,
  etag: string | null,
  fetchFn: FetchFn = fetch,
  timeoutMs = 25000,
): Promise<FetchOutcome> {
  const headers: Record<string, string> = {
    "Accept": "application/json",
    "User-Agent": "karimchaouki.com pm-jobs board (job aggregation; contact via site)",
  };
  if (etag) headers["If-None-Match"] = etag;
  const res = await fetchFn(url, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 304) {
    return { status: 304, etag: etag, json: null };
  }
  const newEtag = res.headers.get("etag");
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  }
  return { status: res.status, etag: newEtag, json: await res.json() };
}

