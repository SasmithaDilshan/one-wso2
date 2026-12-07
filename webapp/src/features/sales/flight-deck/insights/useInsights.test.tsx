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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { DEFAULT_FILTERS, type InsightsFilters } from "./insightsFilters";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ get: vi.fn(), ready: true }));
vi.mock("@api/http", () => ({
  authedGet: mocks.get,
  HttpError: class HttpError extends Error {
    constructor(public status = 0) {
      super(`HTTP ${status}`);
    }
  },
}));
vi.mock("@config/apiConfig", () => ({
  flightDeckServiceUrls: {
    analytics: (part: string, query: string) => `https://fd.test/analytics/summary${part ? `/${part}` : ""}${query}`,
    analyticsRoutes: () => "https://fd.test/analytics/routes",
  },
}));
vi.mock("../api/useFlightDeckHome", () => ({ useFlightDeckBasis: () => ({ getAccessToken: async () => "tok", userSub: "u1", ready: mocks.ready }) }));

import { failedCardBlocksExport, useActivityHeatmap, useContentPerformance, useInsightsExport, useInsightsRoutes, useLeaderboard, useTopContent, useTotals, useTrends } from "./useInsights";

let client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const filters = (over: Partial<InsightsFilters> = {}): InsightsFilters => ({ ...DEFAULT_FILTERS, ...over });

beforeEach(() => {
  mocks.get.mockReset();
  mocks.ready = true;
  client = new QueryClient();
});

const totalsAnswer = { totalViews: 5, totalUniqueViews: 2, totalUniqueVisitorDetails: [], totalTimeSpentSeconds: 60, totalEngagements: 8, avgActionsPerVisit: 1.6 };

