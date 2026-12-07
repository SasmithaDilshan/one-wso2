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

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useApolloBulkAdd } from "./useSearch";

const post = vi.hoisted(() => vi.fn());
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@config/apiConfig", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@config/apiConfig")>()),
  isIsacBackendConfigured: () => true,
}));
vi.mock("@api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/http")>()),
  authedPost: post,
}));

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const company = (name: string) => ({ name, domain: `${name}.com`, city: null, state: null, country: null, employees: null, industry: null, linkedin_url: null, source: "apollo" });

beforeEach(() => {
  qc = new QueryClient();
  post.mockReset();
});

describe("adding Apollo rows in bulk", () => {
  it("does nothing for no rows, leaving nothing running", async () => {
    const { result } = renderHook(() => useApolloBulkAdd(vi.fn()), { wrapper });
    await act(async () => {
      await result.current.start([], "companies");
    });
    expect(result.current.run).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("adds each row once, counting a failure instead of retrying it", async () => {
    post.mockResolvedValueOnce({ imported: true, company_id: 9, name: "a" }).mockRejectedValueOnce(new Error("Apollo down"));
    const added = vi.fn();
    const { result } = renderHook(() => useApolloBulkAdd(added), { wrapper });
    await act(async () => {
      await result.current.start([{ key: "a.com", row: company("a") }, { key: "b.com", row: company("b") }], "companies");
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(added).toHaveBeenCalledWith("a.com", 9);
    expect(result.current.run).toEqual({ done: 2, total: 2, ok: 1, failed: 1, running: false });
  });
});
