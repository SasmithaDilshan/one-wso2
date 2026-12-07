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
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { CLIENT_NAME, eventBody, getSessionId, refreshInsights } from "./analyticsEvents";
import { ROOT } from "./flightDeckClient";

beforeEach(() => window.sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("getSessionId", () => {
  it("makes an id for the tab, and gives the same one again, even after a reload (the stored one is read)", () => {
    const first = getSessionId();
    expect(first).toMatch(/^sess_[a-z0-9]+_\d+$/);
    expect(getSessionId()).toBe(first);
    expect(window.sessionStorage.getItem("flight-deck-analytics-session")).toBe(first);
  });
  it("keeps to the backend's limit of 100 characters", () => {
    expect(getSessionId().length).toBeLessThanOrEqual(100);
  });
  it("uses the stored id of a tab that was already going", () => {
    window.sessionStorage.setItem("flight-deck-analytics-session", "sess_earlier_1");
    expect(getSessionId()).toBe("sess_earlier_1");
  });
  it("still gives one, the same each time, when the browser won't store it", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const a = getSessionId();
    expect(a).toMatch(/^sess_/);
    expect(getSessionId()).toBe(a);
  });
});

describe("eventBody", () => {
  it("has the kind, the content, the session and the details with the time and where it came from", () => {
    const body = eventBody("VIEW", 7, { title: "A", verifiedView: true });
    expect(body).toMatchObject({ eventType: "VIEW", contentId: 7, sessionId: getSessionId() });
    expect(body.metadata).toMatchObject({ title: "A", verifiedView: true, client: CLIENT_NAME });
    expect(Date.parse((body.metadata as { timestamp: string }).timestamp)).not.toBeNaN();
  });
  it("has no content for an event that isn't about one", () => {
    expect(eventBody("SEARCH", null, { query: "x" }).contentId).toBeNull();
  });
  it("uses the session a recovered event brings, and lets the details have their own timestamp", () => {
    const body = eventBody("SESSION_TIME", null, { timestamp: "2026-01-01T00:00:00.000Z" }, "sess_old_9");
    expect(body.sessionId).toBe("sess_old_9");
    expect((body.metadata as { timestamp: string }).timestamp).toBe("2026-01-01T00:00:00.000Z");
  });
});

describe("refreshInsights", () => {
  it("makes the Insights numbers on screen read again, and leaves everything else and other accounts alone", async () => {
    const client = new QueryClient();
    const reads = { mine: 0, feed: 0, theirs: 0 };
    const watch = (key: unknown[], name: keyof typeof reads) =>
      new QueryObserver(client, { queryKey: key, queryFn: async () => { reads[name] += 1; return name; }, staleTime: Infinity }).subscribe(() => undefined);
    const stops = [watch([ROOT, "u1", "insights", "content-performance", 7], "mine"), watch([ROOT, "u1", "feed"], "feed"), watch([ROOT, "u2", "insights", "totals"], "theirs")];
    // Wait until each has been read and settled: a refresh during the first read is a different case.
    await vi.waitFor(() => {
      expect(reads).toEqual({ mine: 1, feed: 1, theirs: 1 });
      for (const key of [[ROOT, "u1", "insights", "content-performance", 7], [ROOT, "u1", "feed"], [ROOT, "u2", "insights", "totals"]]) expect(client.getQueryState(key)?.status).toBe("success");
    });
    refreshInsights(client, "u1");
    await vi.waitFor(() => expect(reads.mine).toBe(2));
    // Give anything else the chance to be read, and see it isn't.
    await new Promise((r) => setTimeout(r, 50));
    expect(reads).toEqual({ mine: 2, feed: 1, theirs: 1 });
    stops.forEach((stop) => stop());
  });
});
