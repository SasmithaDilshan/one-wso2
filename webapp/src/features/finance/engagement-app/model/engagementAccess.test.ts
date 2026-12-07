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
import type { UserInfo } from "../api/engagementTypes";
import {
  ALLOC,
  TRAVEL,
  canAllocateType,
  canApprove,
  canEditAllocationStatus,
  canEditPending,
  engagementAccess,
  invoiceSteps,
  privilegesOf,
} from "./engagementAccess";

const user = (allocations: number[], travel: number[] = []): UserInfo => ({
  email: "jane@wso2.com",
  allocations: { privileges: allocations },
  travel: { privileges: travel },
});

describe("privilege numbers stay with the app that issued them", () => {
  it("reads Allocations 1 as the Dashboard (with another Finance screen) and never as New Travel Requests", () => {
    expect(engagementAccess(user([ALLOC.DASHBOARD])).dashboard).toBe(false);
    const a = engagementAccess(user([ALLOC.DASHBOARD, ALLOC.ALLOCATION_TYPES]));
    expect(a.dashboard).toBe(true);
    expect(a.newTravelRequests).toBe(false);
    expect(a.travelRequests).toBe(false);
  });

  it("reads Travel 1 as New Travel Requests and never as the Dashboard", () => {
    const a = engagementAccess(user([], [TRAVEL.NEW_REQUESTS]));
    expect(a.newTravelRequests).toBe(true);
    expect(a.dashboard).toBe(false);
  });

  it("gives nothing to someone with no privileges, and nothing before /user-info answers", () => {
    for (const a of [engagementAccess(user([], [])), engagementAccess(undefined)]) {
      expect(a.anyFinance).toBe(false);
      expect(a.anyMe).toBe(false);
    }
  });
});

describe("who sees what", () => {
  it("an employee (wso2-employees) sees only their own pages, no Finance Engagement App", () => {
    const a = engagementAccess(user([1], [19, 20, 21, 23, 24, 36, 37, 38, 47, 48, 49]));
    expect(a.dashboard).toBe(false);
    expect(a.anyFinance).toBe(false);
    expect(a.engagements || a.allocations || a.invoices || a.settings).toBe(false);
    expect([a.myTravelRequests, a.myDocuments, a.myVisas, a.myAllocations]).toEqual([true, true, true, true]);
  });

  it("a travel agent sees the agency's dashboard and travel requests, nothing of anyone's engagements", () => {
    const a = engagementAccess(user([], [3, 4, 6, 18, 26, 27, 28, 30, 31, 45, 46]));
    expect(a.isAgent).toBe(true);
    expect(a.dashboard).toBe(true);
    expect(a.travelRequests).toBe(true);
    expect(a.engagements || a.allocations || a.invoices || a.reports).toBe(false);
    expect(a.anyMe).toBe(false);
  });

  it("only an agent without the Travel Team privileges sees a missing agency as their own", () => {
    const agency = { id: 2, name: "Classic Travels" };
    const agent = engagementAccess({ ...user([], [18]), travel: { privileges: [18], agency } } as UserInfo);
    expect(agent.agencyScope).toBe(true);
    // Mapped to an agency but also on the Travel Team: the Backend shows the real (possibly empty) agency.
    const both = engagementAccess({ ...user([], [1, 2, 18]), travel: { privileges: [1, 2, 18], agency } } as UserInfo);
    expect(both.isAgent).toBe(true);
    expect(both.agencyScope).toBe(false);
  });

  it("the Travel Team is not an agent: it holds the All / New Travel Requests pages", () => {
    const a = engagementAccess(user([1], [1, 2, 3, 4, 5, 6, 18]));
    expect(a.isAgent).toBe(false);
    expect(a.newTravelRequests).toBe(true);
  });

  it("each Settings tab follows its own privilege", () => {
    expect(engagementAccess(user([ALLOC.ALLOCATION_TYPES])).allocationTypes).toBe(true);
    expect(engagementAccess(user([ALLOC.ALLOCATION_TYPES])).allocationRoles).toBe(false);
    expect(engagementAccess(user([], [TRAVEL.ROLE_SETTINGS])).travelRoles).toBe(false);
  });

  it("the role tabs need both super admin groups", () => {
    const both: UserInfo = {
      email: "jane@wso2.com",
      allocations: { privileges: [ALLOC.ROLE_SETTINGS], roles: ["app-allocations-admin-super-stg"] },
      travel: { privileges: [TRAVEL.ROLE_SETTINGS], roles: ["app-travel-admin-super-stg"] },
    };
    expect(engagementAccess(both).allocationRoles).toBe(true);
    expect(engagementAccess(both).travelRoles).toBe(true);
    const oneGroup: UserInfo = { ...both, travel: { privileges: [TRAVEL.ROLE_SETTINGS], roles: [] } };
    expect(engagementAccess(oneGroup).allocationRoles).toBe(false);
    expect(engagementAccess(oneGroup).travelRoles).toBe(false);
    expect(engagementAccess(oneGroup).settings).toBe(false);
  });
});

