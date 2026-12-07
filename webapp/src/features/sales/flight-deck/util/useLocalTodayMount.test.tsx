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

// The first date the page reads is yesterday's, as if midnight passed between that read and the hook starting its timer.
const reads = vi.hoisted(() => ({ first: true }));
vi.mock("../layout/homeLayout", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../layout/homeLayout")>();
  return {
    ...actual,
    localToday: (now?: Date) => {
      if (reads.first && now === undefined) {
        reads.first = false;
        return "2026-11-30";
      }
      return actual.localToday(now);
    },
  };
});

import { useLocalToday } from "./useLocalToday";

beforeEach(() => {
  reads.first = true;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("useLocalToday when midnight passes between the first read and the timer", () => {
  it("gives the current date at once, with one timer, and the right dates at the following midnights", () => {
    vi.setSystemTime(new Date(2026, 11, 1, 0, 0, 0));
    const { result } = renderHook(() => useLocalToday());
    expect(result.current).toBe("2026-12-01");
    expect(vi.getTimerCount()).toBe(1);
    act(() => { vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1000); });
    expect(result.current).toBe("2026-12-02");
    expect(vi.getTimerCount()).toBe(1);
  });
});
