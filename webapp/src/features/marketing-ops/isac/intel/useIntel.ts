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
import { authedGet, authedPost } from "@api/http";
import { httpRetry } from "@api/errors";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { required, useBase } from "../api/useIsac";
import type { CompetitiveAlerts, CompetitiveTrends, G2SignalAnalytics, IsacReoLeadPage } from "./intelTypes";

const REO = ["isac", "reo-leads"] as const;
const G2 = ["isac", "g2-intel"] as const;

// ---- Reo leads -------------------------------------------------------------

export function useIsacReoLeads(params: URLSearchParams) {
  const { getAccessToken, ready } = useBase();
  return useQuery<IsacReoLeadPage>({
    queryKey: [...REO, params.toString()],
    enabled: ready,
    queryFn: async () => authedGet<IsacReoLeadPage>(urls.reoLeads(params), await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}

// A promotion makes or links a first-party lead, so the lead screens move too.
function useAfterReoChange() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: REO });
    void qc.invalidateQueries({ queryKey: ["isac", "leads"] });
    void qc.invalidateQueries({ queryKey: ["isac", "companies", "reo"] });
  };
}

export function usePromoteReoLeadFromList() {
  const { getAccessToken } = useBase();
  const after = useAfterReoChange();
  return useMutation({
    mutationFn: async (reoLeadId: number) =>
      required(
        await authedPost<{ status: string; created: boolean }>(urls.reoLeadPromote(reoLeadId), await getAccessToken(), {}),
        "promotion",
      ),
    onSuccess: after,
  });
}

export function useDismissReoLead() {
  const { getAccessToken } = useBase();
  const after = useAfterReoChange();
  return useMutation({
    mutationFn: async (reoLeadId: number) => authedPost<unknown>(urls.reoLeadDismiss(reoLeadId), await getAccessToken(), {}),
    onSuccess: after,
  });
}

// ---- G2 Intelligence -------------------------------------------------------

const scope = (days: number | null, product: string, extra: Record<string, string> = {}) => {
  const p = new URLSearchParams(extra);
  if (days !== null) p.set("days", String(days));
  if (product) p.set("product", product);
  return p;
};

/** Companies comparing WSO2 with competitors in the last `days`. ISAC allows up to 500; 200 is ISAC's own page. */
export function useCompetitiveAlerts(days: number, product: string) {
  const { getAccessToken, ready } = useBase();
  const params = scope(days, product, { limit: "200" });
  return useQuery<CompetitiveAlerts>({
    queryKey: [...G2, "alerts", params.toString()],
    enabled: ready,
    queryFn: async () => authedGet<CompetitiveAlerts>(urls.g2CompetitiveAlerts(params), await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}

export function useCompetitiveTrends(days: number, product: string) {
  const { getAccessToken, ready } = useBase();
  const params = scope(days, product);
  return useQuery<CompetitiveTrends>({
    queryKey: [...G2, "trends", params.toString()],
    enabled: ready,
    queryFn: async () => authedGet<CompetitiveTrends>(urls.g2CompetitiveTrends(params), await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}

export function useG2SignalAnalytics(product: string) {
  const { getAccessToken, ready } = useBase();
  const params = scope(null, product);
  return useQuery<G2SignalAnalytics>({
    queryKey: [...G2, "analytics", params.toString()],
    enabled: ready,
    queryFn: async () => authedGet<G2SignalAnalytics>(urls.g2SignalsAnalytics(params), await getAccessToken()),
    placeholderData: keepPreviousData,
    retry: httpRetry,
  });
}
