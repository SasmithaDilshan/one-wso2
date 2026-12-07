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

vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetAdmin: false, budgetsEnforcing: true }) }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Allocation } from "../api/engagementTypes";
import { AllocationRecords } from "../engagements/EngagementPage";

const row = (over: Partial<Allocation>): Allocation =>
  ({
    id: "A1",
    engagement: { id: "E1" },
    consultant: { email: "t@example.com", name: "Tess Traveller" },
    start: "2027-02-01",
    end: "2027-02-05",
    travelRequired: "Yes",
    status: "Confirmed",
    ...over,
  }) as unknown as Allocation;

describe("AllocationRecords (the engagement page and the Allocate page)", () => {
  it("shows the budget state of an allocation awaiting approval, not Not Raised, like the other allocation lists", () => {
    render(
      <MemoryRouter>
        <AllocationRecords
          allocations={[row({ budget: { state: "PendingApproval", message: "Waiting for budget approval" } })]}
          canChangeStatus={false}
          onChangeStatus={() => undefined}
          empty={<></>}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Awaiting Budget Approval")).toBeInTheDocument();
    expect(screen.queryByText("Not Raised")).not.toBeInTheDocument();
  });
});
