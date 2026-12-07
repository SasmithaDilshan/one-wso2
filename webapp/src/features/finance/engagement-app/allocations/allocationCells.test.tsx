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

const access = vi.hoisted(() => ({ budgetAdmin: false, budgetsEnforcing: true }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => access }));
vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => (e: string) => ({ fullName: e === "mei@example.com" ? "Mei Tan" : undefined }) }));

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Allocation, BudgetState } from "../api/engagementTypes";
import { TravelCell } from "./allocationCells";

const held = (state: BudgetState, extra: object = {}): Allocation["budget"] => ({
  state,
  message: { NoLine: "Waiting for a budget line", PendingApproval: "Waiting for budget approval", PendingLeadership: "Waiting for leadership approval", Approved: "", Preparing: "Travel request is being prepared", Rejected: "Budget rejected" }[state],
  line: state === "NoLine" ? undefined : { lineId: 7, name: "Sales: EU" },
  ...extra,
});

const alloc = (over: Partial<Allocation> = {}): Allocation =>
  ({
    id: "A1",
    engagement: { id: "E1" },
    consultant: { email: "jane@example.com", name: "Jane" },
    start: "2027-02-01",
    end: "2027-02-05",
    travelRequired: "Yes",
    travelRequest: "TRV-1",
    ...over,
  }) as unknown as Allocation;

const draw = (a: Allocation) =>
  render(
    <MemoryRouter>
      <TravelCell allocation={a} />
    </MemoryRouter>,
  );

const CHANGE = /Set Another Budget Line|Choose Another Budget Line|^Change$|Choose Budget Line|Another Line/;

beforeEach(() => {
  access.budgetAdmin = false;
  access.budgetsEnforcing = true;
});

