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

import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

const access = vi.hoisted(() => ({ budgetsOn: false, budgetsEnforcing: false }));
vi.mock("./useEngagementUserInfo", () => ({ useEngagementAccess: () => access }));
const get = vi.hoisted(() => vi.fn<(...args: unknown[]) => object>(() => ({})));
vi.mock("./useEngagementApi", () => ({ useEngagementGet: get }));
vi.mock("./useEngagementMutations", () => ({ useEngagementMutation: vi.fn() }));

import { useAllocationTypeRules, useBudgetApprovals, useBudgetLines, useBudgetPreview, useBudgetSummary, useSpecialApprovers, useBudgetYears } from "./budgetApi";
import { approvalItem, approvalKey, budgetLine, budgetLineName, budgetPreview, budgetSummary } from "./engagementMappers";

const original = window.config;
afterEach(() => {
  window.config = original;
  get.mockClear();
});

describe("budget line names", () => {
  it("prefixes Sales, R&D and G&A and leaves COS and Marketing bare", () => {
    expect(budgetLineName({ functionName: "Sales", subFunction: "EU" })).toBe("Sales: EU");
    expect(budgetLineName({ functionName: "Research and Development", subFunction: "Choreo Cloud" })).toBe("R&D: Choreo Cloud");
    expect(budgetLineName({ functionName: "General Administration", subFunction: "Board meeting travel" })).toBe("G&A: Board meeting travel");
    expect(budgetLineName({ functionName: "Marketing", subFunction: "Marketing travel" })).toBe("Marketing travel");
  });

  it("takes the backend's name when it sends one, and reads no holders as an empty list", () => {
    const l = budgetLine({ id: 7, year: 2027, code: "SALES_EU", functionName: "Sales", subFunction: "EU", name: "Sales: EU", holderEmails: null, amountUsd: 75000, status: "Retired", sortOrder: 40 });
    expect(l).toMatchObject({ name: "Sales: EU", holderEmails: [], status: "Retired" });
  });
});

describe("approval", () => {
  const base = { id: 7, year: 2027, code: "SALES_EU", functionName: "Sales", subFunction: "EU", amountUsd: 1, status: "Active", sortOrder: 1 };

  it("reads the approval switch as the server sends it, with or without an owner", () => {
    expect(budgetLine({ ...base, holderEmails: ["r@example.com"], approvalRequired: true }).approvalRequired).toBe(true);
    expect(budgetLine({ ...base, holderEmails: [], approvalRequired: true }).approvalRequired).toBe(true);
    expect(budgetLine({ ...base, holderEmails: ["r@example.com"] }).approvalRequired).toBe(false);
  });
});

describe("mappers", () => {
  it("maps a preview and treats a missing source as none", () => {
    expect(budgetPreview({ inScope: false })).toEqual({ inScope: false, approvalRequired: false, needsSpecialApproval: false, noLine: false, notActive: false, goLive: { effectiveFrom: undefined, enforcing: false }, warning: false, ratesPending: false, country: undefined, line: undefined, typicalCost: undefined });
    const p = budgetPreview({
      inScope: true,
      country: "Germany",
      approvalRequired: true,
      line: { lineId: 7, name: "Sales: EU", budgetUsd: 75000, spentUsd: 21350.1, upcomingUsd: 8000, leftUsd: 45649.9, usedPercent: 39.7 },
      typicalCost: { usd: null, basis: "none", sampleSize: 0 },
      warning: false,
    });
    expect(p.line?.leftUsd).toBe(45649.9);
    expect(p.line?.upcomingUsd).toBe(8000);
    expect(p.approvalRequired).toBe(true);
    expect(p.line?.holderEmails).toEqual([]);
    expect(p.needsSpecialApproval).toBe(false);
    const q = budgetPreview({ inScope: true, needsSpecialApproval: true, line: { lineId: 7, name: "X", budgetUsd: 1, spentUsd: 1, upcomingUsd: 0, leftUsd: -1, usedPercent: 200, holderEmails: ["a@example.com"] } });
    expect(q.needsSpecialApproval).toBe(true);
    expect(q.line?.holderEmails).toEqual(["a@example.com"]);
    expect(p.typicalCost).toEqual({ usd: undefined, basis: "none", sampleSize: 0 });
  });

  it("reads when budget approval starts and whether it has", () => {
    expect(budgetPreview({ inScope: true, effectiveFrom: "2027-01-01T00:00:00Z", enforcing: false }).goLive).toEqual({ effectiveFrom: "2027-01-01T00:00:00Z", enforcing: false });
    expect(budgetPreview({ inScope: true, enforcing: true }).goLive).toEqual({ effectiveFrom: undefined, enforcing: true });
  });

  it("reads the allocation type with no line as noLine", () => {
    expect(budgetPreview({ inScope: true, noLine: true, line: null }).noLine).toBe(true);
  });

  it("keeps the years a summary offers, and none when the backend sends none", () => {
    const base = { year: 2027, startDate: "2027-01-01", endDate: "2027-12-31", asOf: "", ratesPending: false, expenseAvailable: true, lines: [], totals: { budgetUsd: 0, spentUsd: 0, upcomingUsd: 0, leftUsd: 0, usedPercent: 0 }, unassigned: { spentUsd: 0, tripsWithoutLine: 0, noTripSpendUsd: 0 }, unconverted: { count: 0, currencies: [] } };
    expect(budgetSummary(base).years).toEqual([]);
    expect(budgetSummary({ ...base, years: [2026, 2027] }).years).toEqual([2026, 2027]);
  });

  it("reads Upcoming from upcomingUsd and Awaiting Approval with its count", () => {
    const fig = { budgetUsd: 1000, spentUsd: 100, leftUsd: 700, usedPercent: 30 };
    const line = { lineId: 1, code: "A", functionName: "Sales", name: "EU", status: "Active", trips: 1, openTripsWithoutCost: 0 };
    const s = budgetSummary({
      year: 2027,
      startDate: "",
      endDate: "",
      asOf: "",
      ratesPending: false,
      expenseAvailable: true,
      lines: [{ ...fig, ...line, upcomingUsd: 200, awaitingApprovalUsd: 300, awaitingApprovalCount: 2 }, { ...fig, ...line, lineId: 2, upcomingUsd: 150 }],
      totals: { ...fig, upcomingUsd: 350, awaitingApprovalUsd: 300, awaitingApprovalCount: 2 },
      unassigned: { spentUsd: 0, tripsWithoutLine: 0, noTripSpendUsd: 0 },
      unconverted: { count: 0, currencies: [] },
    });
    expect(s.lines[0]).toMatchObject({ upcomingUsd: 200, awaitingApprovalUsd: 300, awaitingApprovalCount: 2, leftUsd: 700 });
    expect(s.lines[1]).toMatchObject({ upcomingUsd: 150, awaitingApprovalUsd: 0, awaitingApprovalCount: 0 });
    expect(s.totals).toMatchObject({ upcomingUsd: 350, awaitingApprovalUsd: 300, awaitingApprovalCount: 2 });
  });
});

