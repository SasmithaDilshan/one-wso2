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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { HttpError, RequestTimeoutError } from "@api/http";

// What useSalesUserInfo does with a remembered answer: open with it, ask meet-app again,
// and let a refusal (but not a held request) override it.

const authedGet = vi.fn();

vi.mock("@api/http", async () => {
  const actual = await vi.importActual<typeof import("@api/http")>("@api/http");
  return { ...actual, authedGet: (...args: unknown[]) => authedGet(...args) };
});
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "access-token" }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "sub-a" }, retry: () => undefined }),
  // With the identity ready, the real fold hands the query back untouched.
  foldIdentityError: (query: UseQueryResult) => query,
}));
vi.mock("@config/apiConfig", () => ({
  buildMeetingsUrl: () => "https://meet.test/meetings",
  isSalesBackendConfigured: () => true,
  salesServiceUrls: { userInfo: "https://meet.test/user-info" },
}));

const { useSalesUserInfo } = await import("./useSalesData");
const { readSalesAccess, saveSalesAccess, resetSalesAccessCacheForTests } = await import("./salesAccessCache");

const KEY = "one.sales.access.v1.sub-a";
const remembered = { privileges: [987], workEmail: "a@example.com" };
const fresh = {
  employeeId: "LK000001",
  firstName: "A",
  lastName: "B",
  workEmail: "a@example.com",
  employeeThumbnail: null,
  jobRole: "Engineer",
  privileges: [762],
};
const MINUTE = 60_000;

function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSalesUserInfo(), { wrapper });
}

beforeEach(() => {
  window.localStorage.clear();
  resetSalesAccessCacheForTests();
  authedGet.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useSalesUserInfo", () => {
  it("with nothing remembered, waits for meet-app and then remembers its answer", async () => {
    authedGet.mockResolvedValue(fresh);
    const { result } = render();

    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({ privileges: [762], workEmail: "a@example.com" });
    expect(readSalesAccess("sub-a")?.access).toEqual({ privileges: [762], workEmail: "a@example.com" });
  });

  it("opens at once with a recent answer and does not ask again", () => {
    saveSalesAccess("sub-a", remembered, Date.now() - MINUTE);
    authedGet.mockResolvedValue(fresh);
    const { result } = render();

    expect(result.current.isPending).toBe(false);
    expect(result.current.data).toEqual(remembered);
    expect(authedGet).not.toHaveBeenCalled();
  });

  it("opens at once with an older answer, then replaces it with meet-app's new one", async () => {
    saveSalesAccess("sub-a", remembered, Date.now() - 10 * MINUTE);
    authedGet.mockResolvedValue(fresh);
    const { result } = render();

    expect(result.current.isPending).toBe(false);
    expect(result.current.data).toEqual(remembered);

    await waitFor(() => expect(result.current.data).toEqual({ privileges: [762], workEmail: "a@example.com" }));
    expect(authedGet).toHaveBeenCalledTimes(1);
    expect(readSalesAccess("sub-a")?.access.privileges).toEqual([762]);
  });

  it("lets a 403 override the remembered answer, and forgets it", async () => {
    saveSalesAccess("sub-a", remembered, Date.now() - 10 * MINUTE);
    authedGet.mockRejectedValue(new HttpError("https://meet.test/user-info", 403, ""));
    const { result } = render();

    expect(result.current.data).toEqual(remembered);
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toBeUndefined();
    expect((result.current.error as HttpError).status).toBe(403);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("keeps the remembered answer when the check is held at the gateway", async () => {
    saveSalesAccess("sub-a", remembered, Date.now() - 10 * MINUTE);
    authedGet.mockRejectedValue(new RequestTimeoutError("https://meet.test/user-info", 5_000));
    const { result } = render();

    // Every attempt on the ladder times out, then the query settles.
    await waitFor(() => expect(authedGet).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(result.current.isError).toBe(false);
    expect(result.current.isSuccess).toBe(true);
    expect(result.current.data).toEqual(remembered);
    expect(readSalesAccess("sub-a")?.access).toEqual(remembered);
  });

  it("with nothing remembered, still reports a held check as a failure", async () => {
    authedGet.mockRejectedValue(new RequestTimeoutError("https://meet.test/user-info", 5_000));
    const { result } = render();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeInstanceOf(RequestTimeoutError);
  });
});
