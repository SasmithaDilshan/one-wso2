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


import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", () => ({ authedGet: mocks.get, authedPost: vi.fn(), authedDelete: vi.fn() }));
vi.mock("@config/apiConfig", () => ({ isSmartSearchBackendConfigured: () => true, flightDeckServiceUrls: { boardPinned: (limit: number, offset: number) => `https://fd.test/contents/pinned?limit=${limit}&offset=${offset}` } }));

import { usePinnedIds } from "./useFlightDeckHome";

const items = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ contentId: from + i }));
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const offsets = () => mocks.get.mock.calls.map((c) => new URL(c[0] as string).searchParams.get("offset"));

beforeEach(() => mocks.get.mockReset());

describe("the ids of everything a person pinned", () => {
  it("reads on, 200 at a time, until a page comes back short", async () => {
    mocks.get.mockResolvedValueOnce(items(1, 200)).mockResolvedValueOnce(items(201, 200)).mockResolvedValueOnce(items(401, 3));
    const { result } = renderHook(() => usePinnedIds(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(403);
    expect(result.current.data).toContain(403);
    expect(offsets()).toEqual(["0", "200", "400"]);
  });

  it("asks once when there are few, and copes with an answer that isn't a list", async () => {
    mocks.get.mockResolvedValueOnce(items(1, 5));
    const first = renderHook(() => usePinnedIds(), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(first.result.current.data).toEqual([1, 2, 3, 4, 5]);
    expect(mocks.get).toHaveBeenCalledTimes(1);

    mocks.get.mockReset();
    mocks.get.mockResolvedValueOnce(null);
    const second = renderHook(() => usePinnedIds(), { wrapper });
    await waitFor(() => expect(second.result.current.isSuccess).toBe(true));
    expect(second.result.current.data).toEqual([]);
  });
});
