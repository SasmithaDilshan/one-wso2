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
  decide: vi.fn(),
  invalidate: vi.fn(),
  calls: [] as object[],
  items: [] as object[],
  leadership: false,
  error: false,
  pending: false,
  notActive: false,
  goLive: { enforcing: true } as { effectiveFrom?: string; enforcing: boolean },
  total: undefined as number | undefined,
  success: vi.fn(),
  /** What the allocationId filter answers, per status. */
  linked: { pending: [] as object[], decided: [] as object[] },
  linkedError: false,
}));
vi.mock("../api/budgetApi", async (orig) => ({
  ...(await orig<typeof import("../api/budgetApi")>()),
  useBudgetApprovals: (params: { status?: string; allocationId?: string }, enabled = true) => {
    state.calls.push({ ...params, enabled });
    if (params.allocationId && state.linkedError)
      return { data: undefined, isPending: false, isSuccess: false, isError: true, isFetching: false, error: new Error("Server said no"), refetch: vi.fn() };
    if (params.allocationId)
      return { data: enabled ? { items: state.linked[params.status === "decided" ? "decided" : "pending"], total: 0, leadership: false, notActive: false, goLive: { enforcing: true } } : undefined, isPending: enabled ? false : true, isSuccess: enabled, isError: false };
    return {
      data: state.pending || state.error ? undefined : { items: state.items, total: state.total ?? state.items.length, approver: true, leadership: state.leadership, notActive: state.notActive, goLive: state.goLive },
      isPending: state.pending,
      isPlaceholderData: false,
      isError: state.error,
      isFetching: false,
      error: new Error("Server said no"),
      refetch: vi.fn(),
    };
  },
  useDecideBudgetApproval: () => ({ mutate: state.decide, isPending: false }),
}));
vi.mock("@tanstack/react-query", async (orig) => ({ ...(await orig<typeof import("@tanstack/react-query")>()), useQueryClient: () => ({ invalidateQueries: state.invalidate }) }));
vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => (e: string) => ({ fullName: e === "owner@example.com" ? "Olga Owner" : undefined }) }));
vi.mock("../api/engagementBasis", () => ({ useEngagementBasis: () => ({ key: (...p: unknown[]) => ["engagement-app", ...p] }) }));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: state.success, showError: vi.fn() }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HttpError } from "@api/http";
import BudgetApprovalsList from "./BudgetApprovalsList";

const breakdown = { lineBudgetUsd: 10000, spentUsd: 6000, upcomingUsd: 3000, awaitingApprovalUsd: 1500, leftUsd: 1950, typicalCostUsd: 2800, overBudget: false, overByUsd: 0, incompleteFigures: false };

const alloc = (over: Record<string, unknown> = {}) => withKind({
  allocationId: "1234",
  stage: "OWNER",
  jobNumber: undefined,
  travellerEmail: "a@example.com",
  travellerName: "Tess Traveller",
  country: "Germany",
  startDate: "2027-01-18",
  endDate: "2027-01-22",
  allocationType: "Pre-Sale Engagement",
  customerName: "Acme",
  lineName: "Sales: EU",
  leftUsd: 1950,
  typicalCostUsd: 2800,
  allocatorName: "Alex Allocator",
  breakdown,
  approval: { status: "Pending" },
  canDecide: true,
  stateKey: "Pending#3",
  ...over,
});

/** The items arrive from the mapper with a kind: an allocation, or a first-version trip (no allocation id). */
function withKind<T extends { allocationId?: unknown }>(i: T) {
  return { ...i, kind: i.allocationId === "" ? "trip" : "allocation" };
}

const draw = (url = "/approvals/travel-budgets") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BudgetApprovalsList />
    </MemoryRouter>,
  );

/** The popup opened from the row's Review button. */
const review = () => fireEvent.click(screen.getByRole("button", { name: /^Review/ }));
/** Reject in the popup, then its reason step. */
const startReject = () => {
  review();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reject" }));
};

beforeEach(() => {
  state.decide.mockReset();
  state.invalidate.mockReset();
  state.calls.length = 0;
  state.items = [alloc()];
  state.leadership = false;
  state.error = false;
  state.pending = false;
  state.notActive = false;
  state.goLive = { enforcing: true };
  state.total = undefined;
  state.success.mockReset();
  state.linked = { pending: [], decided: [] };
  state.linkedError = false;
});

