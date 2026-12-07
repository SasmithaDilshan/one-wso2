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
import { useStartRelink, useStartSourceSync } from "./useIngestion";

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

const ACTIVE = ["isac", "ingestion", "active"];
let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;

beforeEach(() => {
  qc = new QueryClient();
  post.mockReset();
});

describe("starting a run", () => {
  it("makes the new run the live one for its source, over a stale active id", async () => {
    qc.setQueryData(ACTIVE, { sf_leads: "A", reo: "R" });
    post.mockResolvedValue({ run_id: "B" });
    const { result } = renderHook(() => useStartSourceSync(), { wrapper });
    await act(() => result.current.mutateAsync({ source: "sf-leads" }));
    expect(qc.getQueryData(ACTIVE)).toEqual({ sf_leads: "B", reo: "R" });
  });

  it("does the same for the re-linker", async () => {
    qc.setQueryData(ACTIVE, { company_relinker: "A" });
    post.mockResolvedValue({ run_id: "B" });
    const { result } = renderHook(() => useStartRelink(), { wrapper });
    await act(() => result.current.mutateAsync(true));
    expect(qc.getQueryData(ACTIVE)).toEqual({ company_relinker: "B" });
  });

  it("leaves the active runs alone when ISAC refuses the start", async () => {
    qc.setQueryData(ACTIVE, { sf_leads: "A" });
    post.mockRejectedValue(new Error("409"));
    const { result } = renderHook(() => useStartSourceSync(), { wrapper });
    await act(() => result.current.mutateAsync({ source: "sf-leads" }).catch(() => undefined));
    expect(qc.getQueryData(ACTIVE)).toEqual({ sf_leads: "A" });
  });
});
