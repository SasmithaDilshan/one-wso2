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

const state = vi.hoisted(() => ({ access: {} as Record<string, boolean> }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));

import { render, screen } from "@testing-library/react";
import type { TravelRequest } from "../api/engagementTypes";
import { InfoTab } from "./TravelRequestPage";

const trip = (over: Partial<TravelRequest> = {}): TravelRequest =>
  ({
    jobNumber: "TRV-1",
    country: "Germany",
    status: "New",
    budget: { jobNumber: "TRV-1", line: { lineId: 7, name: "Sales: EU" } },
    ...over,
  }) as unknown as TravelRequest;

beforeEach(() => {
  state.access = { onlyAgent: false, budgetsEnforcing: true };
});

describe("Travel request info tab, budget block", () => {
  it("shows the budget line from the allocation type once budget approval has started", () => {
    render(<InfoTab t={trip()} />);
    expect(screen.getByText("Budget Line (From Allocation Type)")).toBeInTheDocument();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
  });

  it("shows no budget fact before go-live", () => {
    state.access = { onlyAgent: false, budgetsEnforcing: false };
    render(<InfoTab t={trip()} />);
    expect(screen.queryByText(/Budget Line/)).not.toBeInTheDocument();
  });

  it("shows an only-agent nothing about the budget", () => {
    state.access = { onlyAgent: true, budgetsEnforcing: true };
    const { container } = render(<InfoTab t={trip()} />);
    expect(screen.queryByText(/Budget Line/)).not.toBeInTheDocument();
    expect(screen.queryByText("Sales: EU")).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/budget/i);
  });

  it("shows no hold alert: a travel request exists only after its budget is approved", () => {
    render(<InfoTab t={trip()} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