describe("the legacy action rules", () => {
  it("a pre-sale or post-sale group alone cannot allocate: the Allocate page's reads need 6, 16 or 21", () => {
    expect(canAllocateType(privilegesOf(user([ALLOC.ALLOCATE_PRE_SALE])), 3)).toBe(false);
    expect(canAllocateType(privilegesOf(user([ALLOC.ALLOCATE_POST_SALE])), 4)).toBe(false);
  });

  it("with the page's reads, 33 allocates on pre sale and 32 on post sale, and not the other way round", () => {
    const pre = privilegesOf(user([ALLOC.ALLOCATE_PAID, ALLOC.ALLOCATE_PRE_SALE]));
    expect(canAllocateType(pre, 3)).toBe(true);
    expect(canAllocateType(pre, 7)).toBe(true);
    expect(canAllocateType(pre, 4)).toBe(false);
    expect(canAllocateType(pre, 6)).toBe(false);
  });

  it("16 allocates on internal engagements and marketing events", () => {
    const p = privilegesOf(user([ALLOC.ALLOCATE_INTERNAL]));
    expect(canAllocateType(p, 1)).toBe(true);
    expect(canAllocateType(p, 5)).toBe(true);
    expect(canAllocateType(p, 3)).toBe(false);
  });

  it("an approver group on its own cannot approve: the PATCH also needs 4, 14, 7, 17 or 5", () => {
    expect(canApprove(privilegesOf(user([26, 27, 28])), 1)).toBe(false);
    expect(canApprove(privilegesOf(user([26, 27, 28, ALLOC.INTERNAL_STATUS])), 1)).toBe(true);
  });

  it("approving a marketing event checks 28, as the legacy page does; 31 alone is never enough", () => {
    expect(canApprove(privilegesOf(user([29, 30, 31, ALLOC.INTERNAL_STATUS])), 5)).toBe(false);
    expect(canApprove(privilegesOf(user([28, ALLOC.INTERNAL_STATUS])), 5)).toBe(true);
  });

  it("editing a pending event needs 30, a pending internal engagement 27", () => {
    const p = privilegesOf(user([30, ALLOC.INTERNAL_STATUS]));
    expect(canEditPending(p, 5)).toBe(true);
    expect(canEditPending(p, 1)).toBe(false);
  });

  it("an internal allocation's status needs 20; a customer one follows the allocate rule (10 is never checked)", () => {
    expect(canEditAllocationStatus(privilegesOf(user([20])), 1)).toBe(true);
    expect(canEditAllocationStatus(privilegesOf(user([10])), 3)).toBe(false);
  });

  it("the finance invoice step is for Finance Approval without HR (PO) Approval", () => {
    expect(invoiceSteps(privilegesOf(user([], [32, 33]))).finance).toBe(false);
    expect(invoiceSteps(privilegesOf(user([], [33]))).finance).toBe(true);
    expect(invoiceSteps(privilegesOf(user([], [32]))).po).toBe(true);
  });
});

describe("Invoices & Payments without workQueues", () => {
  it("keeps a PO approver on the same rule as the PO tab", () => {
    const a = engagementAccess(user([], [TRAVEL.INVOICE_PO_APPROVAL]));
    expect(invoiceSteps(a.p).po).toBe(true);
    expect(a.invoices).toBe(true);
    expect(a.anyFinance).toBe(true);
  });
});

