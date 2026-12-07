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

const state = vi.hoisted(() => ({
  access: {} as Record<string, boolean>,
  rules: {} as Record<string, unknown>,
  lines: {} as Record<string, unknown>,
  types: [{ id: "11", engagementTypeId: 3, name: "Pre-Sale", code: "PS" }] as unknown[],
  allocations: { data: undefined, isError: false } as Record<string, unknown>,
}));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));
vi.mock("../api/useEngagementApi", () => ({
  useAllocationTypes: () => ({ data: state.types, isPending: false, isPlaceholderData: false, isError: false }),
  useEngagementTypes: () => ({ data: [{ id: 3, name: "Customer", active: true }] }),
  useRoleSettings: () => ({ data: undefined, isPending: true, isError: false }),
  useAllocations: () => state.allocations,
}));
vi.mock("../api/useEngagementMutations", () => ({
  useDeleteAllocationType: () => ({ mutateAsync: vi.fn() }),
  useSaveAllocationType: () => ({ mutate: vi.fn(), isPending: false }),
  useSaveRolePrivileges: () => ({ mutate: vi.fn(), isPending: false }),
  useIdempotencyKey: () => ({ key: "k", renew: vi.fn() }),
}));
vi.mock("../api/budgetApi", () => ({
  useAllocationTypeRules: () => state.rules,
  useBudgetLines: () => state.lines,
}));
vi.mock("../budgets/GoLive", () => ({ ServerGoLiveHint: () => <p>Go-live hint</p> }));
vi.mock("./BudgetLinesSettings", () => ({ default: () => <p>Budget lines tab</p> }));
vi.mock("./SpecialApproversSettings", () => ({ default: () => <p>Leadership tab</p> }));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: vi.fn() }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import SettingsPage from "./SettingsPage";
import type { SettingsTab } from "../engagementPaths";

/** The access the server's `budgets` object gives: on from the preview stage, which is all Settings needs. */
const access = (a: Record<string, boolean>, budgetsOn = true) => ({ ...a, budgetsOn });
const ok = (data: unknown) => ({ data, isPending: false, isError: false, isFetching: false, refetch: vi.fn() });
const Search = () => <p data-testid="search">{useLocation().search}</p>;
const draw = (tab: SettingsTab = "allocation-types", url = "/settings/allocation-types") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <SettingsPage tab={tab} />
      <Search />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.access = access({ allocationTypes: true, budgetAdmin: true, settings: true });
  state.rules = ok([{ allocationTypeId: "11", ruleKind: "NONE" }]);
  state.lines = ok([{ id: 7, code: "SALES_EU", name: "Sales: EU", status: "Active", holderEmails: [] }]);
  state.allocations = { data: undefined, isError: false };
});

