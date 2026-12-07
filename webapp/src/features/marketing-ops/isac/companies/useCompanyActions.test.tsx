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
import { HttpError } from "@api/http";
import { useLookUpCompanyEnrichment } from "./useCompanyActions";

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

const PREVIEW = { fields: [{ field: "industry", has_new: true }], source_errors: [] };
const FOUND = { status: "ok", contacts: [{ first_name: "Kim", source: "apollo" }], total_available: 9, provider_totals: { apollo: 9 } };

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const route = (url: string) => (url.includes("/preview") ? "preview" : url.includes("/discover") ? "discover" : "save");

beforeEach(() => {
  qc = new QueryClient();
  post.mockReset();
});

describe("looking a company up to enrich it", () => {
  it("keeps the field preview when saving the discovered contacts fails", async () => {
    post.mockImplementation(async (url: string) => {
      const r = route(url);
      if (r === "save") throw new HttpError(url, 500, JSON.stringify({ detail: "Database unavailable" }));
      return r === "preview" ? PREVIEW : FOUND;
    });
    const { result } = renderHook(() => useLookUpCompanyEnrichment(7), { wrapper });
    let out: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
    await act(async () => {
      out = await result.current.mutateAsync({ hasDomain: true });
    });
    expect(out).toMatchObject({ preview: PREVIEW, discovery: "failed", savedContacts: null });
    expect(out?.discoveryError).toContain("Database unavailable");
  });

  it("refreshes the profile, whose count the Contacts tab shows, once contacts are saved", async () => {
    post.mockImplementation(async (url: string) => (route(url) === "preview" ? PREVIEW : route(url) === "discover" ? FOUND : null));
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    const { result } = renderHook(() => useLookUpCompanyEnrichment(7), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ hasDomain: true });
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["isac", "companies", "profile", 7] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["isac", "companies", "contacts", 7] });
  });
});