describe("approval items", () => {
  const wire = {
    allocationId: "1234",
    stage: "LEADERSHIP" as const,
    jobNumber: null,
    travellerEmail: "t@example.com",
    travellerName: null,
    country: "Germany",
    startDate: "2027-02-01",
    endDate: "2027-02-05",
    line: { lineId: 7, name: "Sales: EU" },
    breakdown: { lineBudgetUsd: 1000, spentUsd: 600, upcomingUsd: 400, awaitingApprovalUsd: 250, leftUsd: 0, typicalCostUsd: null, overBudget: true, incompleteFigures: true, note: "Some costs could not be converted." },
    approval: { status: "PendingLeadership" as const },
    canDecide: false,
  };

  it("maps an allocation keyed item with its breakdown and no job number yet", () => {
    const i = approvalItem(wire);
    expect(i).toMatchObject({ allocationId: "1234", stage: "LEADERSHIP", jobNumber: undefined, travellerName: "t@example.com", lineName: "Sales: EU", canDecide: false });
    expect(i.breakdown).toEqual({ lineBudgetUsd: 1000, spentUsd: 600, upcomingUsd: 400, awaitingApprovalUsd: 250, leftUsd: 0, typicalCostUsd: undefined, overBudget: true, incompleteFigures: true, note: "Some costs could not be converted." });
    expect(approvalKey(i)).toBe("1234");
  });
});

describe("budget years", () => {
  it("reads the years with lines and the startable years, and treats a missing startable as none", () => {
    access.budgetsOn = true;
    renderHook(() => useBudgetYears());
    const select = get.mock.calls[0][2] as (w: object) => unknown;
    expect(select({ years: [{ year: 2027, startDate: "2027-01-01", endDate: "2027-12-31", isActive: true }], startable: [2028] })).toEqual({ years: [2027], startable: [2028] });
    expect(select({ years: [2027], startable: [2028] })).toEqual({ years: [2027], startable: [2028] });
    expect(select({ years: [2027] })).toEqual({ years: [2027], startable: [] });
    expect(select({ years: null, startable: null })).toEqual({ years: [], startable: [] });
  });
});

describe("with no budgets from the server", () => {
  const reads = () => {
    renderHook(() => {
      useBudgetPreview({ engagementId: "1", travellerEmail: "a@example.com", startDate: "2027-02-01", endDate: "2027-02-05" }, true);
      useBudgetSummary(2027);
      useBudgetLines(2027, true);
      useAllocationTypeRules();
      useBudgetApprovals({ limit: 1 });
      useSpecialApprovers();
    });
    return get.mock.calls.map((c) => (c[3] as { enabled?: boolean } | undefined)?.enabled);
  };
  const set = (on: boolean, enforcing: boolean) => {
    access.budgetsOn = on;
    access.budgetsEnforcing = enforcing;
  };

  it("asks for nothing, whatever the screen wants", () => {
    set(false, false);
    expect(reads()).toEqual([false, false, false, false, false, false]);
  });

  it("before go-live asks for the figures, lines, rules and leadership only, never the preview or the approvals", () => {
    set(true, false);
    // preview, summary, lines, rules, approvals, leadership
    expect(reads()).toEqual([false, true, true, true, false, true]);
  });

  it("from go-live asks for everything", () => {
    set(true, true);
    expect(reads()).toEqual([true, true, true, true, true, true]);
  });

  it("a screen can still switch a read off", () => {
    set(true, true);
    renderHook(() => useBudgetSummary(2027, false));
    expect((get.mock.calls[0][3] as { enabled?: boolean } | undefined)?.enabled).toBe(false);
  });
});
