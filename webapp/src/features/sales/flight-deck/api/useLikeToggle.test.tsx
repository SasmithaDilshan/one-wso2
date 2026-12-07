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
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", () => ({ authedPost: mocks.post, authedGet: vi.fn(), authedDelete: vi.fn() }));
vi.mock("@config/apiConfig", () => ({ isSmartSearchBackendConfigured: () => true, flightDeckServiceUrls: { toggleLike: (id: number) => `https://fd.test/contents/${id}/like` } }));

import { ROOT } from "./flightDeckClient";
import { useLikeToggle } from "./useFlightDeckHome";

const item = (id: number, liked = false, likes = 3) => ({ contentId: id, description: `Item ${id}`, contentLink: "https://example.com", contentType: "slides", contentSubtype: null, status: liked, likesCount: likes, commentCount: 0, createdOn: "2026-11-01 10:00:00.000000" });

let client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

beforeEach(() => {
  mocks.post.mockReset();
  mocks.post.mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
});

describe("liking an item", () => {
  it("moves the heart and the count in every list that holds the item, and leaves the other items alone", async () => {
    const flat = [item(1), item(2)];
    const paged = { pages: [{ items: [item(1), item(2)], hasMore: false }], pageParams: [0] };
    client.setQueryData([ROOT, "u1", "feed", "new"], flat);
    client.setQueryData([ROOT, "u1", "recent"], flat);
    client.setQueryData([ROOT, "u1", "section", 9], flat);
    client.setQueryData([ROOT, "u1", "must-reads", "card"], flat);
    client.setQueryData([ROOT, "u1", "must-reads", "page"], paged);
    client.setQueryData([ROOT, "u1", "board", "pinned"], paged);
    // The settle step refetches the lists: keep them as they are here, so what is read is what the tap did.
    const keep = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);

    const { result } = renderHook(() => useLikeToggle(), { wrapper });
    await act(async () => { result.current.mutate({ contentId: 1, liked: true }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const flatKeys = [["feed", "new"], ["recent"], ["section", 9], ["must-reads", "card"]];
    for (const key of flatKeys) {
      const list = client.getQueryData<ReturnType<typeof item>[]>([ROOT, "u1", ...key]) ?? [];
      expect(list[0]).toMatchObject({ status: true, likesCount: 4 });
      expect(list[1]).toMatchObject({ status: false, likesCount: 3 });
    }
    for (const key of [["must-reads", "page"], ["board", "pinned"]]) {
      const data = client.getQueryData<typeof paged>([ROOT, "u1", ...key]);
      expect(data?.pages[0].items[0]).toMatchObject({ status: true, likesCount: 4 });
      expect(data?.pages[0].items[1]).toMatchObject({ status: false, likesCount: 3 });
    }
    const settled = keep.mock.calls.map((c) => (c[0] as { queryKey: readonly unknown[] }).queryKey[2]);
    expect(settled).toEqual(expect.arrayContaining(["feed", "library-search", "recent", "section", "board", "must-reads"]));
  });

  it("puts every list back when the like could not be saved", async () => {
    mocks.post.mockRejectedValue(new Error("no"));
    client.setQueryData([ROOT, "u1", "must-reads", "card"], [item(1)]);
    client.setQueryData([ROOT, "u1", "recent"], [item(1)]);
    vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);

    const { result } = renderHook(() => useLikeToggle(), { wrapper });
    await act(async () => { result.current.mutate({ contentId: 1, liked: true }); });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(client.getQueryData<ReturnType<typeof item>[]>([ROOT, "u1", "must-reads", "card"])?.[0]).toMatchObject({ status: false, likesCount: 3 });
    expect(client.getQueryData<ReturnType<typeof item>[]>([ROOT, "u1", "recent"])?.[0]).toMatchObject({ status: false, likesCount: 3 });
  });
});
