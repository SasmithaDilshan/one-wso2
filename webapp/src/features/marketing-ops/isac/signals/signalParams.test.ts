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

import { describe, expect, it } from "vitest";
import { cellText, signalParams } from "./signalParams";

describe("signalParams", () => {
  it("builds ISAC's sort, column filter, region and search parameters", () => {
    const q = signalParams({
      sort: { field: "last_seen", dir: "desc" },
      filters: { company_country: " Sri Lanka ", buying_stage: "", activity_level: "  " },
      region: "APAC",
      search: "acme",
      params: { cf_wso2_product: "WSO2 API Platform" },
    });
    expect(Object.fromEntries(q)).toEqual({
      cf_wso2_product: "WSO2 API Platform",
      sort_by: "last_seen",
      sort_dir: "desc",
      cf_company_country: "Sri Lanka",
      region: "APAC",
      search: "acme",
    });
  });

  it("leaves out what isn't set", () => {
    expect(signalParams({ sort: null, filters: {}, region: "", search: "" }).toString()).toBe("");
  });
});

it("shows empty values as a dash and booleans as Yes or No", () => {
  expect(cellText(null)).toBe("—");
  expect(cellText("")).toBe("—");
  expect(cellText(true)).toBe("Yes");
  expect(cellText(false)).toBe("No");
  expect(cellText(0)).toBe("0");
  expect(cellText("Acme")).toBe("Acme");
});
