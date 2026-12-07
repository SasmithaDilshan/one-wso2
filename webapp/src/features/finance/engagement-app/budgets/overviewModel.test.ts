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
import type { SummaryLine } from "../api/engagementTypes";
import { groupLines, usageState } from "./overviewModel";

const line = (o: Partial<SummaryLine>): SummaryLine => ({
  lineId: 1, code: "C", functionName: "Sales", name: "L", budgetUsd: 100, spentUsd: 0, upcomingUsd: 0, leftUsd: 100, usedPercent: 0,
  awaitingApprovalUsd: 0, awaitingApprovalCount: 0, holderEmails: [], approvalRequired: false, status: "Active", trips: 0, openTripsWithoutCost: 0, unconvertedCount: 0, ratesPending: false, ...o,
} as SummaryLine);

describe("usageState", () => {
  it("is none at zero, normal below 80, nearly from 80 to 100 and over above 100", () => {
    expect(usageState({ spentUsd: 0, upcomingUsd: 0, usedPercent: 0 })).toBe("none");
    expect(usageState({ spentUsd: 10, upcomingUsd: 0, usedPercent: 79.9 })).toBe("normal");
    expect(usageState({ spentUsd: 80, upcomingUsd: 0, usedPercent: 80 })).toBe("nearly");
    expect(usageState({ spentUsd: 100, upcomingUsd: 0, usedPercent: 100 })).toBe("nearly");
    expect(usageState({ spentUsd: 101, upcomingUsd: 0, usedPercent: 101 })).toBe("over");
  });
});

describe("groupLines", () => {
  it("puts groups with any use first, most used first, then the unused ones in their own order", () => {
    const g = groupLines([
      line({ lineId: 1, functionName: "Idle A", name: "A" }),
      line({ lineId: 2, functionName: "Light", name: "B", spentUsd: 5, usedPercent: 5 }),
      line({ lineId: 3, functionName: "Idle B", name: "C" }),
      line({ lineId: 4, functionName: "Heavy", name: "D", spentUsd: 60, usedPercent: 60 }),
    ]);
    expect(g.map((x) => x.name)).toEqual(["Heavy", "Light", "Idle A", "Idle B"]);
  });

  it("groups by function, most used first inside, with totals", () => {
    const g = groupLines([
      line({ lineId: 1, functionName: "Sales", name: "A", budgetUsd: 100, spentUsd: 10, usedPercent: 10, leftUsd: 90 }),
      line({ lineId: 2, functionName: "Eng", name: "B", budgetUsd: 200, spentUsd: 100, usedPercent: 50, leftUsd: 100 }),
      line({ lineId: 3, functionName: "Sales", name: "C", budgetUsd: 100, spentUsd: 50, upcomingUsd: 25, usedPercent: 75, leftUsd: 25 }),
    ]);
    expect(g.map((x) => x.name)).toEqual(["Eng", "Sales"]);
    expect(g[1].lines.map((l) => l.name)).toEqual(["C", "A"]);
    expect(g[1]).toMatchObject({ budgetUsd: 200, spentUsd: 60, upcomingUsd: 25, leftUsd: 115, usedPercent: 42.5 });
  });
});
