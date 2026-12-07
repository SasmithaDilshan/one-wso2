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

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", () => ({ authedGet: mocks.get, authedPost: mocks.post, authedDelete: vi.fn(), authedPatch: vi.fn(), authedPut: vi.fn() }));
vi.mock("@config/apiConfig", () => ({
  isSmartSearchBackendConfigured: () => true,
  flightDeckServiceUrls: { comments: () => "https://fd.test/comments", likers: () => "https://fd.test/likers", tags: () => "https://fd.test/tags", testimonials: () => "https://fd.test/testimonials", whatsNew: () => "https://fd.test/new" },
}));

import { listOf } from "./flightDeckClient";
import { useComments, useLikers } from "./useEngagement";
import { useFeed, useTestimonials } from "./useFlightDeckHome";
import { useTags } from "./useLibrary";

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;

beforeEach(() => mocks.get.mockReset());

describe("listOf", () => {
  it("passes a list through and turns anything else into an empty one", () => {
    expect(listOf<number>([1, 2])).toEqual([1, 2]);
    for (const other of [null, undefined, {}, { error: "x" }, "text", 4]) expect(listOf(other)).toEqual([]);
  });
});

describe("a 200 answer that isn't a list", () => {
  it.each([
    ["comments", () => useComments(1, true)],
    ["likers", () => useLikers(1, true)],
    ["tags", () => useTags()],
    ["testimonials", () => useTestimonials()],
    ["the feed", () => useFeed("new", true)],
  ])("gives %s as empty, not a crash", async (_name, hook) => {
    mocks.get.mockResolvedValue({ message: "Something went wrong" });
    const { result } = renderHook(hook as () => { isSuccess: boolean; data?: unknown }, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });
});
