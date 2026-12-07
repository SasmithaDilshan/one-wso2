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

const state = vi.hoisted(() => ({ enforcing: true }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetsEnforcing: state.enforcing }) }));
vi.mock("../api/budgetApi", () => ({ useAllocationTypeOf: () => ({ id: "12" }), useInformTravelTeam: () => ({ mutate: vi.fn(), isPending: false }) }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Engagement } from "../api/engagementTypes";
import { DetailsTab } from "./EngagementPage";

const e = { id: "E1", kind: "internal", typeId: 1, typeName: "Internal", allocationType: "Team Event", title: "T", account: "", nature: "On-site", country: "LK", start: "2027-02-01", end: "2027-02-02" } as unknown as Engagement;

describe("Engagement details, travel budget line", () => {
  it("says what the missing line means and offers Inform Travel Team", () => {
    render(<MemoryRouter><DetailsTab e={e} /></MemoryRouter>);
    expect(screen.getByText("Travel Budget Line (From Allocation Type)")).toBeInTheDocument();
    expect(screen.getByText(/Not set/)).toBeInTheDocument();
    expect(screen.getByText("Allocations that need travel cannot be added until a budget line is set.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeInTheDocument();
  });

  it("shows the line when there is one, and nothing before budget approval starts", () => {
    const { unmount } = render(<MemoryRouter><DetailsTab e={{ ...e, budgetLine: { code: "X", name: "Sales: EU" } }} /></MemoryRouter>);
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Inform Travel Team" })).not.toBeInTheDocument();
    unmount();
    state.enforcing = false;
    render(<MemoryRouter><DetailsTab e={e} /></MemoryRouter>);
    expect(screen.queryByText("Travel Budget Line (From Allocation Type)")).not.toBeInTheDocument();
  });
});
