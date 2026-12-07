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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { describe, expect, it } from "vitest";
import { budgetsStage } from "./budgetsStage";

describe("budgetsStage", () => {
  it("is off when the server sends nothing, or says disabled", () => {
    expect(budgetsStage(undefined)).toBe("off");
    expect(budgetsStage(null)).toBe("off");
    expect(budgetsStage({ enabled: false, enforcing: false })).toBe("off");
    expect(budgetsStage({ enabled: false, enforcing: true })).toBe("off");
  });

  it("is preview when enabled and not enforcing", () => {
    expect(budgetsStage({ enabled: true, enforcing: false, effectiveFrom: "2027-01-01T00:00:00Z" })).toBe("preview");
  });

  it("is enforcing when enabled and enforcing", () => {
    expect(budgetsStage({ enabled: true, enforcing: true })).toBe("enforcing");
  });
});
