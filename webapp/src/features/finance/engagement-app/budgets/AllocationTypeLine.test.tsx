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

const state = vi.hoisted(() => ({ enforcing: true, inform: vi.fn() }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetsEnforcing: state.enforcing }) }));
vi.mock("../api/budgetApi", () => ({ useInformTravelTeam: () => ({ mutate: state.inform, isPending: false }) }));

import { fireEvent, render, screen } from "@testing-library/react";
import type { AllocationTypeDef } from "../api/engagementTypes";
import AllocationTypeLine from "./AllocationTypeLine";

const type = (budgetLine?: AllocationTypeDef["budgetLine"]): AllocationTypeDef => ({ id: "12", engagementTypeId: 3, name: "Pre-Sale", budgetLine });

beforeEach(() => {
  state.enforcing = true;
  state.inform.mockReset();
});

describe("AllocationTypeLine on the engagement form", () => {
  it("shows the type's line, quietly", () => {
    render(<AllocationTypeLine type={type({ code: "SALES_CHANNEL", name: "Sales: Channel Team" })} />);
    expect(screen.getByText("Travel budget line: Sales: Channel Team")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says the type has no line and offers Inform Travel Team, sending the type only (no engagement yet)", () => {
    state.inform.mockImplementation((_v: unknown, o: { onSuccess: (r: unknown) => void }) => o.onSuccess({ sent: true }));
    render(<AllocationTypeLine type={type(null)} />);
    expect(screen.getByText("This allocation type has no travel budget line yet. Allocations that need travel cannot be added until one is set.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(state.inform.mock.calls[0][0]).toEqual({ allocationTypeId: "12", engagementId: undefined });
    expect(screen.getByText("The Travel Team has been informed. You are copied on the email.")).toBeInTheDocument();
  });

  it("shows nothing when the server says nothing about a line, when no type is chosen, or before budget approval starts", () => {
    const { container, rerender } = render(<AllocationTypeLine type={type(undefined)} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<AllocationTypeLine />);
    expect(container).toBeEmptyDOMElement();
    state.enforcing = false;
    rerender(<AllocationTypeLine type={type(null)} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("starts afresh for another allocation type: the first type's success message does not carry over", () => {
    state.inform.mockImplementation((_v: unknown, o: { onSuccess: (r: unknown) => void }) => o.onSuccess({ sent: true }));
    const { rerender } = render(<AllocationTypeLine type={type(null)} />);
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(screen.getByText("The Travel Team has been informed. You are copied on the email.")).toBeInTheDocument();
    rerender(<AllocationTypeLine type={{ ...type(null), id: "13", name: "Delivery" }} />);
    expect(screen.queryByText("The Travel Team has been informed. You are copied on the email.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeInTheDocument();
  });
});
