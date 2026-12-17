// Adapter registry. Adding an employer on a supported ATS is a `sources`
// row, not code. Adding an ATS is one adapter + one registry entry.

import { fetchAshby } from "./ashby.ts";
import { fetchGreenhouse } from "./greenhouse.ts";
import { fetchLever } from "./lever.ts";
import { fetchSmartRecruiters } from "./smartrecruiters.ts";
import type { FetchFn } from "../http.ts";
import type { AdapterResult, SourceRow, TaxonomyTerm } from "../types.ts";

export type AdapterFn = (
  source: SourceRow,
  etag: string | null,
  fetchFn?: FetchFn,
  taxonomy?: TaxonomyTerm[],
) => Promise<AdapterResult>;

export const ADAPTERS: Record<string, AdapterFn> = {
  greenhouse: fetchGreenhouse,
  lever: fetchLever,
  ashby: fetchAshby,
  smartrecruiters: fetchSmartRecruiters,
};
