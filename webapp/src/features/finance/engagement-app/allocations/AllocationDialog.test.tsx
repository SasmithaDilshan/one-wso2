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

const state = vi.hoisted(() => ({ mutate: vi.fn(), access: { budgetStep: true, budgetsEnforcing: true } }));
vi.mock("../api/useEngagementMutations", () => ({
  useCreateAllocation: () => ({ mutate: state.mutate, isPending: false }),
  useIdempotencyKey: () => ({ key: "k", renew: vi.fn() }),
}));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));
const showSuccess = vi.fn();
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess }) }));
const prefetch = vi.fn();
vi.mock("../api/budgetApi", () => ({ useBudgetPreview: (...args: unknown[]) => prefetch(...args), useAllocationTypeOf: () => ({ id: "12" }) }));
vi.mock("../budgets/BudgetPreviewCard", () => {
  // Like the real card: leaving clears the blocked state.
  function Card({ creates, onBlockedChange, allocationTypeId }: { creates?: boolean; onBlockedChange?: (b: boolean) => void; allocationTypeId?: string }) {
    useEffect(() => () => onBlockedChange?.(false), [onBlockedChange]);
    return (
    <div>
      <p>{creates ? "Budget card, trip created" : "Budget card, no trip yet"}</p>
      <p>{`type ${allocationTypeId}`}</p>
      <button type="button" onClick={() => onBlockedChange?.(true)}>Make blocked</button>
    </div>
    );
  }
  return { default: Card };
});

import { useEffect } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { HttpError } from "@api/http";
import type { Engagement } from "../api/engagementTypes";
import AllocationDialog from "./AllocationDialog";

const engagement = { id: "1", kind: "customer", typeId: 3, title: "Pilot", allocationType: "Pre-Sale", code: "X", start: "2027-02-01", end: "2027-02-05" } as unknown as Engagement;

const draw = () => render(<AllocationDialog engagement={engagement} consultant={{ email: "a@example.com", name: "Ann" }} timeZones={[]} onClose={vi.fn()} />);

const chooseTravel = (value: string) => {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Travel Required/ }));
  fireEvent.click(within(screen.getByRole("listbox")).getByText(value));
};

beforeEach(() => {
  state.access = { budgetStep: true, budgetsEnforcing: true };
  state.mutate.mockReset();
  showSuccess.mockClear();
});

describe("AllocationDialog travel budget", () => {
  it("shows the read-only card when a travel request will be raised, and sends no budget line", () => {
    draw();
    chooseTravel("Yes");
    expect(screen.getByText("Budget card, trip created")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Budget Line/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(state.mutate.mock.calls[0][0].body).not.toHaveProperty("budgetLineId");
  });

  it("shows no card when travel is not required", () => {
    draw();
    chooseTravel("No");
    expect(screen.queryByText(/Budget card/)).not.toBeInTheDocument();
  });

  it("tells the card that a tentative allocation creates no trip", () => {
    draw();
    chooseTravel("Yes");
    fireEvent.click(screen.getByRole("checkbox", { name: "Tentative Allocation" }));
    expect(screen.getByText("Budget card, no trip yet")).toBeInTheDocument();
  });

  it("adds where the budget decision stands to the success message when the trip is held back", () => {
    state.mutate.mockImplementation((_v, o: { onSuccess: (b: unknown) => void }) => o.onSuccess({ state: "PendingApproval", message: "Waiting for budget approval" }));
    draw();
    chooseTravel("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(showSuccess).toHaveBeenCalledWith("Allocation added successfully. Waiting for budget approval");
  });

  it("before go-live shows no budget card and no budget note, and still loads nothing budget-related", () => {
    state.access = { budgetStep: false, budgetsEnforcing: false };
    state.mutate.mockImplementation((_v, o: { onSuccess: (b: unknown) => void }) => o.onSuccess({ state: "PendingApproval", message: "Waiting for budget approval" }));
    draw();
    chooseTravel("Yes");
    expect(screen.queryByText(/Budget card/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(showSuccess).toHaveBeenCalledWith("Allocation added successfully");
  });

  it("disables Add Allocation with a reason while the card says the type has no budget line, and passes the type to the card", () => {
    draw();
    chooseTravel("Yes");
    expect(screen.getByText("type 12")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Make blocked" }));
    expect(screen.getByRole("button", { name: "Add Allocation" })).toBeDisabled();
    expect(screen.getByText("A budget line is needed first.")).toBeInTheDocument();
  });

  it("works as usual when Travel Required is switched to No", () => {
    draw();
    chooseTravel("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Make blocked" }));
    chooseTravel("No");
    expect(screen.queryByText("A budget line is needed first.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Allocation" })).toBeEnabled();
  });

  it("shows the server's message and keeps the dialog open when the save is refused for a missing budget line", () => {
    state.mutate.mockImplementation((_v: unknown, o: { onError: (e: unknown) => void }) =>
      o.onError(new HttpError("/x", 409, JSON.stringify({ reason: "budget_line_missing", message: "This allocation type has no budget line yet. Inform the Travel Team so they can set one." }))),
    );
    draw();
    chooseTravel("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("This allocation type has no budget line yet. Inform the Travel Team so they can set one.");
    expect(screen.getByRole("button", { name: "Add Allocation" })).toBeInTheDocument();
  });

  it("greys out dates before the start date for the end date, following the start date", () => {
    draw();
    const end = () => screen.getByLabelText(/^End Date/) as HTMLInputElement;
    expect(end().min).toBe("2027-02-01");
    fireEvent.change(screen.getByLabelText(/^Start Date/), { target: { value: "2027-02-03" } });
    expect(end().min).toBe("2027-02-03");
  });

  it("shows an error under End Date and blocks Add when the start is moved after the end, without changing the end date", () => {
    draw();
    fireEvent.change(screen.getByLabelText(/^End Date/), { target: { value: "2027-02-02" } });
    fireEvent.change(screen.getByLabelText(/^Start Date/), { target: { value: "2027-02-04" } });
    expect(screen.getByText("End date cannot be before the start date.")).toBeInTheDocument();
    expect((screen.getByLabelText(/^End Date/) as HTMLInputElement).value).toBe("2027-02-02");
    expect(screen.getByRole("button", { name: "Add Allocation" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^End Date/), { target: { value: "2027-02-05" } });
    expect(screen.queryByText("End date cannot be before the start date.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Allocation" })).toBeEnabled();
  });
});
