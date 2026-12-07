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
import { renderHook } from "@testing-library/react";
import type { MinimalEmployeeInfo } from "@features/leave/api/leaveTypes";
import { useEmployeeThumbnails } from "./useEmployeeThumbnails";

let directory: MinimalEmployeeInfo[] | undefined;
vi.mock("@features/leave/api/useLeaveData", () => ({
  useLeaveEmployees: () => ({ data: directory }),
}));

const ada = "https://photos.test/ada.jpg";
const sam = "https://photos.test/sam.jpg";

describe("useEmployeeThumbnails", () => {
  it("finds a photo whatever the capitals on either side", () => {
    directory = [
      { workEmail: "Ada@Example.com", employeeThumbnail: ada },
      { workEmail: "sam@example.com", employeeThumbnail: sam },
    ] as MinimalEmployeeInfo[];
    const { result } = renderHook(() => useEmployeeThumbnails());
    expect(result.current("ada@example.com")).toBe(ada);
    expect(result.current("ADA@EXAMPLE.COM")).toBe(ada);
    expect(result.current("Sam@Example.com")).toBe(sam);
    expect(result.current("sam@example.com")).toBe(sam);
  });

  it("has none for someone without a photo, no address, or before the directory is in", () => {
    directory = [{ workEmail: "lee@example.com", employeeThumbnail: null }] as unknown as MinimalEmployeeInfo[];
    const { result } = renderHook(() => useEmployeeThumbnails());
    expect(result.current("lee@example.com")).toBeUndefined();
    expect(result.current("nobody@example.com")).toBeUndefined();
    expect(result.current(undefined)).toBeUndefined();
    expect(result.current(null)).toBeUndefined();
    expect(result.current("")).toBeUndefined();
    directory = undefined;
    const { result: before } = renderHook(() => useEmployeeThumbnails());
    expect(before.current("ada@example.com")).toBeUndefined();
  });
});
