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

const state = vi.hoisted(() => ({ saveType: vi.fn(), admin: true, types: true }));
vi.mock("../api/useEngagementApi", () => ({
  useEngagementTypes: () => ({
    data: [
      { id: 1, name: "Internal Engagement", kind: "Internal", active: true },
      { id: 3, name: "Customer", kind: "Customer", active: true },
      { id: 5, name: "Marketing Event", kind: "Internal", active: true },
    ],
  }),
}));
vi.mock("../api/useEngagementMutations", () => ({
  useSaveAllocationType: () => ({ mutate: state.saveType, isPending: false }),
  useIdempotencyKey: () => ({ key: "k", renew: vi.fn() }),
}));
vi.mock("../api/useEngagementUserInfo", () => ({
  useEngagementAccess: () => ({ budgetAdmin: state.admin, allocationTypes: state.types }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showSuccess: vi.fn() }),
}));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { HttpError } from "@api/http";
import type { AllocationTypeDef } from "../api/engagementTypes";
import { AllocationTypeDialog } from "./SettingsPage";

const type: AllocationTypeDef = {
  id: "11",
  engagementTypeId: 3,
  name: "Pre-Sale",
  code: "PS",
};
const lines = [
  {
    id: 7,
    year: 2027,
    code: "SALES_EU",
    functionName: "Sales",
    subFunction: "EU",
    name: "Sales: EU",
    holderEmails: [] as string[],
    approvalRequired: false,
    amountUsd: 1,
    status: "Active" as const,
    sortOrder: 1,
  },
];
const withLine = { allocationTypeId: "11", ruleKind: "LINE" as const, lineCode: "SALES_EU" };

const pickNotify = (label: string) => {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Who Is Notified/ }));
  fireEvent.click(within(screen.getByRole("listbox")).getByText(label));
};

const draw = (opts: { typeDef?: AllocationTypeDef; rule?: { allocationTypeId: string; ruleKind: "LINE" | "NONE"; lineCode?: string }; budgets?: boolean; create?: boolean } = {}) =>
  render(
    <AllocationTypeDialog
      type={opts.create ? undefined : (opts.typeDef ?? type)}
      defaultTypeId={3}
      departments={[]}
      budget={opts.budgets === false ? undefined : { rule: opts.rule, lines }}
      onClose={vi.fn()}
    />,
  );

const confirm = (create = false) => fireEvent.click(screen.getByRole("button", { name: create ? "Add Allocation Type" : "Save Changes" }));

const pickLine = () => {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
  fireEvent.click(within(screen.getByRole("listbox")).getByText("Sales: EU"));
};

beforeEach(() => {
  state.admin = true;
  state.types = true;
  state.saveType.mockReset().mockImplementation((_v, o: { onSuccess: (r: unknown) => void }) => o.onSuccess(null));
});