describe("the requests", () => {
  it("asks the totals at their own address with the period and the viewer's time zone", async () => {
    mocks.get.mockResolvedValue(totalsAnswer);
    const { result } = renderHook(() => useTotals(filters()), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const url = new URL(mocks.get.mock.calls[0][0] as string);
    expect(url.pathname).toBe("/analytics/summary/totals");
    expect(url.searchParams.get("startDate")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(url.searchParams.get("endDate")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(url.searchParams.get("timezoneOffsetMinutes")).toBe(String(-new Date().getTimezoneOffset()));
    expect(mocks.get.mock.calls[0][1]).toBe("tok");
    expect(result.current.data).toMatchObject({ totalViews: 5, uniqueVisitors: 2, actions: 8 });
  });

  it("asks each card at its own part, with its ranking", async () => {
    mocks.get.mockResolvedValue([]);
    const f = filters({ regions: ["NA"], pageRoute: "/products" });
    renderHook(() => useTopContent(f, "uniqueViews"), { wrapper });
    renderHook(() => useLeaderboard(f, "visits"), { wrapper });
    renderHook(() => useTrends(f), { wrapper });
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(3));
    const urls = mocks.get.mock.calls.map((c) => new URL(c[0] as string));
    expect(urls.map((u) => u.pathname).sort()).toEqual(["/analytics/summary/leaderboard", "/analytics/summary/top-content", "/analytics/summary/trends"]);
    const content = urls.find((u) => u.pathname.endsWith("top-content"));
    expect(content?.searchParams.get("sortBy")).toBe("uniqueViews");
    expect(content?.searchParams.get("region")).toBe("NA");
    expect(content?.searchParams.get("pageRoute")).toBe("/products");
    expect(urls.find((u) => u.pathname.endsWith("trends"))?.searchParams.has("sortBy")).toBe(false);
  });

  it("asks again, not from memory, for a different filter", async () => {
    mocks.get.mockResolvedValue(totalsAnswer);
    const { result, rerender } = renderHook(({ f }) => useTotals(f), { wrapper, initialProps: { f: filters() } });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    rerender({ f: filters({ teams: ["SALES"] }) });
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
    expect(new URL(mocks.get.mock.calls[1][0] as string).searchParams.get("team")).toBe("SALES");
  });

  it("falls back to the full summary, for the same numbers, while the backend has no totals address yet", async () => {
    const HttpError = (await import("@api/http")).HttpError as unknown as new (status: number) => Error;
    mocks.get.mockRejectedValueOnce(new HttpError(404)).mockResolvedValueOnce(totalsAnswer);
    const { result } = renderHook(() => useTotals(filters()), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(new URL(mocks.get.mock.calls[0][0] as string).pathname).toBe("/analytics/summary/totals");
    expect(new URL(mocks.get.mock.calls[1][0] as string).pathname).toBe("/analytics/summary");
    expect(result.current.data?.totalViews).toBe(5);
  });

  it("doesn't fall back for any other failure, and doesn't for a card that has no fallback", async () => {
    const HttpError = (await import("@api/http")).HttpError as unknown as new (status: number) => Error;
    mocks.get.mockRejectedValue(new HttpError(500));
    const { result } = renderHook(() => useTotals(filters()), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 8000 });
    expect(mocks.get.mock.calls.every((c) => new URL(c[0] as string).pathname === "/analytics/summary/totals")).toBe(true);
    mocks.get.mockReset().mockRejectedValue(new HttpError(404));
    const cards = renderHook(() => useTrends(filters()), { wrapper });
    await waitFor(() => expect(cards.result.current.isError).toBe(true), { timeout: 8000 });
    expect(mocks.get.mock.calls.every((c) => new URL(c[0] as string).pathname === "/analytics/summary/trends")).toBe(true);
  });

  it("asks nothing before the sign-in is ready", () => {
    mocks.ready = false;
    renderHook(() => useTotals(filters()), { wrapper });
    expect(mocks.get).not.toHaveBeenCalled();
  });
});

describe("a bad answer", () => {
  it("is an error, never a zero", async () => {
    mocks.get.mockResolvedValue({ ...totalsAnswer, totalViews: "lots" });
    const { result } = renderHook(() => useTotals(filters()), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 8000 });
    expect(result.current.data).toBeUndefined();
  });

  it("reads the page list", async () => {
    mocks.get.mockResolvedValue([{ routeId: 3, parentId: null, path: "/products", menuItem: "Products", routeOrder: 1 }]);
    const { result } = renderHook(() => useInsightsRoutes(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[0]).toMatchObject({ path: "/products", label: "Products" });
    expect(mocks.get.mock.calls[0][0]).toBe("https://fd.test/analytics/routes");
  });
});

describe("the heat map", () => {
  it("is asked for at its own address, and read as slots", async () => {
    mocks.get.mockResolvedValue([{ dayOfWeek: "Tuesday", hourOfDay: 9, visitCount: 40 }]);
    const { result } = renderHook(() => useActivityHeatmap(filters({ pageRoute: "/products" })), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const url = new URL(mocks.get.mock.calls[0][0] as string);
    expect(url.pathname).toBe("/analytics/summary/activity-heatmap");
    expect(url.searchParams.get("pageRoute")).toBe("/products");
    expect(url.searchParams.get("timezoneOffsetMinutes")).toBe(String(-new Date().getTimezoneOffset()));
    expect(result.current.data).toEqual([{ dayOfWeek: "Tuesday", hour: 9, count: 40 }]);
  });

  it("is an error, never an empty week, when a slot is not one", async () => {
    mocks.get.mockResolvedValue([{ dayOfWeek: "Funday", hourOfDay: 9, visitCount: 40 }]);
    const { result } = renderHook(() => useActivityHeatmap(filters()), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 8000 });
    expect(result.current.data).toBeUndefined();
  });
});

describe("the export's reads", () => {
  const answers: Record<string, unknown> = {
    totals: totalsAnswer,
    trends: [],
    "top-content": [],
    leaderboard: [],
    "regional-time": [],
    "peak-activity": [],
    "activity-heatmap": [{ dayOfWeek: "Monday", hourOfDay: 8, visitCount: 2 }],
    "top-searches": [],
  };
  const answer = (failOn?: { part: string; status: number }) => (url: string) => {
    const part = new URL(url).pathname.replace("/analytics/summary/", "").replace("/analytics/summary", "totals");
    if (failOn && part === failOn.part) {
      const HttpError = (globalThis as unknown as { __HttpError: new (s: number) => Error }).__HttpError;
      return Promise.reject(new HttpError(failOn.status));
    }
    return Promise.resolve(answers[part]);
  };

  beforeEach(async () => {
    (globalThis as unknown as { __HttpError: unknown }).__HttpError = (await import("@api/http")).HttpError;
  });

  it("asks every card afresh, each with its own filter and the ranking a file opens with", async () => {
    mocks.get.mockImplementation(answer());
    const { result } = renderHook(() => useInsightsExport(), { wrapper });
    const own = filters({ teams: ["SALES"] });
    const data = await result.current(filters(), (id) => (id === "content" ? own : filters()));
    expect(mocks.get).toHaveBeenCalledTimes(8);
    const byPart = Object.fromEntries(mocks.get.mock.calls.map((c) => { const u = new URL(c[0] as string); return [u.pathname.split("/").pop(), u]; }));
    expect(byPart["top-content"].searchParams.get("team")).toBe("SALES");
    expect(byPart["top-content"].searchParams.get("sortBy")).toBe("totalViews");
    expect(byPart.leaderboard.searchParams.get("sortBy")).toBe("actions");
    expect(byPart["regional-time"].searchParams.get("sortBy")).toBe("totalVisits");
    expect(byPart.trends.searchParams.has("team")).toBe(false);
    expect(data.heatmap).toEqual([{ dayOfWeek: "Monday", hour: 8, count: 2 }]);
    expect(data.totals.totalViews).toBe(5);
  });

  it("goes on without the heat map when the backend doesn't have it yet, and says so by leaving it null", async () => {
    mocks.get.mockImplementation(answer({ part: "activity-heatmap", status: 404 }));
    const { result } = renderHook(() => useInsightsExport(), { wrapper });
    const data = await result.current(filters(), () => filters());
    expect(data.heatmap).toBeNull();
    expect(data.totals.totalViews).toBe(5);
  });

  it("fails as a whole when any other part fails, or the heat map fails for another reason", async () => {
    const { result } = renderHook(() => useInsightsExport(), { wrapper });
    mocks.get.mockImplementation(answer({ part: "top-searches", status: 500 }));
    await expect(result.current(filters(), () => filters())).rejects.toBeDefined();
    mocks.get.mockImplementation(answer({ part: "activity-heatmap", status: 500 }));
    await expect(result.current(filters(), () => filters())).rejects.toBeDefined();
    mocks.get.mockImplementation(answer({ part: "trends", status: 404 }));
    await expect(result.current(filters(), () => filters())).rejects.toBeDefined();
  });
});

describe("one content's numbers", () => {
  const row = (contentId: number) => ({ contentId, title: `Content ${contentId}`, previewClicks: 2, outlinkClicks: 1, totalViews: 9, uniqueViews: 4, uniqueVisitorDetails: [] });

  it("asks the top-content address for that one content over the last 30 days, and reads its row", async () => {
    mocks.get.mockResolvedValue([row(7)]);
    const { result } = renderHook(() => useContentPerformance(7, true), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const url = new URL(mocks.get.mock.calls[0][0] as string);
    expect(url.pathname).toBe("/analytics/summary/top-content");
    expect(url.searchParams.get("contentId")).toBe("7");
    expect(url.searchParams.get("sortBy")).toBe("totalViews");
    expect(url.searchParams.get("startDate")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(url.searchParams.get("endDate")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.current.data).toMatchObject({ contentId: 7, totalViews: 9, uniqueViews: 4 });
  });

  it("is null, not an error, when the content had no views", async () => {
    mocks.get.mockResolvedValue([]);
    const { result } = renderHook(() => useContentPerformance(7, true), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("is an error when the backend answers with other contents' numbers, as one that can't look up one content does", async () => {
    mocks.get.mockResolvedValue([row(1), row(2), row(7)]);
    const { result } = renderHook(() => useContentPerformance(7, true), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 8000 });
    expect(result.current.data).toBeUndefined();
  });

  it("is read again every time it is opened, not taken from a copy that is up to a minute old", async () => {
    mocks.get.mockResolvedValue([row(7)]);
    const first = renderHook(() => useContentPerformance(7, true), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();
    mocks.get.mockResolvedValue([{ ...row(7), totalViews: 11, outlinkClicks: 3 }]);
    const second = renderHook(() => useContentPerformance(7, true), { wrapper });
    await waitFor(() => expect(second.result.current.data?.totalViews).toBe(11));
    expect(second.result.current.data?.previewClicks).toBe(2);
    expect(second.result.current.data?.outlinkClicks).toBe(3);
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it("asks nothing when it isn't wanted", () => {
    renderHook(() => useContentPerformance(7, false), { wrapper });
    expect(mocks.get).not.toHaveBeenCalled();
  });
});

describe("which failed cards stop the export", () => {
  const card = (part: string, status: string, error: unknown = null) => ({ queryKey: ["fd", "u1", "insights", part, "q"], state: { status, error } });
  it("lets a backend without the heatmap through, and stops for every other failure", async () => {
    const HttpError = (await import("@api/http")).HttpError as unknown as new (status: number) => Error;
    expect(failedCardBlocksExport(card("activity-heatmap", "error", new HttpError(404)))).toBe(false);
    expect(failedCardBlocksExport(card("activity-heatmap", "error", new HttpError(500)))).toBe(true);
    expect(failedCardBlocksExport(card("trends", "error", new HttpError(404)))).toBe(true);
    expect(failedCardBlocksExport(card("trends", "success"))).toBe(false);
  });
});