describe("TravelCell budget state", () => {
  it("shows no chip for a trip with no budget decision", () => {
    draw(alloc());
    expect(screen.getByText("TRV-1")).toBeInTheDocument();
    expect(screen.queryByText(/Budget/)).not.toBeInTheDocument();
  });

  it.each([
    ["NoLine", "Waiting for a Budget Line"],
    ["PendingApproval", "Awaiting Budget Approval"],
    ["PendingLeadership", "Awaiting Special Approval"],
    ["Rejected", "Budget Rejected"],
    ["Preparing", "Travel Request Being Prepared"],
  ] as const)("shows %s in one shape: the chip, a Details button, and no job number", (state, chip) => {
    draw(alloc({ travelRequest: undefined, budget: held(state) }));
    expect(screen.getByText(chip)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Details" })).toBeInTheDocument();
    expect(screen.queryByText(/TRV-/)).not.toBeInTheDocument();
    expect(screen.queryByText("Not Raised")).not.toBeInTheDocument();
    // The server's sentence and the reason are not stacked in the cell.
    expect(screen.queryByText(held(state)!.message)).not.toBeInTheDocument();
    expect(screen.queryByText(/Budget line:/)).not.toBeInTheDocument();
  });

  it("puts only the line name quietly under the chip, and nothing for NoLine", () => {
    const { unmount } = draw(alloc({ travelRequest: undefined, budget: held("PendingApproval") }));
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    unmount();
    draw(alloc({ travelRequest: undefined, budget: held("NoLine") }));
    expect(screen.queryByText("Sales: EU")).not.toBeInTheDocument();
  });

  it("keeps the reason out of the cell and gives it in the details", () => {
    draw(alloc({ travelRequest: undefined, budget: held("Rejected", { reason: "Not this quarter" }) }));
    expect(screen.queryByText(/Not this quarter/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Not this quarter");
  });
});

describe("TravelCell details", () => {
  const open = (state: BudgetState, extra: object = {}) => {
    draw(alloc({ travelRequest: undefined, budget: held(state, extra) }));
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    return screen.getByRole("dialog");
  };

  it("tells a rejection kindly: the sentence, the reason as a quote, who decided and when, and what the person can do", () => {
    const dialog = open("Rejected", { reason: "Not this quarter", decidedBy: "Mei Tan", decidedAt: "2027-01-10T08:00:00Z" });
    expect(dialog).toHaveTextContent("Travel Budget Details");
    expect(dialog).toHaveTextContent("Unfortunately, the budget owner has not approved the travel budget for this allocation.");
    const quote = dialog.querySelector("blockquote");
    expect(quote).toHaveTextContent("Not this quarter");
    expect(dialog).toHaveTextContent("Decided by Mei Tan on 10 Jan 2027");
    expect(dialog).toHaveTextContent("What you can do");
    expect(dialog).toHaveTextContent("No travel request has been created for this allocation.");
    expect(dialog).toHaveTextContent("Talk to Mei Tan about the reason.");
    expect(dialog).toHaveTextContent("If the trip is still needed, add the person to the engagement again. That starts a new request for approval.");
    const points = [...dialog.querySelectorAll("li")].map((li) => li.textContent);
    expect(points).toEqual(["No travel request has been created for this allocation.", "Talk to Mei Tan about the reason.", "If the trip is still needed, add the person to the engagement again. That starts a new request for approval."]);
    expect(dialog).not.toHaveTextContent(/another budget line|change the budget line/i);
  });

  it("names the decider from the people directory, not the email, and falls back to the email when no name is known", () => {
    const { unmount } = draw(alloc({ travelRequest: undefined, budget: held("Rejected", { decidedBy: "mei@example.com" }) }));
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Decided by Mei Tan");
    expect(screen.getByRole("dialog")).toHaveTextContent("Talk to Mei Tan about the reason.");
    expect(screen.getByRole("dialog")).not.toHaveTextContent("mei@example.com");
    unmount();
    draw(alloc({ travelRequest: undefined, budget: held("Rejected", { decidedBy: "unknown@example.com" }) }));
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Talk to unknown@example.com about the reason.");
  });

  it("does not credit a person when only the date is known, and shows the person alone when there is no date", () => {
    expect(open("Rejected", { decidedAt: "2027-01-10T08:00:00Z" })).toHaveTextContent("Decided on 10 Jan 2027");
  });

  it("shows only the person when the date is unknown", () => {
    expect(open("Rejected", { decidedBy: "Mei Tan" })).toHaveTextContent("Decided by Mei Tan");
  });

  it("names the special approver when the special approval rejected it, and shows no reason or decider when there are none", () => {
    const dialog = open("Rejected", { stage: "special" });
    expect(dialog).toHaveTextContent("Unfortunately, the special approver has not approved the travel budget for this allocation.");
    expect([...dialog.querySelectorAll("li")]).toHaveLength(2);
    expect(dialog).not.toHaveTextContent("Talk to");
    expect(dialog.querySelector("blockquote")).toBeNull();
    expect(dialog).not.toHaveTextContent("Decided by");
  });

  it.each([
    ["PendingApproval", "waiting for the budget owner to approve the travel budget"],
    ["PendingLeadership", "waiting for a special approval"],
    ["NoLine", "waiting for a travel budget line"],
    ["Preparing", "The travel request is being prepared."],
  ] as const)("explains %s in plain words, with no rejection steps", (state, text) => {
    const dialog = open(state);
    expect(dialog).toHaveTextContent(text);
    expect(dialog).not.toHaveTextContent("What you can do");
  });
});

describe("TravelCell approved and preparing", () => {

  it("shows a neutral approved state while there is no job number, and no hold once the trip exists", () => {
    const { unmount } = draw(alloc({ travelRequest: undefined, budget: held("Approved") }));
    expect(screen.getByText("Budget Approved")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Details" })).toBeInTheDocument();
    unmount();
    draw(alloc({ budget: held("Approved") }));
    expect(screen.getByText("TRV-1")).toBeInTheDocument();
    expect(screen.queryByText(/Budget Approved/)).not.toBeInTheDocument();
  });

  it("shows the Preparing state in the same shape, with no job number or line control", () => {
    access.budgetAdmin = true;
    draw(alloc({ travelRequest: undefined, budget: held("Preparing") }));
    expect(screen.getByText("Travel Request Being Prepared")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Details" })).toBeInTheDocument();
    expect(screen.queryByText(/TRV-/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
  });

  it("does not guess: a confirmed allocation with no trip and no budget shows Not Raised, flag on or off", () => {
    draw(alloc({ travelRequest: undefined, status: "Confirmed" } as Partial<Allocation>));
    expect(screen.getByText("Not Raised")).toBeInTheDocument();
    expect(screen.queryByText(/Prepared/)).not.toBeInTheDocument();
  });
});

describe("TravelCell before go-live", () => {
  it("shows what the allocation list showed before the feature: no chip, no message, no action, whatever the server sends", () => {
    access.budgetsEnforcing = false;
    access.budgetAdmin = true;
    draw(alloc({ travelRequest: undefined, budget: held("Rejected", { reason: "No" })}));
    expect(screen.getByText("Not Raised")).toBeInTheDocument();
    expect(screen.queryByText(/Budget|Awaiting/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Budget Line/ })).not.toBeInTheDocument();
  });
});

describe("TravelCell inside a clickable row", () => {
  it("does not let a click on Details reach the row", () => {
    const open = vi.fn();
    render(
      <MemoryRouter>
        <div onClick={open}>
          <TravelCell allocation={alloc({ travelRequest: undefined, budget: held("Rejected") })} />
        </div>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(open).not.toHaveBeenCalled();
  });
});

describe("TravelCell line change", () => {
  it.each(["NoLine", "PendingApproval", "PendingLeadership", "Rejected", "Preparing"] as const)("offers nobody, administrators included, a way to move the allocation to another line, in %s", (state) => {
    access.budgetAdmin = true;
    draw(alloc({ travelRequest: undefined, budget: held(state) }));
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/another (budget )?line/i);
  });

  it("offers nothing on an allocation with a trip, whoever looks", () => {
    access.budgetAdmin = true;
    draw(alloc());
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
  });
});
