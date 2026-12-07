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

import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ owner: true, total: 3 as number | undefined }));
vi.mock("../api/budgetApi", () => ({ useBudgetApprovals: () => ({ data: state.total === undefined ? undefined : { total: state.total } }) }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetApprovals: state.owner }) }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import BudgetApprovalNotice from "./BudgetApprovalNotice";

const draw = () =>
  render(
    <MemoryRouter>
      <BudgetApprovalNotice />
    </MemoryRouter>,
  );

describe("BudgetApprovalNotice", () => {
  it("tells an approver how many allocations wait and links to them", () => {
    state.owner = true;
    state.total = 3;
    draw();
    expect(screen.getByText("3 allocations are in your budget approvals.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review" })).toHaveAttribute("href", "/finance/engagement-app/approvals/travel-budgets");
  });

  it("says allocation in the singular, and shows nothing for none or for a person who owns no line", () => {
    state.total = 1;
    const { unmount } = draw();
    expect(screen.getByText("1 allocation is in your budget approvals.")).toBeInTheDocument();
    unmount();
    state.total = 0;
    expect(draw().container).toBeEmptyDOMElement();
  });

  it("is empty for someone who owns no line", () => {
    state.owner = false;
    state.total = 5;
    expect(draw().container).toBeEmptyDOMElement();
  });
});