describe("AllocationTypeDialog budget line", () => {
  it("shows the line the type has, and sends it with the save", () => {
    draw({ rule: withLine });
    expect(screen.getByRole("combobox", { name: /Budget Line/ })).toHaveTextContent("Sales: EU");
    confirm();
    expect(state.saveType.mock.calls[0][0]).toMatchObject({ id: "11", budgetLineCode: "SALES_EU" });
  });

  it("needs a line for a type that has none, and saves nothing until one is chosen", () => {
    draw({ rule: { allocationTypeId: "11", ruleKind: "NONE" } });
    confirm();
    expect(state.saveType).not.toHaveBeenCalled();
    expect(screen.getByText("Choose the travel budget line of the allocation type.")).toBeInTheDocument();
    pickLine();
    confirm();
    expect(state.saveType.mock.calls[0][0]).toMatchObject({ budgetLineCode: "SALES_EU" });
  });

  it("needs a line on create too, and sends the code with the new type", () => {
    draw({ create: true });
    fireEvent.change(screen.getByLabelText(/^Allocation Type/), { target: { value: "Workshop" } });
    fireEvent.change(screen.getByLabelText(/Default Engagement Code/), { target: { value: "WS" } });
    pickNotify("Allocations group");
    confirm(true);
    expect(state.saveType).not.toHaveBeenCalled();
    expect(screen.getByText("Choose the travel budget line of the allocation type.")).toBeInTheDocument();
    pickLine();
    confirm(true);
    expect(state.saveType.mock.calls[0][0]).toMatchObject({ name: "Workshop", budgetLineCode: "SALES_EU" });
  });

  it("shows the server's message when it refuses the line", () => {
    state.saveType.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new HttpError("/x", 400, JSON.stringify({ message: "Choose a valid travel budget line." }))));
    draw({ rule: withLine });
    confirm();
    expect(screen.getByText("Choose a valid travel budget line.")).toBeInTheDocument();
  });

  it("is disabled for anyone but a super admin of both apps, says why, and sends no line on edit", () => {
    state.admin = false;
    draw({ rule: withLine });
    expect(screen.getByRole("combobox", { name: /Budget Line/ })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("You do not have permission to set the budget line.")).toBeInTheDocument();
    confirm();
    expect(state.saveType.mock.calls[0][0].budgetLineCode).toBeUndefined();
  });

  it("will not add a type for anyone but a super admin of both apps while budgets are on", () => {
    state.admin = false;
    draw({ create: true, rule: undefined });
    fireEvent.change(screen.getByLabelText(/^Allocation Type/), { target: { value: "Workshop" } });
    fireEvent.change(screen.getByLabelText(/Default Engagement Code/), { target: { value: "WS" } });
    confirm(true);
    expect(state.saveType).not.toHaveBeenCalled();
    expect(screen.getByText("You do not have permission to add an allocation type while travel budgets are on.")).toBeInTheDocument();
  });

  it("lets a budget admin without the allocation types privilege change only the line, with the other fields sent unchanged", () => {
    state.types = false;
    draw({ rule: withLine });
    expect(screen.getByRole("textbox", { name: /^Allocation Type/ })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: /Default Engagement Code/ })).toBeDisabled();
    expect(screen.getByText("Your access lets you change only the budget line. The other fields are read-only.")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("Sales: EU"));
    confirm();
    expect(state.saveType.mock.calls[0][0]).toMatchObject({ id: "11", name: "Pre-Sale", code: "PS", budgetLineCode: "SALES_EU" });
  });

  it("sends the original values unchanged, including an absent colour, on a line-only edit", () => {
    state.types = false;
    draw({ rule: { allocationTypeId: "11", ruleKind: "NONE" } });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("Sales: EU"));
    confirm();
    const sent = state.saveType.mock.calls[0][0];
    expect(sent.color).toBeUndefined();
    expect(sent).toMatchObject({ engagementTypeId: 3, name: "Pre-Sale", code: "PS", budgetLineCode: "SALES_EU" });
  });

  it("lets a line-only budget admin set the line on a type that has no default engagement code", () => {
    state.types = false;
    render(<AllocationTypeDialog type={{ ...type, code: undefined as unknown as string }} defaultTypeId={3} departments={[]} budget={{ rule: { allocationTypeId: "11", ruleKind: "NONE" }, lines }} onClose={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("Sales: EU"));
    confirm();
    expect(state.saveType).toHaveBeenCalled();
    expect(state.saveType.mock.calls[0][0]).toMatchObject({ id: "11", budgetLineCode: "SALES_EU" });
  });

  it("asks for no line and sends none while budgets are off", () => {
    draw({ budgets: false });
    expect(screen.queryByRole("combobox", { name: /Budget Line/ })).not.toBeInTheDocument();
    confirm();
    expect(state.saveType.mock.calls[0][0].budgetLineCode).toBeUndefined();
  });

  it("preselects who is notified from the stored value for each kind of type", () => {
    const { unmount } = draw({ typeDef: { ...type, engagementTypeId: 3 }, rule: withLine });
    expect(screen.getByRole("combobox", { name: /Who Is Notified/ })).toHaveTextContent("Allocations group");
    unmount();
    draw({ typeDef: { ...type, engagementTypeId: 1 }, rule: withLine });
    expect(screen.getByRole("combobox", { name: /Who Is Notified/ })).toHaveTextContent("No one");
  });

  it("offers all three choices for an internal type and two for a customer type, with no blank", () => {
    const { unmount } = draw({ typeDef: { ...type, engagementTypeId: 1 }, rule: withLine });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Who Is Notified/ }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Allocations group", "Reporting lead", "No one"]);
    unmount();
    draw({ rule: withLine });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Who Is Notified/ }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Allocations group", "Reporting lead"]);
  });

  it("sends the original stored value when the choice is unchanged, including an empty one", () => {
    draw({ typeDef: { ...type, engagementTypeId: 1, notifyToAllocations: "" }, rule: withLine });
    confirm();
    expect(state.saveType.mock.calls[0][0].notifyToAllocations).toBe("");
  });

  it("sends the new value only when a different choice is picked", () => {
    draw({ typeDef: { ...type, engagementTypeId: 1, notifyToAllocations: "" }, rule: withLine });
    pickNotify("Reporting lead");
    confirm();
    expect(state.saveType.mock.calls[0][0].notifyToAllocations).toBe("No");
  });

  it("leaves who is notified exactly as stored when only the budget line is set", () => {
    state.types = false;
    draw({ typeDef: { ...type, engagementTypeId: 1, notifyToAllocations: "" }, rule: { allocationTypeId: "11", ruleKind: "NONE" } });
    pickLine();
    confirm();
    expect(state.saveType.mock.calls[0][0].notifyToAllocations).toBe("");
  });

  it("needs a choice on Add, and clears one the new engagement type does not offer", () => {
    draw({ create: true, rule: withLine });
    fireEvent.change(screen.getByLabelText(/^Allocation Type/), { target: { value: "Workshop" } });
    fireEvent.change(screen.getByLabelText(/Default Engagement Code/), { target: { value: "WS" } });
    confirm(true);
    expect(state.saveType).not.toHaveBeenCalled();
    expect(screen.getByText("Choose who is notified.")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Engagement Type/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("Internal Engagement"));
    pickNotify("No one");
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Engagement Type/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("Customer"));
    expect(screen.getByRole("combobox", { name: /Who Is Notified/ })).not.toHaveTextContent("No one");
    confirm(true);
    expect(state.saveType).not.toHaveBeenCalled();
  });
});