describe("Settings tabs", () => {
  it("shows the budget tabs only to a budget admin, and the Allocation Types tab to a budget admin without the Allocations privilege", () => {
    state.access = access({ allocationTypes: false, budgetAdmin: true });
    const { unmount } = draw();
    expect(screen.getByRole("tab", { name: "Allocation Types" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Travel Budgets" })).toBeInTheDocument();
    unmount();
    state.access = access({ allocationTypes: true, budgetAdmin: false });
    draw();
    expect(screen.queryByRole("tab", { name: "Travel Budgets" })).not.toBeInTheDocument();
  });
});

describe("Allocation types, who is notified", () => {
  it("shows who is notified in the table for each stored value and kind of type, and not Yes or No", () => {
    state.types = [
      { id: "1", engagementTypeId: 3, name: "Customer Yes", code: "A", notifyToAllocations: "Yes" },
      { id: "2", engagementTypeId: 3, name: "Customer No", code: "B", notifyToAllocations: "No" },
      { id: "3", engagementTypeId: 3, name: "Customer Empty", code: "C" },
      { id: "4", engagementTypeId: 1, name: "Internal Empty", code: "D" },
      { id: "5", engagementTypeId: 5, name: "Marketing Yes", code: "E", notifyToAllocations: "Yes" },
    ];
    draw();
    const cell = (name: string) => (screen.getByText(name).closest("tr") as HTMLElement).textContent ?? "";
    expect(screen.getByText("Who Is Notified")).toBeInTheDocument();
    expect(cell("Customer Yes")).toContain("Allocations group");
    expect(cell("Customer No")).toContain("Reporting lead");
    expect(cell("Customer Empty")).toContain("Allocations group");
    expect(cell("Internal Empty")).toContain("No one");
    expect(cell("Marketing Yes")).toContain("Allocations group");
    expect(screen.getByText(/Engagement emails go to the Allocations group, to the reporting lead of the person who raised the engagement, or to no one/)).toBeInTheDocument();
    state.types = [{ id: "11", engagementTypeId: 3, name: "Pre-Sale", code: "PS" }];
  });
});

describe("Allocation types, budget line", () => {
  it("shows the failed notice above the types, with the budget cells unknown rather than 'Not set', and opens no dialog", () => {
    state.rules = { data: undefined, isPending: false, isError: true, error: new Error("no"), isFetching: false, refetch: vi.fn() };
    draw();
    expect(screen.getByText(/the budget lines/i)).toBeInTheDocument();
    expect(screen.queryByText("Not set")).not.toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Allocation types" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Edit" })[0]).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add Allocation Type" })).toBeDisabled();
  });

  it("disables Add Allocation Type with the reason for someone who cannot complete it", () => {
    state.access = access({ allocationTypes: true, budgetAdmin: false });
    draw();
    expect(screen.getByRole("button", { name: "Add Allocation Type" })).toBeDisabled();
    expect(screen.getByLabelText("You do not have permission to add an allocation type while travel budgets are on.")).toBeInTheDocument();
  });

  it("hides Add Allocation Type for a line-only budget admin, and shows no budget column when the server sends no budgets", () => {
    state.access = access({ allocationTypes: false, budgetAdmin: true });
    const { unmount } = draw();
    expect(screen.queryByRole("button", { name: "Add Allocation Type" })).not.toBeInTheDocument();
    unmount();
    state.access = access({ allocationTypes: true, budgetAdmin: false }, false);
    draw();
    expect(screen.queryByText("Budget Line")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Allocation Type" })).toBeEnabled();
    expect(screen.queryByText("Go-live hint")).not.toBeInTheDocument();
  });
});

describe("Settings deep link ?type=", () => {
  beforeEach(() => {
    state.types = [
      { id: "11", engagementTypeId: 3, name: "Pre-Sale", code: "PS" },
      { id: "12", engagementTypeId: 3, name: "Workshop", code: "WS" },
    ];
  });

  it("opens the edit dialog of that allocation type for someone who may set the line, and clears the parameter when it closes", () => {
    draw("allocation-types", "/settings/allocation-types?type=12");
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Edit Allocation Type");
    expect(within(dialog).getByLabelText(/^Allocation Type/)).toHaveValue("Workshop");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("search")).toHaveTextContent("");
    expect(screen.getByTestId("search").textContent).not.toContain("type=");
  });

  it("shows only that row, and no dialog, for someone who may not set the line", () => {
    state.access = access({ allocationTypes: true, budgetAdmin: false });
    draw("allocation-types", "/settings/allocation-types?type=12");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Workshop")).toBeInTheDocument();
    expect(screen.queryByText("Pre-Sale")).not.toBeInTheDocument();
  });

  it("keeps ?allocation= working beside it, and does nothing without the parameter", () => {
    state.allocations = { data: { items: [{ id: "A9", engagement: { allocationType: "Pre-Sale", typeId: 3 } }] }, isError: false };
    const { unmount } = draw("allocation-types", "/settings/allocation-types?allocation=A9");
    expect(screen.getByText(/Allocation A9 waits for a budget line/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();
    draw();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Pre-Sale")).toBeInTheDocument();
  });
});

describe("Settings deep link ?allocation=", () => {
  it("names the type and offers Set Budget Line when the allocation is found", () => {
    state.allocations = { data: { items: [{ id: "A9", engagement: { allocationType: "Pre-Sale", typeId: 3 } }] }, isError: false };
    draw("allocation-types", "/settings/allocation-types?allocation=A9");
    expect(screen.getByText("Allocation A9 waits for a budget line. Set the budget line of its allocation type, Pre-Sale.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Set Budget Line" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Edit Allocation Type");
  });

  it("still shows the generic alert and a way to the types without a line when the lookup is forbidden", () => {
    state.allocations = { data: undefined, isError: true };
    draw("allocation-types", "/settings/allocation-types?allocation=A9");
    expect(screen.getByText(/Allocation A9 waits for a budget line\. Find its allocation type in the table below/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show Types Without a Line" }));
    expect(screen.getByRole("table", { name: "Allocation types" })).toBeInTheDocument();
  });

  it("shows no alert without the link, or when the server sends no budgets", () => {
    draw();
    expect(screen.queryByText(/waits for a budget line/)).not.toBeInTheDocument();
  });
});
