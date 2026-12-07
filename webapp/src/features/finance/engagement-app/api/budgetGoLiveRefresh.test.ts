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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

vi.mock("@api/http", () => ({ authedGet: vi.fn() }));
vi.mock("./engagementBasis", () => ({ useEngagementBasis: () => ({}) }));

import { GO_LIVE_POLL_MS, MAX_TIMER, useBudgetGoLiveRefresh } from "./useEngagementUserInfo";

const NOW = Date.parse("2026-12-31T23:00:00Z");
const hour = 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("the go-live refresh of /user-info", () => {
  it("asks once at the go-live instant, then every minute while the server still says not enforcing", async () => {
    const refetch = vi.fn(async () => undefined);
    renderHook(() => useBudgetGoLiveRefresh({ enabled: true, enforcing: false, effectiveFrom: "2027-01-01T00:00:00Z" }, refetch));
    await act(async () => void vi.advanceTimersByTime(hour - 1000));
    expect(refetch).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(1000));
    expect(refetch).toHaveBeenCalledTimes(1);
    await act(async () => void vi.advanceTimersByTime(GO_LIVE_POLL_MS));
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it("stops asking once the server says enforcing, and never asks when there are no budgets", async () => {
    const refetch = vi.fn(async () => undefined);
    const { rerender } = renderHook(({ b }) => useBudgetGoLiveRefresh(b, refetch), { initialProps: { b: { enabled: true, enforcing: false, effectiveFrom: "2027-01-01T00:00:00Z" } as { enabled: boolean; enforcing: boolean; effectiveFrom?: string } | undefined } });
    rerender({ b: { enabled: true, enforcing: true, effectiveFrom: "2027-01-01T00:00:00Z" } });
    await act(async () => void vi.advanceTimersByTime(3 * hour));
    expect(refetch).not.toHaveBeenCalled();
    rerender({ b: undefined });
    await act(async () => void vi.advanceTimersByTime(3 * hour));
    expect(refetch).not.toHaveBeenCalled();
  });

  it("waits out a go-live further away than a timer can wait, in steps, and asks once it is due", async () => {
    const refetch = vi.fn(async () => undefined);
    const day = 24 * hour;
    // 31 days away: more than the longest timer (about 24.8 days).
    renderHook(() => useBudgetGoLiveRefresh({ enabled: true, enforcing: false, effectiveFrom: new Date(NOW + 31 * day).toISOString() }, refetch));
    await act(async () => void vi.advanceTimersByTime(MAX_TIMER));
    expect(refetch).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(31 * day - MAX_TIMER - 1000));
    expect(refetch).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(1000));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("asks a minute after the instant has passed while the server still says not enforcing", async () => {
    const refetch = vi.fn(async () => undefined);
    renderHook(() => useBudgetGoLiveRefresh({ enabled: true, enforcing: false, effectiveFrom: new Date(NOW - hour).toISOString() }, refetch));
    await act(async () => void vi.advanceTimersByTime(GO_LIVE_POLL_MS));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("sets no timer without a valid effectiveFrom", async () => {
    const refetch = vi.fn(async () => undefined);
    renderHook(() => useBudgetGoLiveRefresh({ enabled: true, enforcing: false, effectiveFrom: "not a date" }, refetch));
    renderHook(() => useBudgetGoLiveRefresh({ enabled: true, enforcing: false }, refetch));
    await act(async () => void vi.advanceTimersByTime(40 * 24 * hour));
    expect(refetch).not.toHaveBeenCalled();
  });
});
