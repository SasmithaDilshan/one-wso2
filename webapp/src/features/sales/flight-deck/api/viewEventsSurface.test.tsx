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

const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", () => ({ authedPost: mocks.post, authedGet: vi.fn(), authedDelete: vi.fn() }));
vi.mock("@config/apiConfig", () => ({ isSmartSearchBackendConfigured: () => true, flightDeckServiceUrls: { events: () => "https://fd.test/analytics/events" } }));

import { useReportEngagement, useReportView } from "./useViewEvents";

const item = { contentId: 7, description: "Deck", contentLink: "https://example.com", contentType: "slides", contentSubtype: null, status: false, likesCount: 0, commentCount: 0, createdOn: "2026-11-01 10:00:00.000000" };
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const metadataOfLast = () => (mocks.post.mock.calls.at(-1)?.[2] as { metadata: Record<string, unknown> }).metadata;

beforeEach(() => {
  mocks.post.mockReset();
  mocks.post.mockResolvedValue(undefined);
});

describe("what the viewer reports", () => {
  it("keeps the source that tells a preview from a new-tab open, and adds the screen beside it", async () => {
    const { result } = renderHook(() => useReportView(), { wrapper });
    result.current(item, { verified: true, source: "card_preview_button", seconds: 12 }, "library");
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(metadataOfLast()).toMatchObject({ source: "card_preview_button", surface: "library", verifiedView: true, activeDwellSeconds: 12 });
  });

  it("leaves the screen out when none is given, so nothing else about the report changes", async () => {
    const { result } = renderHook(() => useReportView(), { wrapper });
    result.current(item, { verified: false, source: "card_modal_open", seconds: 2 });
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(metadataOfLast()).not.toHaveProperty("surface");
    expect(metadataOfLast()).toMatchObject({ source: "card_modal_open" });
  });

  it("adds the screen to an Open in New Window click, keeping its source", async () => {
    const { result } = renderHook(() => useReportEngagement(), { wrapper });
    result.current(item, true, "board");
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(metadataOfLast()).toMatchObject({ source: "card_preview_open_in_new_tab", surface: "board" });
    result.current(item, false);
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    expect(metadataOfLast()).toMatchObject({ source: "modal_open_in_new_tab" });
    expect(metadataOfLast()).not.toHaveProperty("surface");
  });
});