describe("BudgetApprovalsList, pending", () => {
  it("shows little in each row: traveller, trip, budget line and estimated cost, with one Review button and no sideways scroll or menu", () => {
    draw();
    for (const text of ["Tess Traveller", "Germany · 18–22 Jan 2027", "Sales: EU", "about USD 2,800"]) expect(screen.getByText(text)).toBeInTheDocument();
    for (const head of ["Traveller", "Trip", "Budget Line", "Estimated Cost"]) expect(screen.getByRole("columnheader", { name: head })).toBeInTheDocument();
    for (const text of ["#1234", "Pre-Sale Engagement", "Acme", "Alex Allocator", "Not created yet", "USD 1,950.00"]) expect(screen.queryByText(text)).not.toBeInTheDocument();
    expect(within(screen.getByRole("table")).getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Review Tess Traveller" })).toHaveTextContent("Review");
    expect(screen.queryByRole("button", { name: /actions|more|Approve|Reject/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Actions", hidden: false })?.closest("[class*='MuiTableContainer']") ?? null).toBeNull();
    expect(state.calls[0]).toMatchObject({ status: "pending" });
  });

  it("opens the popup from the Review button and from a click on the row, with the details the row leaves out", () => {
    draw();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    review();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Travel Budget Approval");
    expect(dialog).toHaveTextContent("Tess Traveller to Germany, 18–22 Jan 2027");
    for (const text of ["#1234", "Pre-Sale Engagement", "Acme", "Germany", "18–22 Jan 2027", "Alex Allocator"]) expect(within(dialog).getAllByText(text).length).toBeGreaterThan(0);
    expect(dialog).not.toHaveTextContent("Not created yet");
    expect(within(dialog).queryByText("Job Number")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Tess Traveller"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Travel Budget Approval");
  });

  it("shows the traveller's name with the email under it, and the budget owners at the owner stage only", () => {
    state.items = [alloc({ holderEmails: ["owner@example.com", "other@example.com"] })];
    const { unmount } = draw();
    review();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Traveller")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Tess Traveller").length).toBeGreaterThan(0);
    expect(within(dialog).getByText("a@example.com")).toBeInTheDocument();
    expect(within(dialog).getByText("Budget Owner")).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Olga Owner, other@example.com");
    unmount();
    state.items = [alloc({ stage: "LEADERSHIP", holderEmails: ["owner@example.com"] })];
    state.leadership = true;
    draw();
    fireEvent.click(within(screen.getByRole("table", { name: "Allocations waiting for special approval" })).getByRole("button", { name: /^Review/ }));
    expect(within(screen.getByRole("dialog")).queryByText("Budget Owner")).not.toBeInTheDocument();
  });

  it("shows no Budget Owner fact when the answer carries no owners", () => {
    draw();
    review();
    expect(within(screen.getByRole("dialog")).queryByText("Budget Owner")).not.toBeInTheDocument();
  });

  it("shows the job number in the popup only when there is one", () => {
    state.items = [alloc({ jobNumber: "J-77" })];
    draw();
    review();
    expect(within(screen.getByRole("dialog")).getByText("Job Number")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent("J-77");
  });

  it("shows the budget answer first, then what each choice does, with Cancel, Reject and Approve all visible", () => {
    draw();
    review();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("USD 1,950");
    expect(dialog).toHaveTextContent("This trip is about USD 2,800, which is more than what is left.");
    for (const [label, value] of [["Spent so far", "6,000"], ["Upcoming trips", "3,000"], ["This trip", "about 2,800"], ["Budget", "10,000"]]) expect(within(dialog).getByText(label).parentElement).toHaveTextContent(value);
    expect(dialog).toHaveTextContent("Approve to let the travel request be created. Reject to stop it, with a reason for the person who added the allocation.");
    for (const name of ["Cancel", "Reject", "Approve"]) expect(within(dialog).getByRole("button", { name })).toBeVisible();
  });

  it("approves at once with the item's stateKey, sending no figures", () => {
    draw();
    review();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.decide).toHaveBeenCalledTimes(1);
    expect(state.decide.mock.calls[0][0]).toEqual({ item: expect.objectContaining({ allocationId: "1234", stateKey: "Pending#3" }), decision: "Approved", reason: undefined });
  });

  it("says a special approval will be needed when the line has nothing left", () => {
    state.items = [alloc({ breakdown: { ...breakdown, leftUsd: 0, overBudget: true } })];
    draw();
    review();
    expect(screen.getByRole("dialog")).toHaveTextContent("Nothing left");
    expect(screen.getByRole("dialog")).toHaveTextContent("If you approve, a special approval is also needed before the travel request is created.");
  });

  it("shows the note and says a special approval is needed when figures are incomplete", () => {
    state.items = [alloc({ breakdown: { ...breakdown, incompleteFigures: true, note: "2 costs in XYZ could not be converted." } })];
    draw();
    review();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("2 costs in XYZ could not be converted.");
    expect(dialog).toHaveTextContent("treated as over budget");
    expect(dialog).toHaveTextContent("If you approve, a special approval is also needed");
  });

  it("shows a 503 and a 403 message, lets the approver try again after the 503 and does not refresh", () => {
    state.decide.mockImplementationOnce((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 503, JSON.stringify({ message: "The figures are not complete yet. Try again in a minute." }))));
    draw();
    review();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(dialog).toHaveTextContent("The figures are not complete yet. Try again in a minute.");
    expect(state.invalidate).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeEnabled();
    state.decide.mockImplementationOnce((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 403, JSON.stringify({ message: "This allocation cannot be decided right now." }))));
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(dialog).toHaveTextContent("This allocation cannot be decided right now.");
  });

  it("does not send a rejection from one click: Reject asks for a reason first, with Back, and Confirm Rejection needs it", () => {
    draw();
    startReject();
    const dialog = screen.getByRole("dialog");
    expect(state.decide).not.toHaveBeenCalled();
    expect(within(dialog).getByLabelText(/Reason/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm Rejection" }));
    expect(state.decide).not.toHaveBeenCalled();
    expect(dialog).toHaveTextContent("Add a reason for the rejection.");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Over budget" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm Rejection" }));
    expect(state.decide.mock.calls[0][0]).toMatchObject({ decision: "Rejected", reason: "Over budget" });
  });

  it("goes Back from the reason step to Approve and Reject, nothing sent", () => {
    draw();
    startReject();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Back" }));
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" })).toBeVisible();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Reject" })).toBeVisible();
    expect(state.decide).not.toHaveBeenCalled();
  });

  it("offers only a read-only View on what the person cannot decide, with no Approve or Reject in its popup", () => {
    state.items = [alloc({ canDecide: false })];
    draw();
    expect(screen.queryByRole("button", { name: /^Review/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View Tess Traveller" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: /Approve|Reject/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("asks for the linked allocation by itself, so it is found whatever page the list is on, and opens its decision in the popup with Reject beside Approve", () => {
    state.total = 60;
    state.items = [alloc({ allocationId: "1" })];
    state.linked.pending = [alloc({ allocationId: "999" })];
    draw("/approvals/travel-budgets?allocation=999");
    expect(state.calls).toContainEqual(expect.objectContaining({ status: "pending", allocationId: "999", enabled: true }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Travel Budget Approval");
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(screen.getByLabelText(/Reason/)).toBeInTheDocument();
  });

  it("keeps the linked dialog open to show a 409 even after the refreshed link no longer finds the allocation", () => {
    state.linked.pending = [alloc({ allocationId: "999" })];
    state.decide.mockImplementation((_v: unknown, o?: { onError: (e: unknown) => void }) => {
      state.linked.pending = [];
      o?.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation was decided already." })));
    });
    draw("/approvals/travel-budgets?allocation=999");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("This allocation was decided already.");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("closes the linked dialog for good when it is cancelled", () => {
    state.linked.pending = [alloc({ allocationId: "999" })];
    draw("/approvals/travel-budgets?allocation=999");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks for a decided allocation only when it is not pending, and shows it read-only with no actions", () => {
    state.linked.decided = [alloc({ allocationId: "999", canDecide: false, approval: { status: "Approved", decidedBy: "o@example.com" } })];
    draw("/approvals/travel-budgets?allocation=999");
    expect(state.calls).toContainEqual(expect.objectContaining({ status: "decided", allocationId: "999", enabled: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Linked allocation" });
    expect(within(table).getByText("Tess Traveller")).toBeInTheDocument();
    expect(within(table).getByText("Budget Approved")).toBeInTheDocument();
    expect(screen.getByText("Allocation 999 is already decided.")).toBeInTheDocument();
    expect(within(table).queryByRole("button", { name: /Review|Approve|Reject/ })).not.toBeInTheDocument();
  });

  it("says the allocation is not in the person's list when neither the pending nor the decided list has it", () => {
    draw("/approvals/travel-budgets?allocation=999");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("This allocation is not in your list of approvals.")).toBeInTheDocument();
  });

  it("does not ask for the decided list while the allocation is pending, and shows a pending one the person cannot decide read-only", () => {
    state.linked.pending = [alloc({ allocationId: "999", canDecide: false })];
    draw("/approvals/travel-budgets?allocation=999");
    expect(state.calls.some((c) => (c as { status?: string; allocationId?: string; enabled?: boolean }).status === "decided" && (c as { enabled?: boolean }).enabled)).toBe(false);
    expect(screen.getByText("You cannot decide this allocation right now.")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Linked allocation" })).queryByRole("button", { name: /Review|Approve|Reject/ })).not.toBeInTheDocument();
  });

  it("shows the failed state with a retry, not 'not in your list', when the linked lookup fails", () => {
    state.linkedError = true;
    draw("/approvals/travel-budgets?allocation=999");
    expect(screen.getByText(/the linked allocation/i)).toBeInTheDocument();
    expect(screen.queryByText("This allocation is not in your list of approvals.")).not.toBeInTheDocument();
  });

  it("asks for no linked allocation without a link", () => {
    draw();
    expect(state.calls.some((c) => (c as { allocationId?: string; enabled?: boolean }).allocationId && (c as { enabled?: boolean }).enabled)).toBe(false);
  });

  it("says Approved or leadership-next from the server's answer, not from the figures loaded earlier", () => {
    state.items = [alloc({ breakdown: { ...breakdown, overBudget: true } })];
    state.decide.mockImplementation((_v: unknown, o?: { onSuccess: (r: unknown) => void }) => o?.onSuccess("Approved"));
    draw();
    review();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.success).toHaveBeenCalledWith("Travel budget approved");
    state.decide.mockImplementation((_v: unknown, o?: { onSuccess: (r: unknown) => void }) => o?.onSuccess("PendingLeadership"));
    review();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.success).toHaveBeenLastCalledWith("Travel budget approved. A special approval is next");
  });

  it("focuses the Reason field when Reject is chosen", () => {
    draw();
    startReject();
    expect(screen.getByLabelText(/Reason/)).toHaveFocus();
  });

  it("words the owner section for an owner and for a super admin who owns no line", () => {
    state.leadership = true;
    draw();
    expect(screen.getByText("Allocations waiting for a budget owner's approval.")).toBeInTheDocument();
    expect(screen.queryByText(/lines you own/)).not.toBeInTheDocument();
  });

  it("has no sticky Actions column and no table scroll area: the rows fit", () => {
    draw();
    expect(document.querySelector("table")).toBeNull();
    expect(document.querySelector("[class*='MuiTableContainer']")).toBeNull();
  });

  it("does not promise the travel request when the figures are missing, because leadership may be next", () => {
    state.items = [alloc({ breakdown: undefined })];
    draw();
    review();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Approve to record your decision. The travel request is created once every required approval is given.");
    expect(dialog).not.toHaveTextContent("Approve to let the travel request be created.");
  });

  it("opens the dialog with the item's stateKey, which is what gets sent", () => {
    draw();
    review();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.decide.mock.calls[0][0].item).toMatchObject({ allocationId: "1234", stateKey: "Pending#3" });
  });

  it("shows the server's message when the row changed after the approver saw it, refreshes the list and blocks a second click", () => {
    state.decide.mockImplementation((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation changed. Review it again." }))));
    draw();
    review();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("This allocation changed. Review it again.");
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["engagement-app", "budgets", "approvals"] });
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("clears the missing-reason error once a reason is typed", () => {
    draw();
    startReject();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirm Rejection" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Add a reason for the rejection.");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "No" } });
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Add a reason for the rejection.");
  });

  it("shows the go-live hint before go-live only", () => {
    state.goLive = { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false };
    const { unmount } = draw();
    expect(screen.getByText("Budget approval starts on 1 Jan 2999. Until then travel requests are created as usual.")).toBeInTheDocument();
    unmount();
    state.goLive = { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true };
    draw();
    expect(screen.queryByText(/Budget approval starts/)).not.toBeInTheDocument();
  });

  it("shows one pager for the merged owner and leadership view, not one under each table", () => {
    state.leadership = true;
    state.total = 60;
    state.items = [alloc()];
    draw();
    expect(document.querySelectorAll(".MuiTablePagination-root")).toHaveLength(1);
  });

  it("shows the server's message on a 409 and refreshes the list, and sends nothing more", () => {
    state.decide.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation was decided already." }))));
    draw();
    review();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("This allocation was decided already.");
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["engagement-app", "budgets", "approvals"] });
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("shows a loading state, a failed state with a retry, and an empty state", () => {
    state.pending = true;
    const { unmount } = draw();
    expect(screen.queryByText("Nothing Waiting for Travel Budget Approval")).not.toBeInTheDocument();
    unmount();
    state.pending = false;
    state.error = true;
    const second = draw();
    expect(screen.getByText(/the budget approvals/i)).toBeInTheDocument();
    second.unmount();
    state.error = false;
    state.items = [];
    draw();
    expect(screen.getByText("Nothing Waiting for Travel Budget Approval")).toBeInTheDocument();
  });
});

describe("BudgetApprovalsList, leadership", () => {
  it("shows a leadership section only to a leadership approver", () => {
    state.items = [alloc(), alloc({ allocationId: "5678", stage: "LEADERSHIP", travellerName: "Lena Leader", approval: { status: "PendingLeadership" } })];
    const { unmount } = draw();
    expect(screen.queryByText("Travel Budget Special Approval")).not.toBeInTheDocument();
    unmount();
    state.leadership = true;
    draw();
    expect(screen.getByText("Travel Budget Owner Approval")).toBeInTheDocument();
    expect(screen.getByText("Travel Budget Special Approval")).toBeInTheDocument();
    const leadership = screen.getByRole("table", { name: "Allocations waiting for special approval" });
    expect(within(leadership).getByText("Lena Leader")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Allocations waiting for budget owner approval" })).queryByText("Lena Leader")).not.toBeInTheDocument();
  });

  it("decides a leadership item at its own stage, with the owner's approval stated", () => {
    state.leadership = true;
    state.items = [alloc({ allocationId: "5678", stage: "LEADERSHIP", breakdown: { ...breakdown, leftUsd: 0, overBudget: true }, approval: { status: "PendingLeadership" } })];
    draw();
    fireEvent.click(within(screen.getByRole("table", { name: "Allocations waiting for special approval" })).getByRole("button", { name: /^Review/ }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Travel Budget Special Approval");
    expect(dialog).toHaveTextContent("Nothing left");
    expect(dialog).not.toHaveTextContent("a special approval is also needed");
  });
});

describe("BudgetApprovalsList, titles", () => {
  it("starts every title with Travel Budget: the sections, the empty states and the popup", () => {
    state.leadership = true;
    state.items = [];
    const { unmount } = draw();
    for (const t of ["Travel Budget Owner Approval", "Travel Budget Special Approval", "Nothing Waiting for Travel Budget Approval", "Nothing Waiting for Travel Budget Special Approval"]) expect(screen.getByText(t)).toBeInTheDocument();
    unmount();
    state.leadership = false;
    state.items = [alloc()];
    draw();
    review();
    expect(screen.getByRole("dialog")).toHaveTextContent("Travel Budget Approval");
  });
});

describe("BudgetApprovalsList, empty sections", () => {
  it("shows an empty section with only its heading, its line and the empty state, with no column headers above nothing", () => {
    state.leadership = true;
    state.items = [alloc()];
    draw();
    expect(screen.getByText("Travel Budget Special Approval")).toBeInTheDocument();
    expect(screen.getByText("Nothing Waiting for Travel Budget Special Approval")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Allocations waiting for special approval" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader", { name: "Traveller" })).toHaveLength(1);
  });

  it("does not call a section empty when its rows may be on another page", () => {
    state.leadership = true;
    state.total = 60;
    state.items = [alloc({ allocationId: "5678", stage: "LEADERSHIP", approval: { status: "PendingLeadership" } })];
    draw();
    expect(screen.getByText("Nothing on This Page")).toBeInTheDocument();
    expect(screen.queryByText("Nothing Waiting for Travel Budget Approval")).not.toBeInTheDocument();
  });

  it("shows no table at all when nothing waits", () => {
    state.items = [];
    draw();
    expect(screen.queryByRole("columnheader")).not.toBeInTheDocument();
  });
});

describe("BudgetApprovalsList, decided", () => {
  it("shows the decided ones with their reason, and no actions", () => {
    state.items = [alloc({ canDecide: false, approval: { status: "Rejected", reason: "Over budget" } })];
    draw("/approvals/travel-budgets?status=decided");
    expect(state.calls[0]).toMatchObject({ status: "decided" });
    expect(screen.getByText("Budget Rejected")).toBeInTheDocument();
    expect(screen.getByText("Over budget")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /actions|more/i })).not.toBeInTheDocument();
  });

  it("says when nothing was decided", () => {
    state.items = [];
    draw("/approvals/travel-budgets?status=decided");
    expect(screen.getByText("No Decisions Yet")).toBeInTheDocument();
  });
});
