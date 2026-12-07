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

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedDeleteJson, authedGet, authedPost } from "@api/http";
import { httpRetry } from "@api/errors";
import { isacServiceUrls as urls } from "@config/apiConfig";
import type { IsacLeadPage } from "../api/isacTypes";
import { required, useBase } from "../api/useIsac";
import type {
  IsacCompanyCounts,
  IsacCompanyEngagement,
  IsacCompanyEnrichment,
  IsacCompanyPage,
  IsacCompanyProfile,
  IsacFollowStatus,
} from "./companyTypes";

const ROOT = ["isac", "companies"] as const;
const KEY = {
  list: (qs: string) => [...ROOT, "list", qs] as const,
  counts: (qs: string) => [...ROOT, "counts", qs] as const,
  profile: (id: number) => [...ROOT, "profile", id] as const,
  engagement: (id: number, qs: string) => [...ROOT, "engagement", id, qs] as const,
  enrichment: (id: number) => [...ROOT, "enrichment", id] as const,
  leads: (id: number) => [...ROOT, "leads", id] as const,
  follow: (id: number) => [...ROOT, "follow", id] as const,
};

const validId = (id: number) => Number.isInteger(id) && id > 0;

export function useIsacCompanies(params: URLSearchParams) {
  const { getAccessToken, ready } = useBase();
  const qs = params.toString();
  return useQuery<IsacCompanyPage>({
    queryKey: KEY.list(qs),
    enabled: ready,
    queryFn: async () => authedGet<IsacCompanyPage>(urls.companyList(params), await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}

export function useIsacCompanyCounts(params: URLSearchParams) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacCompanyCounts>({
    queryKey: KEY.counts(params.toString()),
    enabled: ready,
    queryFn: async () => authedGet<IsacCompanyCounts>(urls.companyCounts(params), await getAccessToken()),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: httpRetry,
  });
}

export function useIsacCompanyProfile(id: number) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacCompanyProfile>({
    queryKey: KEY.profile(id),
    enabled: ready && validId(id),
    queryFn: async () => authedGet<IsacCompanyProfile>(urls.companyProfile(id), await getAccessToken()),
    retry: httpRetry,
  });
}

/** `from`/`to` (YYYY-MM-DD) narrow the LinkedIn figures; ISAC recomputes every total for the period. */
export function useIsacCompanyEngagement(id: number, from: string, to: string) {
  const { getAccessToken, ready } = useBase();
  const params = new URLSearchParams();
  if (from) params.set("li_from", from);
  if (to) params.set("li_to", to);
  return useQuery<IsacCompanyEngagement>({
    queryKey: KEY.engagement(id, params.toString()),
    enabled: ready && validId(id),
    queryFn: async () => authedGet<IsacCompanyEngagement>(urls.companyEngagement(id, params), await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}

export function useIsacCompanyEnrichment(id: number) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacCompanyEnrichment>({
    queryKey: KEY.enrichment(id),
    enabled: ready && validId(id),
    queryFn: async () => authedGet<IsacCompanyEnrichment>(urls.companyEnrichment(id), await getAccessToken()),
    retry: httpRetry,
  });
}

/** The company's leads, for its journey. ISAC caps a page at 200. */
export function useIsacCompanyLeads(id: number) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacLeadPage>({
    queryKey: KEY.leads(id),
    enabled: ready && validId(id),
    queryFn: async () =>
      authedGet<IsacLeadPage>(
        urls.leadList(new URLSearchParams({ company_id: String(id), page_size: "200" })),
        await getAccessToken(),
      ),
    retry: httpRetry,
  });
}

export function useIsacCompanyFollow(id: number) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacFollowStatus>({
    queryKey: KEY.follow(id),
    enabled: ready && validId(id),
    queryFn: async () => authedGet<IsacFollowStatus>(urls.companyFollow(id), await getAccessToken()),
    retry: httpRetry,
  });
}

/** Follow or unfollow. Never retried; the answer replaces the cached status. */
export function useSetIsacCompanyFollow(id: number) {
  const { getAccessToken } = useBase();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (follow: boolean) => {
      const token = await getAccessToken();
      const status = follow
        ? await authedPost<IsacFollowStatus>(urls.companyFollow(id), token, {})
        : await authedDeleteJson<IsacFollowStatus>(urls.companyFollow(id), token, undefined);
      return required(status, "follow status");
    },
    onSuccess: (status) => {
      qc.setQueryData(KEY.follow(id), status);
      // The Dashboard's followed accounts and a Following-filtered list both move.
      void qc.invalidateQueries({ queryKey: ["isac", "follows"] });
      void qc.invalidateQueries({ queryKey: [...ROOT, "list"] });
    },
  });
}
