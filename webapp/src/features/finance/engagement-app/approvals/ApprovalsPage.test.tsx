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

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ access: {} as Record<string, unknown>, total: 3 as number | undefined, tabs: { internal: 5, events: 2 } }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));
vi.mock("../api/budgetApi", () => ({ useBudgetApprovals: () => ({ data: state.total === undefined ? undefined : { total: state.total }, isPending: false }) }));
vi.mock("../api/useEngagementApi", () => ({ useApprovals: (segment: "internal" | "events", _p: object, enabled: boolean) => ({ data: enabled ? { total: state.tabs[segment] } : undefined, isPending: !enabled }) }));
vi.mock("../budgets/BudgetApprovalsList", () => ({ default: () => <p>Budget approvals list</p> }));
vi.mock("../components/EaPage", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { ApprovalsIndex, BudgetApprovalsPage } from "./ApprovalsPage";

const Where = () => <p>{useLocation().pathname}</p>;
const draw = (ui: React.ReactNode, path = "/finance/engagement-app/approvals") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={ui} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  state.total = 3;
  state.access = { p: { a: { has: () => false } }, approvals: false, budgetApprovals: true, budgetsEnforcing: true };
});

describe("Approvals for a budget-only person", () => {
  it("sends them to the Travel Budgets tab, because they have no engagement approvals", () => {
    draw(<ApprovalsIndex />);
    expect(screen.getByText("/finance/engagement-app/approvals/travel-budgets")).toBeInTheDocument();
  });

  it("keeps the tab away from anyone without budget approvals (before go-live, or not an approver)", () => {
    state.access = { p: { a: { has: () => false } }, approvals: false, budgetApprovals: false };
    draw(<BudgetApprovalsPage />, "/finance/engagement-app/approvals/travel-budgets");
    expect(screen.queryByText("Travel Budgets")).not.toBeInTheDocument();
  });

  it("shows the Travel Budgets tab with the server's total (the first-version trips are listed apart, not added)", () => {
    draw(<BudgetApprovalsPage />, "/finance/engagement-app/approvals/travel-budgets");
    expect(screen.getByText("Travel Budgets")).toBeInTheDocument();
    expect(screen.getByText("Budget approvals list")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("keeps the Internal Engagements and Marketing Events badges on the Travel Budgets tab", () => {
    state.access = { p: { a: { has: () => true } }, approvals: true, budgetApprovals: true, budgetsEnforcing: true };
    draw(<BudgetApprovalsPage />, "/finance/engagement-app/approvals/travel-budgets");
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