type Stage = "off" | "preview" | "enforcing";
let stage: Stage = "enforcing";
/** The access the server's `budgets` object gives: absent, before go-live, or enforcing. */
const acc = (info: UserInfo) => engagementAccess({ ...info, budgets: stage === "off" ? undefined : { enabled: true, enforcing: stage === "enforcing", effectiveFrom: "2027-01-01T00:00:00Z" } });

describe("travel budgets", () => {
  const flags = (info: UserInfo) => {
    const a = acc(info);
    return [a.budgetAdmin, a.travelBudgets, a.budgetStep];
  };
  const superAdmin = (allocations: number[], travel: number[]): UserInfo => ({
    email: "jane@example.com",
    allocations: { privileges: allocations, roles: ["app-allocations-admin-super"] },
    travel: { privileges: travel, roles: ["app-travel-admin-super"] },
  });

  it("is off for everyone while the server sends no budgets", () => {
    stage = "off";
    expect(flags(superAdmin([6, 16, 23], [1, 4, 5, 6, 29, 35]))).toEqual([false, false, false]);
  });

  it("lets a super admin of both apps with both privileges manage budgets", () => {
    stage = "enforcing";
    expect(acc(superAdmin([23], [29])).budgetAdmin).toBe(true);
    expect(acc(superAdmin([23], [])).budgetAdmin).toBe(false);
    expect(acc({ ...superAdmin([23], [29]), travel: { privileges: [29], roles: [] } }).budgetAdmin).toBe(false);
  });

  it("lets the Travel Team and Finance view, and nobody but a super admin of both apps manage", () => {
    stage = "enforcing";
    expect(flags(user([], [35]))).toEqual([false, true, false]);
    expect(flags(user([], [5]))).toEqual([false, true, false]);
    expect(flags(user([], [4, 6]))).toEqual([false, false, false]);
    expect(flags(user([], [29]))).toEqual([false, true, false]);
  });

  it("keeps budget access for a Travel Team member who is also linked to an agency", () => {
    stage = "enforcing";
    for (const id of [1, 5]) {
      const info: UserInfo = { ...user([6], [id]), travel: { privileges: [id], roles: [], agency: { id: 1, name: "Agency" } } };
      const a = acc(info);
      expect([a.onlyAgent, a.travelBudgets, a.budgetStep, a.agencyScope]).toEqual([false, true, true, false]);
    }
  });

  it("makes agencyScope the same rule as onlyAgent, and keeps an only-agent out of everything budget-related even as an owner", () => {
    stage = "enforcing";
    const agent: UserInfo = { ...user([6], [49]), budgetOwner: true, budgetLeadership: true, travel: { privileges: [49], roles: [], agency: { id: 1, name: "Agency" } } };
    const a = acc(agent);
    expect([a.onlyAgent, a.agencyScope, a.travelBudgets, a.budgetApprovals, a.budgetStep, a.budgetAdmin, a.budgetFull]).toEqual([true, true, false, false, false, false, false]);
  });

  it("shows nothing to a Travel Agent, even one who owns a line or is a super admin", () => {
    stage = "enforcing";
    const agent: UserInfo = { ...superAdmin([23], [29]), budgetOwner: true, budgetLeadership: true, travel: { privileges: [29, 49], roles: ["app-travel-admin-super"], agency: { id: 1, name: "Agency" } } as UserInfo["travel"] };
    const a = acc(agent);
    expect([a.isAgent, a.budgetAdmin, a.travelBudgets, a.budgetApprovals, a.budgetStep]).toEqual([true, false, false, false, false]);
  });

  it("shows the budget preview to those who allocate or change an allocation status", () => {
    stage = "enforcing";
    for (const id of [6, 16, 20, 21, 32, 33]) expect(acc(user([id])).budgetStep).toBe(true);
    expect(acc(user([1, 3])).budgetStep).toBe(false);
  });
});

