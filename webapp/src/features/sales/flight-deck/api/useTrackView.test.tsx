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

const mocks = vi.hoisted(() => ({ post: vi.fn(), ready: true }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: mocks.ready }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", () => ({ authedPost: mocks.post, authedGet: vi.fn(), authedDelete: vi.fn() }));
vi.mock("@config/apiConfig", () => ({ isSmartSearchBackendConfigured: () => true, flightDeckServiceUrls: { events: () => "https://fd.test/analytics/events" } }));

import { useTrackView } from "./useFlightDeckHome";

const item = { contentId: 7, description: "Deck", contentLink: "https://example.com", contentType: "slides", contentSubtype: null, status: false, likesCount: 0, commentCount: 0, createdOn: "2026-11-01 10:00:00.000000" };
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const sourceOfLastPost = () => (mocks.post.mock.calls.at(-1)?.[2] as { metadata: { source: string } }).metadata.source;

beforeEach(() => {
  mocks.post.mockReset();
  mocks.post.mockResolvedValue(undefined);
  mocks.ready = true;
});

describe("counting that an item was opened", () => {
  it("records the screen it was opened from, and home when none is given", async () => {
    const { result } = renderHook(() => useTrackView(), { wrapper });
    result.current(item);
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(sourceOfLastPost()).toBe("home_open_in_new_tab");
    result.current(item, "library");
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    expect(sourceOfLastPost()).toBe("library_open_in_new_tab");
    result.current(item, "must_reads");
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(3));
    expect(sourceOfLastPost()).toBe("must_reads_open_in_new_tab");
  });

  it("sends nothing when the person isn't signed in", async () => {
    mocks.ready = false;
    const { result } = renderHook(() => useTrackView(), { wrapper });
    result.current(item, "board");
    await new Promise((r) => setTimeout(r, 50));
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
