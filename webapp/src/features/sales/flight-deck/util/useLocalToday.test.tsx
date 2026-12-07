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
import { act, renderHook } from "@testing-library/react";
import { useLocalToday } from "./useLocalToday";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useLocalToday", () => {
  it("gives today's date, and the next day's once local midnight has passed", () => {
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 50));
    const { result } = renderHook(() => useLocalToday());
    expect(result.current).toBe("2026-11-30");
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(result.current).toBe("2026-11-30");
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(result.current).toBe("2026-12-01");
  });

  it("goes on to the day after that, at the next midnight", () => {
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 50));
    const { result } = renderHook(() => useLocalToday());
    act(() => { vi.advanceTimersByTime(15_000); });
    act(() => { vi.advanceTimersByTime(24 * 60 * 60 * 1000); });
    expect(result.current).toBe("2026-12-02");
  });

  it("catches up when a page that was asleep comes back into view", () => {
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0, 0));
    const { result } = renderHook(() => useLocalToday());
    expect(result.current).toBe("2026-11-30");
    // The computer slept past midnight: no timer ran, the page is shown again.
    vi.setSystemTime(new Date(2026, 11, 2, 8, 0, 0));
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(result.current).toBe("2026-12-02");
  });

  it("stops its timer and listeners when the page goes away", () => {
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0, 0));
    const { unmount } = renderHook(() => useLocalToday());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