describe("budget owners", () => {
  const employee: UserInfo = { email: "o@example.com", allocations: { privileges: [1], roles: [] }, travel: { privileges: [49], roles: [] }, budgetOwner: true };

  it("lets an owner of a line approve and read their own lines without any role", () => {
    stage = "enforcing";
    const a = acc(employee);
    expect(a.budgetApprovals).toBe(true);
    expect(a.travelBudgets).toBe(true);
    // Not the Needs a Budget Line list, nor every line, nor the Approvals of engagements.
    expect(a.budgetFull).toBe(false);
    expect(a.approvals).toBe(false);
    expect(a.anyFinance).toBe(true);
  });

  it("gives a plain employee nothing, and a super admin of both apps the approvals", () => {
    stage = "enforcing";
    expect(acc({ ...employee, budgetOwner: false }).budgetApprovals).toBe(false);
    const admin: UserInfo = { ...employee, budgetOwner: false, allocations: { privileges: [1], roles: ["app-allocations-admin-super"] }, travel: { privileges: [49], roles: ["app-travel-admin-super"] } };
    expect(acc(admin).budgetApprovals).toBe(true);
  });

  it("lets a leadership approver reach the approvals without being an owner", () => {
    stage = "enforcing";
    const a = acc({ ...employee, budgetOwner: false, budgetLeadership: true });
    expect(a.budgetApprovals).toBe(true);
    expect(a.travelBudgets).toBe(false);
  });

  it("is off with the preview feature off", () => {
    stage = "off";
    const a = acc(employee);
    expect([a.budgetApprovals, a.travelBudgets, a.budgetFull]).toEqual([false, false, false]);
  });

  it("gives the Travel Team every line and the Budget filter", () => {
    stage = "enforcing";
    const team: UserInfo = { email: "t@example.com", allocations: { privileges: [1], roles: [] }, travel: { privileges: [1, 5], roles: [] } };
    expect(acc(team).budgetFull).toBe(true);
  });
});

describe("budgets stage from the server", () => {
  const admin: UserInfo = {
    email: "jane@example.com",
    allocations: { privileges: [1, 6, 23], roles: ["app-allocations-admin-super"] },
    travel: { privileges: [1, 29, 49], roles: ["app-travel-admin-super"] },
    budgetOwner: true,
    budgetLeadership: true,
  };
  const at = (budgets?: UserInfo["budgets"]) => engagementAccess({ ...admin, budgets });
  const surfaces = (a: ReturnType<typeof engagementAccess>) => ({
    stage: a.budgetsStage,
    always: [a.budgetsOn, a.travelBudgets, a.budgetAdmin, a.budgetFull],
    afterGoLive: [a.budgetsEnforcing, a.budgetApprovals, a.budgetStep, a.budgetFilter],
  });

  it("is off when the server sends no budgets, and when it says disabled", () => {
    expect(surfaces(at(undefined))).toEqual({ stage: "off", always: [false, false, false, false], afterGoLive: [false, false, false, false] });
    expect(at({ enabled: false, enforcing: true }).budgetsOn).toBe(false);
  });

  it("before go-live shows Travel Budgets, Budget Lines and Leadership Approvers and hides approvals, the preview and the filter", () => {
    expect(surfaces(at({ enabled: true, enforcing: false, effectiveFrom: "2027-01-01T00:00:00Z" }))).toEqual({
      stage: "preview",
      always: [true, true, true, true],
      afterGoLive: [false, false, false, false],
    });
  });

  it("from go-live shows everything", () => {
    expect(surfaces(at({ enabled: true, enforcing: true, effectiveFrom: "2027-01-01T00:00:00Z" }))).toEqual({
      stage: "enforcing",
      always: [true, true, true, true],
      afterGoLive: [true, true, true, true],
    });
  });

  it("keeps an only-agent out of every stage", () => {
    const agent: UserInfo = { ...admin, travel: { privileges: [49], roles: [], agency: { id: 1, name: "A" } } };
    for (const b of [{ enabled: true, enforcing: false }, { enabled: true, enforcing: true }]) {
      const a = engagementAccess({ ...agent, budgets: b });
      expect([a.budgetsOn, a.budgetsEnforcing, a.travelBudgets, a.budgetApprovals]).toEqual([false, false, false, false]);
    }
  });
});
