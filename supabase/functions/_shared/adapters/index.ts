// Adapter registry. Adding an employer on a supported ATS is a `sources`
// row, not code. Adding an ATS is one adapter + one registry entry.

import { fetchAshby } from "./ashby.ts";
import { fetchGreenhouse } from "./greenhouse.ts";
import { fetchHimalayas } from "./himalayas.ts";
import { fetchJobicy } from "./jobicy.ts";
import { fetchLever } from "./lever.ts";
import { fetchRecruitee } from "./recruitee.ts";
import { fetchRemoteOk } from "./remoteok.ts";
import { fetchSmartRecruiters } from "./smartrecruiters.ts";
import { fetchWorkable } from "./workable.ts";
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
  workable: fetchWorkable,
  recruitee: fetchRecruitee,
  remoteok: fetchRemoteOk,
  jobicy: fetchJobicy,
  himalayas: fetchHimalayas,
};

