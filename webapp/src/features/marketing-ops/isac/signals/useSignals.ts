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

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { useBase } from "../api/useIsac";

export interface SignalPage<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export type SignalUrl = (params: URLSearchParams) => string;

/** One LinkedIn ad (creative) from GET /linkedin/stats/ads. */
export interface LinkedInAd {
  id: number;
  name: string | null;
  campaign_name: string | null;
  status: string | null;
  is_serving: boolean;
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  ad_url: string | null;
}

// The URL carries every parameter, so it is the cache key: two filter sets are two caches.
const key = (url: string) => ["isac", "signals", url] as const;

export function useSignalPage<T>(url: SignalUrl, params: URLSearchParams, enabled = true) {
  const { getAccessToken, ready } = useBase();
  const href = url(params);
  return useQuery<SignalPage<T>>({
    queryKey: key(href),
    enabled: ready && enabled,
    queryFn: async () => authedGet<SignalPage<T>>(href, await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}

/** A table's row count, for a tab label, without loading its rows. */
export function useSignalTotal(url: SignalUrl): number | undefined {
  return useSignalPage<unknown>(url, new URLSearchParams({ page: "1", page_size: "1" })).data?.total;
}

export function useLinkedInStatCampaigns() {
  const { getAccessToken, ready } = useBase();
  return useQuery<{ id: number; name: string }[]>({
    queryKey: key(urls.linkedinStatCampaigns),
    enabled: ready,
    queryFn: async () => authedGet(urls.linkedinStatCampaigns, await getAccessToken()),
    retry: httpRetry,
  });
}

export function useCampaignAds(campaignId: number) {
  return useSignalPage<LinkedInAd>(
    urls.signals.linkedinAds,
    new URLSearchParams({ campaign_id: String(campaignId), page_size: "100" }),
  );
}
