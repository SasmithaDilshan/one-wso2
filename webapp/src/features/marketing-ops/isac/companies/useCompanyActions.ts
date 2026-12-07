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

// Company actions. Previews, discovery and reveals reach paid providers, and the rest
// write to ISAC, Salesforce or LinkedIn audiences, so every one is a mutation: run
// once when asked, never retried.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet, authedPost, authedPut } from "@api/http";
import { httpRetry } from "@api/errors";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { required, runPollInterval, useBase } from "../api/useIsac";
import { isacErrorMessage } from "../lib/isacError";
import type {
  IsacCompanyBulkRun,
  IsacCompanyContacts,
  IsacCompanyPreview,
  IsacCompanyProfile,
  IsacCompanyReo,
  IsacDiscoverResult,
  IsacDiscoveredContact,
  IsacRevealEstimate,
  IsacRevealResult,
} from "./companyTypes";

const ROOT = ["isac", "companies"] as const;
const validId = (id: number) => Number.isInteger(id) && id > 0;

function useInvalidateCompany(id: number) {
  const qc = useQueryClient();
  return () => {
    for (const part of ["profile", "enrichment", "contacts", "reo", "leads"]) {
      void qc.invalidateQueries({ queryKey: [...ROOT, part, id] });
    }
    void qc.invalidateQueries({ queryKey: [...ROOT, "history", id] });
    void qc.invalidateQueries({ queryKey: [...ROOT, "list"] });
  };
}

// ---- contacts --------------------------------------------------------------

export function useIsacCompanyContacts(id: number) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacCompanyContacts>({
    queryKey: [...ROOT, "contacts", id],
    enabled: ready && validId(id),
    queryFn: async () => authedGet<IsacCompanyContacts>(urls.companyContacts(id), await getAccessToken()),
    retry: httpRetry,
  });
}

const toSaved = (c: IsacDiscoveredContact) => ({
  first_name: c.first_name,
  last_name: c.last_name,
  job_title: c.job_title,
  source: c.source,
  external_id: c.external_id,
  has_email: c.has_email || false,
  has_phone: c.has_phone || false,
  has_direct_phone: c.has_direct_phone,
  has_mobile_phone: c.has_mobile_phone,
  seniority: c.seniority,
  match_confidence: c.match_confidence,
  email_status: c.email_status,
  direct_phone_do_not_call: c.direct_phone_do_not_call,
  mobile_phone_do_not_call: c.mobile_phone_do_not_call,
  last_refreshed_at: c.last_refreshed_at,
});

export interface CompanyEnrichLookup {
  preview: IsacCompanyPreview;
  /** Contacts found and saved; null when discovery didn't run (no domain) or failed. */
  savedContacts: number | null;
  discovery: "saved" | "cached" | "none" | "skipped" | "failed";
  discoveryError?: string;
}

/** The Enrich step: a live field lookup, plus contact discovery whose finds are saved
 * straight away, as ISAC does. A discovery failure doesn't sink the field lookup. */
export function useLookUpCompanyEnrichment(id: number) {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ hasDomain }: { hasDomain: boolean }): Promise<CompanyEnrichLookup> => {
      const token = await getAccessToken();
      const [preview, discovered] = await Promise.all([
        authedPost<IsacCompanyPreview>(urls.companyEnrichPreview(id), token, {}).then((p) => required(p, "preview")),
        hasDomain
          ? authedPost<IsacDiscoverResult>(urls.contactDiscover(id), token, {}).then(
              (d) => ({ ok: true as const, d }),
              (err: unknown) => ({ ok: false as const, err }),
            )
          : Promise.resolve(null),
      ]);
      if (discovered === null) return { preview, savedContacts: null, discovery: "skipped" };
      if (!discovered.ok) {
        return { preview, savedContacts: null, discovery: "failed", discoveryError: isacErrorMessage(discovered.err) };
      }
      const found = discovered.d?.contacts ?? [];
      if (found.length === 0) {
        return { preview, savedContacts: 0, discovery: discovered.d?.status === "cached" ? "cached" : "none" };
      }
      try {
        await authedPost(urls.contactSave, token, {
          company_id: id,
          contacts: found.map(toSaved),
          total_available: discovered.d?.total_available ?? null,
          provider_totals: discovered.d?.provider_totals ?? {},
        });
      } catch (err) {
        return { preview, savedContacts: null, discovery: "failed", discoveryError: `Saving the contacts failed. ${isacErrorMessage(err)}` };
      }
      return { preview, savedContacts: found.length, discovery: "saved" };
    },
    // The profile carries the Contacts tab's count.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [...ROOT, "contacts", id] });
      void qc.invalidateQueries({ queryKey: [...ROOT, "profile", id] });
    },
  });
}

