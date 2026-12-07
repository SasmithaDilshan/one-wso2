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

const mocks = vi.hoisted(() => ({ get: vi.fn(), ready: true }));
vi.mock("@api/http", () => ({ authedGet: mocks.get, HttpError: class HttpError extends Error {} }));
vi.mock("@config/apiConfig", () => ({ flightDeckServiceUrls: { sectionPage: (sectionId: number, limit: number, offset: number) => `https://fd.test/contents?sectionId=${sectionId}&limit=${limit}&offset=${offset}` } }));
vi.mock("./useFlightDeckHome", () => ({ useFlightDeckBasis: () => ({ getAccessToken: async () => "tok", userSub: "u1", ready: mocks.ready }) }));

import { useLinkedContent } from "./useFlightDeckPages";

let client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const item = (id: number) => ({ contentId: id, contentLink: `https://example.com/${id}`, contentType: "slides", contentSubtype: null, description: `Item ${id}`, likesCount: 0, commentCount: 0, createdOn: "2026-11-01 10:00:00.000000" });
const run = (sectionId: number | null, contentId: number | null, enabled = true) => renderHook(() => useLinkedContent(sectionId, contentId, enabled), { wrapper });
const offsets = () => mocks.get.mock.calls.map((c) => new URL(c[0] as string).searchParams.get("offset"));

beforeEach(() => {
  mocks.get.mockReset();
  mocks.ready = true;
  client = new QueryClient();
});

describe("finding the item a link points at", () => {
  it("finds it in the first page of its section", async () => {
    mocks.get.mockResolvedValueOnce([item(1), item(2)]);
    const { result } = run(5, 2);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.contentId).toBe(2);
    expect(offsets()).toEqual(["0"]);
    expect(new URL(mocks.get.mock.calls[0][0] as string).searchParams.get("sectionId")).toBe("5");
  });

  it("reads on, 50 at a time, until it turns up", async () => {
    const full = (from: number) => Array.from({ length: 50 }, (_, i) => item(from + i));
    mocks.get.mockResolvedValueOnce(full(1)).mockResolvedValueOnce(full(51)).mockResolvedValueOnce([item(101), item(102)]);
    const { result } = run(5, 102);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.contentId).toBe(102);
    expect(offsets()).toEqual(["0", "50", "100"]);
  });

  it("is null, and stops, when the section ends without it", async () => {
    mocks.get.mockResolvedValueOnce(Array.from({ length: 50 }, (_, i) => item(i + 1))).mockResolvedValueOnce([item(51)]);
    const { result } = run(5, 999);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(offsets()).toEqual(["0", "50"]);
  });

  it("gives up after ten pages, rather than reading a section for ever", async () => {
    mocks.get.mockImplementation(async (url: string) => Array.from({ length: 50 }, (_, i) => item(Number(new URL(url).searchParams.get("offset")) + i + 1)));
    const { result } = run(5, 99999);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(mocks.get).toHaveBeenCalledTimes(10);
  });

  it("is an error when a read fails, not a missing item", async () => {
    mocks.get.mockRejectedValue(new Error("down"));
    const { result } = run(5, 2);
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 8000 });
    expect(result.current.data).toBeUndefined();
  });

  it("asks nothing without a section or an item, when it isn't wanted, or before the sign-in is ready", () => {
    run(null, 2);
    run(5, null);
    run(5, 2, false);
    mocks.ready = false;
    run(5, 2);
    expect(mocks.get).not.toHaveBeenCalled();
  });
});
