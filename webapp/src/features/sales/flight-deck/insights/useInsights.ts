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

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { authedGet, HttpError } from "@api/http";
import { httpRetry } from "@api/errors";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { ROOT } from "../api/flightDeckClient";
import { useFlightDeckBasis } from "../api/useFlightDeckHome";
import { DEFAULT_FILTERS, insightsQuery, ymd, type InsightsFilters } from "./insightsFilters";
import type { ExportCardId, ExportData, ExportSorts } from "./exportModel";
import { parseContent, parseHeatmap, parseLeaders, parsePeaks, parseRegions, parseRoutes, parseSearches, parseTotals, parseTrends, UnexpectedAnswer } from "./insightsParse";
import type { ContentRow, ContentSort, DailyTrend, HeatCell, LeaderRow, LeaderSort, PeakRow, RegionRow, RegionSort, RouteRow, SearchRow, Totals } from "./insightsTypes";

/** Today as the viewer's own calendar says, read once a day so the period's dates and the query keys agree. */
function useToday(): Date {
  const day = ymd(new Date());
  return useMemo(() => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  }, [day]);
}

/** Falls back to the named part when the backend answers "not found"; only the headline totals have one. */
async function readPart<T>(part: string, fallback: string | undefined, query: string, token: string, parse: (raw: unknown) => T): Promise<T> {
  const get = (p: string) => authedGet<unknown>(flightDeckServiceUrls.analytics(p, query), token);
  try {
    return parse(await get(part));
  } catch (error) {
    if (fallback !== undefined && error instanceof HttpError && error.status === 404) return parse(await get(fallback));
    throw error;
  }
}

function useInsightsRead<T>(part: string, filters: InsightsFilters, sortBy: string | undefined, parse: (raw: unknown) => T, fallback?: string) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  const today = useToday();
  const query = insightsQuery(filters, today, sortBy);
  return useQuery<T>({
    queryKey: [ROOT, userSub, "insights", part, query],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      return readPart(part, fallback, query, token, parse);
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: httpRetry,
  });
}

/** Whether a failed card should stop the export: the heatmap is optional, so a backend without it ("not found") is not a failure. */
export function failedCardBlocksExport(query: { queryKey: readonly unknown[]; state: { status: string; error: unknown } }): boolean {
  if (query.state.status !== "error") return false;
  const missingHeatmap = query.queryKey[3] === "activity-heatmap" && query.state.error instanceof HttpError && query.state.error.status === 404;
  return !missingHeatmap;
}

export const useTotals = (filters: InsightsFilters) => useInsightsRead<Totals>("totals", filters, undefined, parseTotals, "");
export const useTrends = (filters: InsightsFilters) => useInsightsRead<DailyTrend[]>("trends", filters, undefined, parseTrends);
export const useTopContent = (filters: InsightsFilters, sort: ContentSort) => useInsightsRead<ContentRow[]>("top-content", filters, sort, parseContent);
export const useLeaderboard = (filters: InsightsFilters, sort: LeaderSort) => useInsightsRead<LeaderRow[]>("leaderboard", filters, sort, parseLeaders);
export const useRegional = (filters: InsightsFilters, sort: RegionSort) => useInsightsRead<RegionRow[]>("regional-time", filters, sort, parseRegions);
export const usePeakActivity = (filters: InsightsFilters) => useInsightsRead<PeakRow[]>("peak-activity", filters, undefined, parsePeaks);
export const useActivityHeatmap = (filters: InsightsFilters) => useInsightsRead<HeatCell[]>("activity-heatmap", filters, undefined, parseHeatmap);
export const useTopSearches = (filters: InsightsFilters) => useInsightsRead<SearchRow[]>("top-searches", filters, undefined, parseSearches);

const LAST_30_DAYS: InsightsFilters = { ...DEFAULT_FILTERS, period: { kind: "30d", start: "", end: "" } };

/** A backend that can't narrow to one content answers with the top ten: that is an error, since reading this content's
number from someone else's list would show a false one. */
export function useContentPerformance(contentId: number, enabled: boolean) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  const today = useToday();
  const query = `${insightsQuery(LAST_30_DAYS, today, "totalViews")}&contentId=${contentId}`;
  return useQuery<ContentRow | null>({
    queryKey: [ROOT, userSub, "insights", "content-performance", contentId, query],
    enabled: ready && enabled,
    queryFn: async () => {
      const token = await getAccessToken();
      const rows = parseContent(await authedGet<unknown>(flightDeckServiceUrls.analytics("top-content", query), token));
      if (rows.some((r) => r.contentId !== contentId)) throw new UnexpectedAnswer("this content");
      return rows[0] ?? null;
    },
    // Never taken from memory: it is one small read, and an admin opens this right after doing something to the content.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: httpRetry,
  });
}

export function useInsightsRoutes() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<RouteRow[]>({
    queryKey: [ROOT, userSub, "insights", "routes"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      return parseRoutes(await authedGet<unknown>(flightDeckServiceUrls.analyticsRoutes(), token));
    },
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: httpRetry,
  });
}

/** Asked afresh with each card's own filters, so the file can't carry a number the screen has moved past; if any part fails, the whole export does. */
export function useInsightsExport() {
  const { getAccessToken } = useFlightDeckBasis();
  const today = useToday();
  return useCallback(
    async (page: InsightsFilters, filtersFor: (id: ExportCardId) => InsightsFilters, sorts: ExportSorts = {}): Promise<ExportData> => {
      const token = await getAccessToken();
      const read = async <T,>(part: string, f: InsightsFilters, sortBy: string | undefined, parse: (raw: unknown) => T, fallback?: string): Promise<T> =>
        readPart(part, fallback, insightsQuery(f, today, sortBy), token, parse);
      const [totals, trends, content, leaders, regions, peaks, heatmap, searches] = await Promise.all([
        read("totals", page, undefined, parseTotals, ""),
        read("trends", filtersFor("trend"), undefined, parseTrends),
        read("top-content", filtersFor("content"), sorts.content ?? "totalViews", parseContent),
        read("leaderboard", filtersFor("leaders"), sorts.leaders ?? "actions", parseLeaders),
        read("regional-time", filtersFor("regions"), sorts.regions ?? "totalVisits", parseRegions),
        read("peak-activity", filtersFor("peak"), undefined, parsePeaks),
        // The heat map is an addition: a backend that doesn't have it yet answers "not found", and the file then leaves it out.
        read("activity-heatmap", filtersFor("heatmap"), undefined, parseHeatmap).catch((e: unknown) => {
          if (e instanceof HttpError && e.status === 404) return null;
          throw e;
        }),
        read("top-searches", filtersFor("searches"), undefined, parseSearches),
      ]);
      return { totals, trends, content, leaders, regions, peaks, heatmap, searches };
    },
    [getAccessToken, today],
  );
}

export { useToday };
