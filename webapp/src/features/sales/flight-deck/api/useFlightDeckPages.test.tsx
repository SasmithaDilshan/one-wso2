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

import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@api/http", () => ({ authedGet: mocks.get, authedPost: vi.fn(), authedPatch: vi.fn(), authedDelete: vi.fn(), HttpError: class HttpError extends Error {} }));
vi.mock("@config/apiConfig", () => ({ flightDeckServiceUrls: new Proxy({}, { get: () => () => "https://fd.test/x" }) }));
vi.mock("./useFlightDeckHome", () => ({ useFlightDeckBasis: () => ({ getAccessToken: async () => "tok", userSub: "u1", ready: true }) }));

import { useRoutes } from "./useFlightDeckPages";

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;

describe("useRoutes", () => {
  it("drops entries that aren't pages, at every level, and keeps the rest in order", async () => {
    mocks.get.mockResolvedValue([null, { routeId: 1, path: "/a", menuItem: "A", routeOrder: 1, children: [null, { routeId: 2, path: "/a/b", menuItem: "B", routeOrder: 1 }, 7] }, "x"]);
    const { result } = renderHook(() => useRoutes(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ routeId: 1, path: "/a", menuItem: "A", routeOrder: 1, children: [{ routeId: 2, path: "/a/b", menuItem: "B", routeOrder: 1, children: [] }] }]);
  });

  it("is an empty list when the answer isn't a list", async () => {
    mocks.get.mockResolvedValue({ nope: true });
    const { result } = renderHook(() => useRoutes(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });
});
