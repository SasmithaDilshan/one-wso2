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
import { renderHook } from "@testing-library/react";

// Same stub-at-the-module-boundary shape as useBankingAccess.test.tsx: the
// query hook is replaced, so what is under test is which privilege
// combinations open the Banking admin section — and, just as importantly,
// that every unknown answer closes it.
const query = vi.hoisted(() => ({
  value: {} as {
    data?: {
      isEmployee: boolean;
      isPeopleOperationsAdmin: boolean;
      isFinanceAdmin: boolean;
      isReportViewer?: boolean;
    };
    isPending: boolean;
    isError: boolean;
    error?: unknown;
    refetch: () => void;
  },
  enabledArg: undefined as boolean | undefined,
}));
vi.mock("./useBankingPrivileges", () => ({
  useBankingPrivileges: (enabled?: boolean) => {
    query.enabledArg = enabled;
    return query.value;
  },
}));

const backend = vi.hoisted(() => ({ url: "https://banking.example.com" }));
vi.mock("@config/apiConfig", () => ({
  get bankingBackendUrl() {
    return backend.url;
  },
}));

import { HttpError } from "@api/http";
import { useBankingAdminAccess } from "./useBankingAdminAccess";

const answer = (privileges: {
  isPeopleOperationsAdmin?: boolean;
  isFinanceAdmin?: boolean;
  isReportViewer?: boolean;
}) => ({
  data: {
    isEmployee: true,
    isPeopleOperationsAdmin: false,
    isFinanceAdmin: false,
    isReportViewer: false,
    ...privileges,
  },
  isPending: false,
  isError: false,
  refetch: vi.fn(),
});

const failedWith = (error: unknown) => ({
  data: undefined,
  isPending: false,
  isError: true,
  error,
  refetch: vi.fn(),
});

beforeEach(() => {
  backend.url = "https://banking.example.com";
  query.enabledArg = undefined;
  query.value = answer({ isPeopleOperationsAdmin: true });
});

describe("useBankingAdminAccess", () => {
  it("opens the section to a People Ops admin", () => {
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: true, isResolving: false, isError: false });
  });

  it("opens the section to a Finance admin", () => {
    query.value = answer({ isFinanceAdmin: true });
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current.canSee).toBe(true);
  });

  // The read-only role is not an admin, but the section has to exist for them
  // or canSeeBankingAdminTab never gets to grant them the Report tab.
  it("opens the section to a read-only report viewer who is neither admin", () => {
    query.value = answer({ isReportViewer: true });
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: true, isResolving: false, isError: false });
  });

  it("keeps out a plain employee who holds none of the three", () => {
    query.value = answer({});
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: false, isResolving: false, isError: false });
  });

  // A banking backend from before the paired backend PR answers 200 and
  // simply has no isReportViewer key. That is an ordinary success, not the
  // isError branch, so it has to read as false right where canSee is built.
  it("reads a 200 that omits isReportViewer as not a viewer", () => {
    query.value = {
      data: { isEmployee: true, isPeopleOperationsAdmin: false, isFinanceAdmin: false },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: false, isResolving: false, isError: false });
  });

  it("fails closed while the backend has not answered", () => {
    query.value = { data: undefined, isPending: true, isError: false, refetch: vi.fn() };
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: false, isResolving: true });
  });

  it.each([
    ["a 403 refusal", new HttpError("https://banking.example.com/employee-privileges", 403, "")],
    ["a 404: no such route", new HttpError("https://banking.example.com/employee-privileges", 404, "")],
    ["a failure with no HTTP status at all", new TypeError("Failed to fetch")],
  ])("reads %s as no access, never as an admin", (_label, error) => {
    query.value = failedWith(error);
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: false, isResolving: false, isError: false });
  });

  it("reports any other failure as an error with a retry", () => {
    const value = failedWith(
      new HttpError("https://banking.example.com/employee-privileges", 503, ""),
    );
    query.value = value;
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current).toMatchObject({ canSee: false, isError: true });
    result.current.retry();
    expect(value.refetch).toHaveBeenCalled();
  });

  it("stays closed, and asks nothing, when no banking backend is configured", () => {
    backend.url = "";
    const { result } = renderHook(() => useBankingAdminAccess());
    expect(result.current.canSee).toBe(false);
    expect(query.enabledArg).toBe(false);
  });

  it("passes `enabled` through, so a perspective without the section makes no request", () => {
    renderHook(() => useBankingAdminAccess(false));
    expect(query.enabledArg).toBe(false);
  });
});
