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
import {
  aliasLabels,
  conversion,
  formatEmployees,
  formatRevenue,
  humanizeEnum,
  intentLevel,
  latestBy,
  sourceSignals,
} from "./companyFormat";

describe("company formatting", () => {
  it("shortens revenue", () => {
    expect(formatRevenue(2_500_000_000)).toBe("$2.5B");
    expect(formatRevenue(12_300_000)).toBe("$12.3M");
    expect(formatRevenue(45_000)).toBe("$45K");
    expect(formatRevenue(0)).toBeNull();
    expect(formatRevenue(null)).toBeNull();
  });

  it("prefers a head count, then the range", () => {
    expect(formatEmployees(1200, "1001-5000")).toBe("1,200");
    expect(formatEmployees(null, "1001-5000")).toBe("1001-5000");
    expect(formatEmployees(null)).toBeNull();
  });

  it("reads intent as High, Medium or Low", () => {
    expect([intentLevel(40), intentLevel(15), intentLevel(14)]).toEqual(["High", "Medium", "Low"]);
  });

  it("gives a conversion rate only when there is something to convert", () => {
    expect(conversion(21, 100)).toBe("21%");
    expect(conversion(5, 0)).toBe("—");
  });

  it("marks each source with activity", () => {
    const s = sourceSignals({ id: 1, canonical_name: "A", g2_pageviews: 3, li_impressions: 10, pardot_lead_count: 0, cert_count: null });
    expect(s.map((x) => x.active)).toEqual([true, true, false, false]);
  });

  it("picks the latest record", () => {
    const rows = [{ d: "2026-01-02" }, { d: "2026-03-01" }, { d: null }];
    expect(latestBy(rows, "d")).toEqual({ d: "2026-03-01" });
    expect(latestBy([] as { d: string }[], "d")).toBeUndefined();
  });

  it("collapses repeated aliases", () => {
    const labels = aliasLabels([
      { source_system: "g2", source_company_name: "Acme" },
      { source_system: "g2", source_company_name: "Acme" },
      { source_system: "salesforce", source_company_name: null },
    ]);
    expect(labels).toEqual(["g2: Acme ×2", "salesforce: —"]);
  });

  it("makes LinkedIn enums readable", () => {
    expect(humanizeEnum("SPONSORED_UPDATE")).toBe("Sponsored Update");
    expect(humanizeEnum(null)).toBe("—");
  });
});
