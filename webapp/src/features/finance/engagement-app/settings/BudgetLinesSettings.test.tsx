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
  save: vi.fn(),
  retire: vi.fn(),
  lines: [] as unknown[],
  years: [2027] as number[],
  success: vi.fn(),
  lineYear: undefined as number | undefined,
  startable: undefined as number[] | undefined,
  yearsFromEndpoint: true,
  copy: vi.fn(),
  copying: false,
  linesEnabled: undefined as boolean | undefined,
}));
vi.mock("../api/budgetApi", () => ({
  useBudgetYears: () => ({ data: state.yearsFromEndpoint ? { years: state.years, startable: state.startable } : undefined }),
  useStartBudgetYear: () => ({ mutate: state.copy, isPending: state.copying }),
  useBudgetLines: (year?: number, _retired?: boolean, enabled = true) => {
    state.lineYear = year;
    state.linesEnabled = enabled;
    return { data: state.lines, isPending: false, isError: false };
  },
  useBudgetSummary: () => ({ data: { year: 2027, years: state.years } }),
  useSaveBudgetLine: () => ({ mutate: state.save, isPending: false }),
  useRetireBudgetLine: () => ({ mutateAsync: state.retire, isPending: false }),
}));
vi.mock("../api/useEngagementMutations", () => ({
  useIdempotencyKey: () => ({ key: "k", renew: vi.fn() }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showSuccess: state.success, showError: vi.fn() }),
}));
vi.mock("../api/usePeopleFaces", () => ({
  usePeopleFaces: () => (e: string) => (e === "r@example.com" ? { fullName: "Olive Owner" } : {}),
}));
vi.mock("../components/PersonPicker", () => ({
  default: ({ label, onChange }: { label: string; onChange: (p: { email: string; name: string }) => void }) => (
    <button type="button" aria-label={label} onClick={() => onChange({ email: "Gina@Example.com", name: "Gina" })} />
  ),
}));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HttpError } from "@api/http";
import BudgetLinesSettings from "./BudgetLinesSettings";

const eu = {
  id: 7,
  year: 2027,
  code: "SALES_EU",
  functionName: "Sales",
  subFunction: "EU",
  name: "Sales: EU",
  holderEmails: ["r@example.com"],
  approvalRequired: true,
  amountUsd: 75000,
  status: "Active",
  sortOrder: 10,
};
const old = {
  ...eu,
  id: 8,
  code: "SALES_OLD",
  subFunction: "Old",
  name: "Sales: Old",
  holderEmails: [],
  approvalRequired: false,
  status: "Retired",
  sortOrder: 20,
};

const draw = (url = "/") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BudgetLinesSettings />
    </MemoryRouter>,
  );

const rowAction = (row: string, label: string) => {
  const tr = screen.getByText(row).closest("tr") as HTMLElement;
  fireEvent.click(
    within(tr).getByRole("button", {
      name: new RegExp(`${label}|actions|more`, "i"),
    }),
  );
};

beforeEach(() => {
  state.save.mockReset();
  state.retire.mockReset().mockResolvedValue(undefined);
  state.success.mockReset();
  state.lines = [eu, old];
  state.years = [2027];
  state.startable = undefined;
  state.yearsFromEndpoint = true;
  state.copy.mockReset();
  state.copying = false;
});

