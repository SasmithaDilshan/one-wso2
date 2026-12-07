// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet, authedPost } from "@api/http";
import { httpRetry } from "@api/errors";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { required, useBase } from "../api/useIsac";
import { isacErrorMessage } from "../lib/isacError";
import {
  companyPayload,
  EXPORT_CAP,
  EXPORT_PAGE,
  importBody,
  peoplePayload,
  promoteBody,
  type SearchState,
} from "./searchFilters";
import type {
  ApolloListSaved,
  ProspectAiParse,
  ProspectCompany,
  ProspectFacets,
  ProspectImported,
  ProspectPage,
  ProspectPerson,
  ProspectPromoted,
  SearchSource,
  SearchTab,
} from "./searchTypes";

const ROOT = ["isac", "prospect"] as const;

type Row = ProspectCompany | ProspectPerson;

function searchRequest(s: SearchState, page: number, perPage?: number) {
  return s.tab === "companies"
    ? { url: urls.prospectCompanies, body: companyPayload(s.filters, s.source, page, perPage) }
    : { url: urls.prospectPeople, body: peoplePayload(s.filters, s.source, page, perPage) };
}

export function useProspectFacets() {
  const { getAccessToken, ready } = useBase();
  return useQuery<ProspectFacets>({
    queryKey: [...ROOT, "facets"],
    enabled: ready,
    queryFn: async () => authedGet<ProspectFacets>(urls.prospectFacets, await getAccessToken()),
    staleTime: 10 * 60 * 1000,
    retry: httpRetry,
  });
}

/** One page of the search in `state`; nothing until a search is run. A search is a read, so it caches by its body. */
export function useProspectSearch(state: SearchState | null) {
  const { getAccessToken, ready } = useBase();
  const req = state ? searchRequest(state, state.page) : null;
  return useQuery<ProspectPage<Row>>({
    queryKey: [...ROOT, "search", state?.tab, req?.body],
    enabled: ready && req !== null,
    queryFn: async () => required(await authedPost<ProspectPage<Row>>(req!.url, await getAccessToken(), req!.body), "results"),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    retry: httpRetry,
  });
}

/** Natural language → filters, within the tab and source picked. */
export function useProspectAiParse() {
  const { getAccessToken } = useBase();
  return useMutation({
    mutationFn: async (body: { prompt: string; tab: SearchTab; source: SearchSource }) =>
      required(await authedPost<ProspectAiParse>(urls.prospectAiParse, await getAccessToken(), body), "filters"),
  });
}

/** Adds an Apollo company to ISAC and enriches it. Spends credits, so never retried. */
export function useImportCompany() {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: ProspectCompany) =>
      required(await authedPost<ProspectImported>(urls.prospectImportCompany, await getAccessToken(), importBody(c)), "import"),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["isac", "companies", "list"] }),
  });
}

/** Reveals an Apollo person and adds them to ISAC as a prospect. Spends credits, so never retried. */
export function usePromotePerson() {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: ProspectPerson) =>
      required(await authedPost<ProspectPromoted>(urls.prospectPromotePerson, await getAccessToken(), promoteBody(p)), "lead"),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["isac", "leads", "list"] }),
  });
}

/** Every match, a page of 100 at a time, up to EXPORT_CAP. */
export function useFetchAllProspects() {
  const { getAccessToken } = useBase();
  return async (state: SearchState, onProgress: (n: number) => void): Promise<Row[]> => {
    const rows: Row[] = [];
    for (let p = 1; rows.length < EXPORT_CAP; p++) {
      onProgress(rows.length);
      const { url, body } = searchRequest(state, p, EXPORT_PAGE);
      const page = required(await authedPost<ProspectPage<Row>>(url, await getAccessToken(), body), "results");
      rows.push(...page.items);
      if (page.items.length < EXPORT_PAGE || rows.length >= page.total) break;
    }
    return rows.slice(0, EXPORT_CAP);
  };
}

// ISAC makes about one Apollo call per company, so ten at a time stays inside every timeout.
const LIST_CHUNK = 10;

export interface ApolloListResult {
  created: number;
  failed: number;
  /** Set when a chunk failed: the run stops there, keeping what was saved. */
  error: string | null;
}

/** Saves companies to a named Apollo list. Free, but a write, so never retried. */
export function useSaveApolloList() {
  const { getAccessToken } = useBase();
  return async (name: string, rows: ProspectCompany[], onProgress: (n: number) => void): Promise<ApolloListResult> => {
    let created = 0;
    let failed = 0;
    for (let i = 0; i < rows.length; i += LIST_CHUNK) {
      const chunk = rows.slice(i, i + LIST_CHUNK);
      try {
        const r = required(
          await authedPost<ApolloListSaved>(urls.prospectSaveApolloList, await getAccessToken(), {
            name,
            companies: chunk.map((c) => ({ name: c.name, domain: c.domain || undefined })),
          }),
          "list result",
        );
        created += r.created;
        failed += r.failed.length;
      } catch (e) {
        return { created, failed, error: isacErrorMessage(e) };
      }
      onProgress(i + chunk.length);
    }
    return { created, failed, error: null };
  };
}

export interface ApolloBulk {
  done: number;
  total: number;
  ok: number;
  failed: number;
  running: boolean;
}

/** Adds Apollo rows to ISAC one by one. Each add spends credits, so a failure is counted, never retried. */
export function useApolloBulkAdd(onAdded: (key: string, id: number | null) => void) {
  const importCompany = useImportCompany();
  const promotePerson = usePromotePerson();
  const [run, setRun] = useState<ApolloBulk | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const start = async (rows: { key: string; row: Row }[], tab: SearchTab) => {
    if (rows.length === 0) return;
    let ok = 0;
    let failed = 0;
    setRun({ done: 0, total: rows.length, ok, failed, running: true });
    for (let i = 0; i < rows.length; i++) {
      if (!alive.current) return;
      const { key, row } = rows[i];
      try {
        onAdded(
          key,
          tab === "companies"
            ? (await importCompany.mutateAsync(row as ProspectCompany)).company_id
            : (await promotePerson.mutateAsync(row as ProspectPerson)).sf_lead_id,
        );
        ok += 1;
      } catch {
        failed += 1;
      }
      if (alive.current) setRun({ done: i + 1, total: rows.length, ok, failed, running: i + 1 < rows.length });
    }
  };

  return { run, start, dismiss: () => setRun(null) };
}
