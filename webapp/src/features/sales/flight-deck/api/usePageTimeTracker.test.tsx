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


import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

vi.setConfig({ testTimeout: 20_000 });

const mocks = vi.hoisted(() => ({ post: vi.fn(), ready: true }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", () => ({ authedPost: mocks.post }));
vi.mock("./useFlightDeckHome", () => ({ useFlightDeckBasis: () => ({ userSub: "u1", ready: mocks.ready }) }));
vi.mock("@config/apiConfig", () => ({ flightDeckServiceUrls: { events: () => "https://fd.test/analytics/events" } }));

import { capRoute, MAX_ROUTE_LENGTH, usePageTimeTracker } from "./usePageTimeTracker";

let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.localStorage.clear();
  window.sessionStorage.clear();
  mocks.post.mockReset();
  mocks.ready = true;
  mocks.post.mockResolvedValue({});
  fetchSpy = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchSpy);
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const bodyOf = (call: unknown[]) => JSON.parse((call[1] as { body: string }).body) as { eventType: string; contentId: null; sessionId: string; metadata: Record<string, unknown> };

describe("page time", () => {
  it("reports the time spent as the page is left, as a running total for the visit, from this app", async () => {
    const { unmount } = renderHook(() => usePageTimeTracker("/sales/flight-deck/board"));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(30_000);
    unmount();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, { keepalive: boolean; headers: Record<string, string> }];
    expect(url).toBe("https://fd.test/analytics/events");
    expect(init.keepalive).toBe(true);
    expect(init.headers.Authorization).toBe("Bearer tok");
    const body = bodyOf(fetchSpy.mock.calls[0]);
    expect(body.eventType).toBe("SESSION_TIME");
    expect(body.contentId).toBeNull();
    expect(body.sessionId).toMatch(/^sess_/);
    expect(body.metadata).toMatchObject({ client: "one_app", pageRoute: "/sales/flight-deck/board", isRunningTotal: true, trackingType: "page_view_duration" });
    expect(Number(body.metadata.durationSeconds)).toBeGreaterThanOrEqual(25);
    expect(String(body.metadata.eventId)).toMatch(/^evt_/);
  });

  it("sends nothing, and leaves saved visits alone, when the person isn't signed in or no backend is set", async () => {
    mocks.ready = false;
    window.localStorage.setItem("flight-deck-pending-time-old", JSON.stringify({ eventId: "evt_old", pageRoute: "/", durationSeconds: 40, sessionId: "sess_old", userSub: "u1" }));
    const { unmount } = renderHook(() => usePageTimeTracker("/sales/flight-deck/board"));
    await vi.advanceTimersByTimeAsync(200_000);
    unmount();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("flight-deck-pending-time-old")).not.toBeNull();
  });

  it("sends nothing when there is no page to time", async () => {
    const { unmount } = renderHook(() => usePageTimeTracker(null));
    await vi.advanceTimersByTimeAsync(200_000);
    unmount();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("sends nothing when the page was left at once", async () => {
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(0);
    unmount();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("sends the time that has built up every three minutes, without waiting for the page to be left", async () => {
    const { unmount } = renderHook(() => usePageTimeTracker("/search"));
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 40; i++) {
      window.dispatchEvent(new Event("mousemove"));
      await vi.advanceTimersByTimeAsync(5000);
    }
    expect(mocks.post).toHaveBeenCalled();
    const body = mocks.post.mock.calls[0][2] as { metadata: { durationSeconds: number } };
    expect(body.metadata.durationSeconds).toBeGreaterThanOrEqual(180);
    unmount();
  });

  it("doesn't count while the tab is hidden", async () => {
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(0);
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    await vi.advanceTimersByTimeAsync(60_000);
    unmount();
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends the total a crashed visit left behind, once, under its own visit", async () => {
    window.localStorage.setItem("flight-deck-pending-time-evt_old", JSON.stringify({ eventId: "evt_old", pageRoute: "/must-reads", durationSeconds: 77, sessionId: "sess_old", userSub: "u1" }));
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(10);
    expect(mocks.post).toHaveBeenCalledTimes(1);
    const body = mocks.post.mock.calls[0][2] as { sessionId: string; metadata: Record<string, unknown> };
    expect(body.sessionId).toBe("sess_old");
    expect(body.metadata).toMatchObject({ eventId: "evt_old", durationSeconds: 77, pageRoute: "/must-reads", recoveredFromCrash: true });
    expect(window.localStorage.getItem("flight-deck-pending-time-evt_old")).toBeNull();
    unmount();
  });

  it("lets go of its claim on the page when it ends, so another tab can count", async () => {
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(0);
    expect(window.localStorage.getItem("flight-deck-primary-tab-/")).not.toBeNull();
    unmount();
    expect(window.localStorage.getItem("flight-deck-primary-tab-/")).toBeNull();
  });

  it("doesn't count in a tab when another tab has just claimed the page", async () => {
    window.localStorage.setItem("flight-deck-primary-tab-/", JSON.stringify({ id: "other", at: Date.now() }));
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(10_000);
    unmount();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("doesn't send another person's saved time, and leaves it for that person", async () => {
    window.localStorage.setItem("flight-deck-pending-time-evt_x", JSON.stringify({ eventId: "evt_x", pageRoute: "/", durationSeconds: 50, sessionId: "s", userSub: "someone-else" }));
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(10);
    expect(mocks.post).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("flight-deck-pending-time-evt_x")).not.toBeNull();
    unmount();
  });

  it("sends every saved visit, one each", async () => {
    ["a", "b"].forEach((id, i) => window.localStorage.setItem(`flight-deck-pending-time-evt_${id}`, JSON.stringify({ eventId: `evt_${id}`, pageRoute: "/", durationSeconds: 10 + i, sessionId: "s", userSub: "u1" })));
    const { unmount } = renderHook(() => usePageTimeTracker("/"));
    await vi.advanceTimersByTimeAsync(10);
    expect(mocks.post).toHaveBeenCalledTimes(2);
    unmount();
  });

  it("counts a page in this tab though a different page is claimed by another tab", async () => {
    window.localStorage.setItem("flight-deck-primary-tab-/search", JSON.stringify({ id: "other", at: Date.now() }));
    const { unmount } = renderHook(() => usePageTimeTracker("/sales/flight-deck/board"));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(10_000);
    unmount();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps a very long address within what the backend will store", async () => {
    const long = `/sales/flight-deck/library/page?path=${"%2Fa".repeat(200)}`;
    expect(capRoute(long)!.length).toBe(MAX_ROUTE_LENGTH);
    expect(capRoute("/sales/flight-deck")).toBe("/sales/flight-deck");
    expect(capRoute(null)).toBeNull();
    const { unmount } = renderHook(() => usePageTimeTracker(long));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(30_000);
    unmount();
    const body = bodyOf(fetchSpy.mock.calls[0]);
    expect(String(body.metadata.pageRoute).length).toBe(MAX_ROUTE_LENGTH);
  });
});