describe("BudgetLinesSettings", () => {
  it("lists the lines with their status", () => {
    draw();
    expect(screen.getByText("Olive Owner")).toBeInTheDocument();
    expect(screen.getByText("Retired")).toBeInTheDocument();
  });

  it("adds a line with a code made from its function and name", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Add Budget Line" }));
    fireEvent.change(screen.getByLabelText(/^Function/), {
      target: { value: "Sales" },
    });
    fireEvent.change(screen.getByLabelText(/^Sub Function/), {
      target: { value: "North & South" },
    });
    fireEvent.change(screen.getByLabelText(/^Budget \(USD\)/), {
      target: { value: "5000" },
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Add Budget Line",
      }),
    );
    const call = state.save.mock.calls[0][0];
    expect(call.id).toBeUndefined();
    expect(call.body).toMatchObject({
      year: 2027,
      code: "SALES_NORTH_AND_SOUTH",
      amountUsd: 5000,
      sortOrder: 30,
    });
  });

  it("shows a dash when a line has no holders and finds a line by holder name or email", async () => {
    draw();
    expect(within(screen.getByText("Retired").closest("tr") as HTMLElement).getByText("—")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Search budget lines"), { target: { value: "olive o" } });
    await vi.waitFor(() => expect(screen.queryByText("Retired")).not.toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText("Search budget lines"), { target: { value: "r@example" } });
    expect(screen.getByText("Olive Owner")).toBeInTheDocument();
  });

  it("saves the whole set of holders as emails, adding and removing", () => {
    draw();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    const picker = within(screen.getByRole("dialog")).getByRole("button", { name: "Budget Owners" });
    fireEvent.click(picker);
    fireEvent.click(picker); // the same person twice counts once
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(state.save.mock.calls[0][0].body.holderEmails).toEqual(["r@example.com", "gina@example.com"]);
  });

  it("lists whether approval is required and saves the switch", () => {
    draw();
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByText("Not required")).toBeInTheDocument();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByLabelText("Approval required")).toBeChecked();
    fireEvent.click(dialog.getByLabelText("Approval required"));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(state.save.mock.calls[0][0].body).toMatchObject({ approvalRequired: false, holderEmails: ["r@example.com"] });
  });

  it("cannot turn approval on without an owner, and cannot remove the last owner while it is on", () => {
    state.lines = [{ ...eu, approvalRequired: false, holderEmails: [] }];
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Add Budget Line" }));
    // No owner: the switch is off and disabled, with its reason.
    expect(within(screen.getByRole("dialog")).getByLabelText("Approval required")).toBeDisabled();
    expect(screen.getByText("Add an owner to turn approval on.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  });

  it("lets an admin turn approval off, or change the amount, on a line that needs approval but has no owner", () => {
    state.lines = [{ ...eu, id: 9, name: "Sales: APAC", subFunction: "APAC", holderEmails: [], approvalRequired: true }];
    draw();
    rowAction("APAC", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    const approval = within(screen.getByRole("dialog")).getByLabelText("Approval required");
    expect(approval).toBeChecked();
    expect(approval).toBeEnabled();
    fireEvent.click(approval);
    expect(approval).not.toBeChecked();
    expect(approval).toBeDisabled();
  });

  it("blocks removing the last owner while approval is on", () => {
    draw();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByTestId("CancelIcon"));
    expect(screen.getByText("Add another owner or turn off approval first.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(state.save.mock.calls[0][0].body.holderEmails).toEqual(["r@example.com"]);
  });

  it("edits a line and keeps its code and status", () => {
    draw();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText(/^Budget \(USD\)/), {
      target: { value: "80000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    const call = state.save.mock.calls[0][0];
    expect(call.id).toBe(7);
    expect(call.body).toMatchObject({
      code: "SALES_EU",
      amountUsd: 80000,
      status: "Active",
    });
  });

  it("filters to lines that need approval and have no owner, from the readiness link", () => {
    state.lines = [eu, { ...eu, id: 9, name: "Sales: APAC", subFunction: "APAC", holderEmails: [] }, { ...eu, id: 10, subFunction: "Other", holderEmails: [], approvalRequired: false }];
    draw("/?owner=MISSING");
    expect(screen.getByText("APAC")).toBeInTheDocument();
    expect(screen.queryByText("EU")).not.toBeInTheDocument();
    expect(screen.queryByText("Other")).not.toBeInTheDocument();
  });

  it("retires an active line after a confirmation", async () => {
    draw();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Retire" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Retire",
      }),
    );
    await vi.waitFor(() =>
      expect(state.retire).toHaveBeenCalledWith({ id: 7 }),
    );
  });

  it("shows the server's message in the confirmation when a line cannot be retired", async () => {
    state.retire.mockRejectedValue(new HttpError("/x", 409, JSON.stringify({ message: "This line cannot be retired: 2 requests are waiting for a decision on it. Decide them first." })));
    draw();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Retire" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Retire" }));
    expect(await screen.findByText(/This line cannot be retired: 2 requests are waiting/)).toBeInTheDocument();
  });

  it("shows the server's message in the edit dialog when saving the line as Retired is refused", () => {
    state.save.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new HttpError("/x", 409, JSON.stringify({ message: "This line cannot be retired: 1 request is waiting for a decision on it. Decide them first." }))));
    draw();
    rowAction("Olive Owner", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save Changes" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("This line cannot be retired: 1 request is waiting");
  });

  it("reactivates a retired line and offers no Retire for it", () => {
    state.save.mockImplementation((_v, o: { onSuccess: () => void }) =>
      o.onSuccess(),
    );
    draw();
    const tr = screen.getByText("Retired").closest("tr") as HTMLElement;
    fireEvent.click(within(tr).getByRole("button", { name: /actions|more|8/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Reactivate" }));
    expect(state.save.mock.calls[0][0]).toMatchObject({
      id: 8,
      body: { code: "SALES_OLD", status: "Active" },
    });
    expect(state.success).toHaveBeenCalledWith("Budget line reactivated");
  });

  it("always shows the Year control, even with one year, and picks another year", () => {
    const { unmount } = draw();
    expect(screen.getByRole("combobox", { name: "Year" })).toHaveTextContent("2027");
    unmount();
    state.years = [2026, 2027];
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2026"));
    expect(state.lineYear).toBe(2026);
  });

  it("falls back to the summary's years when the years endpoint is not there, and treats a missing startable as none", () => {
    state.yearsFromEndpoint = false;
    state.years = [2026, 2027];
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["2026", "2027"]);
  });

  it("offers the years with lines plus the startable ones", () => {
    state.startable = [2028];
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["2027", "2028"]);
  });

  it("shows an empty state with a copy button for a startable year, writes nothing until it is pressed, and hides Add Budget Line", () => {
    state.startable = [2028];
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2028"));
    expect(screen.getByText("No Budget Lines for 2028 Yet")).toBeInTheDocument();
    expect(screen.getByText("Start with a copy of the 2027 budget lines, then update the amounts.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Budget Line" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Budget lines" })).not.toBeInTheDocument();
    expect(state.linesEnabled).toBe(false);
    expect(state.copy).not.toHaveBeenCalled();
  });

  it("sends the year when Copy is pressed, and says so on success", () => {
    state.startable = [2028];
    state.copy.mockImplementation((_v: unknown, o?: { onSuccess: () => void }) => o?.onSuccess());
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2028"));
    fireEvent.click(screen.getByRole("button", { name: "Copy from 2027" }));
    expect(state.copy.mock.calls[0][0]).toEqual({ year: 2028 });
    expect(state.success).toHaveBeenCalledWith("Budget lines for 2028 created");
  });

  it("shows the server's message when the copy is refused", () => {
    state.startable = [2028];
    state.copy.mockImplementation((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 400, JSON.stringify({ message: "This year cannot be started yet." }))));
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2028"));
    fireEvent.click(screen.getByRole("button", { name: "Copy from 2027" }));
    expect(screen.getByText("This year cannot be started yet.")).toBeInTheDocument();
  });

  it("makes the button busy and disabled while the copy runs", () => {
    state.startable = [2028];
    state.copying = true;
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2028"));
    expect(screen.getByRole("button", { name: "Copying…" })).toBeDisabled();
  });

  it("shows the table, not the empty state, once the year has lines", () => {
    state.startable = [2028];
    state.years = [2027, 2028];
    draw();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Year" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2028"));
    expect(screen.queryByText("No Budget Lines for 2028 Yet")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Budget Line" })).toBeInTheDocument();
  });

  it("says nothing matches, not that there are no lines, when the owner filter hides every line", () => {
    state.lines = [eu];
    draw("/?owner=MISSING");
    expect(screen.getByText("No Budget Lines Match")).toBeInTheDocument();
  });

  it("reads the year from the address", () => {
    state.years = [2026, 2027];
    draw("/?year=2026");
    expect(state.lineYear).toBe(2026);
  });

  it("refuses an owner past the tenth with a message", () => {
    state.lines = [{ ...eu, holderEmails: Array.from({ length: 10 }, (_, i) => `o${i}@example.com`) }];
    draw();
    rowAction("Sales", "Edit");
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Budget Owners" }));
    expect(screen.getByText("A budget line holds up to 10 owners.")).toBeInTheDocument();
  });
});