export function useApplyCompanyEnrichment(id: number) {
  const { getAccessToken } = useBase();
  const invalidate = useInvalidateCompany(id);
  return useMutation({
    mutationFn: async (selections: { field: string; value: unknown; source: string }[]) =>
      authedPost<unknown>(urls.companyEnrichApply, await getAccessToken(), { company_id: id, selections }),
    onSuccess: invalidate,
  });
}

export function useRevealEstimate() {
  const { getAccessToken } = useBase();
  return useMutation({
    mutationFn: async (contactIds: number[]) =>
      required(
        await authedPost<IsacRevealEstimate>(urls.contactRevealEstimate, await getAccessToken(), { contact_ids: contactIds }),
        "estimate",
      ),
  });
}

/** Contacts can span companies (Ask AI's discovered people); each one's list is refreshed. */
export function useRevealContacts(companyId: number | number[]) {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (contactIds: number[]) =>
      required(
        await authedPost<IsacRevealResult>(urls.contactRevealBulk, await getAccessToken(), { contact_ids: contactIds }),
        "reveal result",
      ),
    onSettled: () => {
      for (const id of Array.isArray(companyId) ? companyId : [companyId]) void qc.invalidateQueries({ queryKey: [...ROOT, "contacts", id] });
    },
  });
}

// ---- ads and Salesforce ----------------------------------------------------

export function useSetAdExclusion(id: number) {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (exclude: boolean) =>
      required(
        await authedPut<{ exclude_from_ads: boolean }>(urls.companyAdExclusion(id), await getAccessToken(), { exclude }),
        "exclusion",
      ),
    onSuccess: ({ exclude_from_ads }) => {
      qc.setQueryData<IsacCompanyProfile>([...ROOT, "profile", id], (p) => (p ? { ...p, exclude_from_ads } : p));
    },
  });
}

/** Queues the company for Salesforce's CRM upload; follow the run with useIsacSyncRun. */
export function useSyncCompanyToSalesforce(id: number) {
  const { getAccessToken } = useBase();
  return useMutation({
    mutationFn: async () =>
      required(await authedPost<{ run_id: string }>(urls.companySync, await getAccessToken(), { company_ids: [id] }), "run id")
        .run_id,
  });
}

// ---- Reo.dev ---------------------------------------------------------------

export function useIsacCompanyReo(id: number) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacCompanyReo>({
    queryKey: [...ROOT, "reo", id],
    enabled: ready && validId(id),
    queryFn: async () => authedGet<IsacCompanyReo>(urls.companyReo(id), await getAccessToken()),
    retry: httpRetry,
  });
}

export function usePromoteReoLead(companyId: number) {
  const { getAccessToken } = useBase();
  const invalidate = useInvalidateCompany(companyId);
  return useMutation({
    mutationFn: async (reoLeadId: number) =>
      required(
        await authedPost<{ status: string; created: boolean }>(urls.reoLeadPromote(reoLeadId), await getAccessToken(), {}),
        "promotion",
      ),
    onSuccess: invalidate,
  });
}

// ---- bulk enrichment -------------------------------------------------------

export const MAX_COMPANY_BULK = 200;

export function useStartCompanyBulkEnrich() {
  const { getAccessToken } = useBase();
  return useMutation({
    mutationFn: async (companyIds: number[]) =>
      required(
        await authedPost<{ run_id: string; total: number }>(urls.companyBulkEnrich, await getAccessToken(), {
          company_ids: companyIds.slice(0, MAX_COMPANY_BULK),
        }),
        "run id",
      ),
  });
}

export function useCompanyBulkRun(runId: string | null) {
  const { getAccessToken, ready } = useBase();
  const qc = useQueryClient();
  return useQuery<IsacCompanyBulkRun>({
    queryKey: [...ROOT, "bulk", runId ?? ""],
    enabled: ready && runId !== null,
    queryFn: async () => {
      const run = await authedGet<IsacCompanyBulkRun>(urls.companyBulkEnrichRun(runId!), await getAccessToken());
      // Not ROOT: that includes this query, which would refetch, finish and invalidate again.
      if (run.status !== "running") {
        for (const part of ["list", "counts", "profile", "enrichment"]) void qc.invalidateQueries({ queryKey: [...ROOT, part] });
      }
      return run;
    },
    refetchInterval: (query) => runPollInterval(query.state),
    retry: httpRetry,
  });
}
