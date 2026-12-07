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

const state = vi.hoisted(() => ({ q: {} as Record<string, unknown>, inform: vi.fn(), informing: false }));
vi.mock("../api/budgetApi", () => ({ useBudgetPreview: () => state.q, useInformTravelTeam: () => ({ mutate: state.inform, isPending: state.informing }) }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({}) }));
vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => (e: string) => ({ fullName: e === "ann@example.com" ? "Ann Lee" : e === "bo@example.com" ? "Bo Tan" : undefined }) }));

import { fireEvent, render, screen } from "@testing-library/react";
import { HttpError } from "@api/http";
import type { BudgetPreview } from "../api/engagementTypes";
import BudgetPreviewCard from "./BudgetPreviewCard";

const preview: BudgetPreview = {
  inScope: true,
  country: "Germany",
  approvalRequired: false,
  needsSpecialApproval: false,
  noLine: false,
  notActive: false,
  goLive: { enforcing: true },
  line: { lineId: 7, name: "Sales: EU", budgetUsd: 75000, spentUsd: 21350.1, upcomingUsd: 8400, leftUsd: 1950, usedPercent: 97.4, holderEmails: ["ann@example.com"] },
  typicalCost: { usd: 2800, basis: "country", sampleSize: 14 },
  warning: true,
  ratesPending: false,
};

const draw = (start = "2027-02-01", action?: "add" | "confirm", creates?: boolean) =>
  render(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate={start} endDate="2027-02-05" action={action} creates={creates} />);

beforeEach(() => {
  state.inform.mockReset();
  state.informing = false;
  state.q = { data: undefined, isPending: true, isError: false };
});

describe("BudgetPreviewCard", () => {
  it("keeps the title and shows no figures while loading", () => {
    draw();
    expect(screen.getByText("Travel Budget")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    expect(screen.queryByText("Budget")).not.toBeInTheDocument();
  });

  it("puts the line name beside the title, with no (i) icons, no timestamp and no allocation type caption", () => {
    state.q = { data: preview, isPending: false, isError: false, dataUpdatedAt: Date.UTC(2026, 10, 24, 8, 15) };
    draw();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByText("From the allocation type")).not.toBeInTheDocument();
    expect(screen.queryByText(/^As of/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^About/ })).not.toBeInTheDocument();
    expect(screen.getByText("Trip cost is an estimate from past trips. You can still add the allocation.")).toBeInTheDocument();
  });

  it("answers first: what is left, what the trip is, and what will be left", () => {
    const line = { ...preview.line!, budgetUsd: 60000, spentUsd: 45, upcomingUsd: 7405, leftUsd: 52550 };
    state.q = { data: { ...preview, line, typicalCost: { usd: 1490, basis: "country", sampleSize: 14 } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("USD 52,550")).toBeInTheDocument();
    expect(screen.getByText("left")).toBeInTheDocument();
    expect(screen.getByText(/This trip is about/).textContent).toBe("This trip is about USD 1,490, so about USD 51,060 will be left.");
    expect(screen.getByText("Trip cost is an estimate from past trips.")).toBeInTheDocument();
    for (const [label, value] of [["Spent so far", "45"], ["Upcoming trips", "7,405"], ["This trip", "about 1,490"], ["Budget", "60,000"]]) {
      expect(screen.getByText(label).parentElement).toHaveTextContent(value);
    }
  });

  it("says when the trip is more than what is left, and when the line has nothing left", () => {
    state.q = { data: preview, isPending: false, isError: false };
    const { unmount } = draw();
    expect(screen.getByText(/This trip is about/).textContent).toBe("This trip is about USD 2,800, which is more than what is left.");
    unmount();
    const line = { ...preview.line!, budgetUsd: 50000, spentUsd: 38900, upcomingUsd: 14200, leftUsd: -3100 };
    state.q = { data: { ...preview, line, typicalCost: { usd: 2300, basis: "country", sampleSize: 3 } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Nothing left")).toBeInTheDocument();
    expect(screen.getByText("on this line")).toBeInTheDocument();
    expect(screen.getByText(/The line is over by/).textContent).toBe("The line is over by USD 3,100. This trip is about USD 2,300.");
    expect(screen.getByText("Trip cost is an estimate from past trips. You can still add the allocation.")).toBeInTheDocument();
  });

  it("with exactly nothing left, does not say the line is over", () => {
    state.q = { data: { ...preview, line: { ...preview.line!, leftUsd: 0 } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Nothing left")).toBeInTheDocument();
    expect(screen.queryByText(/over by/)).not.toBeInTheDocument();
  });

  it("shows a dash for this trip when there are no past trips to estimate from", () => {
    state.q = { data: { ...preview, typicalCost: { basis: "none", sampleSize: 0 } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("There are no past trips to estimate this trip from.")).toBeInTheDocument();
    expect(screen.getByText("This trip").parentElement).toHaveTextContent("—");
  });

  it("before go-live shows one hint and the figures as information, with no approval note", () => {
    state.q = { data: { ...preview, approvalRequired: true, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Budget approval starts on 1 Jan 2999. Until then travel requests are created as usual.")).toBeInTheDocument();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    expect(screen.queryByText(/Approval will be requested/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No approval is needed/)).not.toBeInTheDocument();
  });

  it("tells the help, before go-live, that the steps begin on the go-live date, and not after", async () => {
    state.q = { data: { ...preview, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    const { unmount } = draw();
    fireEvent.click(screen.getByRole("button", { name: "How does this work?" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("From 1 Jan 2999,");
    unmount();
    state.q = { data: { ...preview, goLive: { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true } }, isPending: false, isError: false };
    draw();
    fireEvent.click(screen.getByRole("button", { name: "How does this work?" }));
    expect(await screen.findByRole("dialog")).not.toHaveTextContent("From 1 Jan");
  });

  it("shows no hint once enforcing, and none when budgets are not active", () => {
    state.q = { data: { ...preview, goLive: { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true } }, isPending: false, isError: false };
    const { unmount } = draw();
    expect(screen.queryByText(/Budget approval starts/)).not.toBeInTheDocument();
    unmount();
    state.q = { data: { ...preview, notActive: true, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    draw();
    expect(screen.queryByText(/Budget approval starts/)).not.toBeInTheDocument();
  });

  it("says approval will be requested from the owners, with their faces", () => {
    state.q = { data: { ...preview, approvalRequired: true, line: { ...preview.line!, holderEmails: ["ann@example.com", "bo@example.com"] } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Approval will be requested from Ann Lee and Bo Tan")).toBeInTheDocument();
    expect(screen.getByText("The travel request is created once the budget is approved.")).toBeInTheDocument();
    expect(screen.getByText("AL")).toBeInTheDocument();
  });

  it("says no approval is needed when the line does not need one", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw();
    expect(screen.getByText("No approval is needed.")).toBeInTheDocument();
    expect(screen.getByText("The travel request is created when you add the allocation.")).toBeInTheDocument();
  });

  it("says two approvals are needed when the server says the line has nothing left", () => {
    state.q = { data: { ...preview, approvalRequired: true, needsSpecialApproval: true }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Two approvals are needed")).toBeInTheDocument();
    expect(screen.getByText("First Ann Lee, then a special approval because the line has nothing left. The travel request is created after both.")).toBeInTheDocument();
  });

  it("does not work out the special approval itself: nothing left alone does not say two approvals", () => {
    state.q = { data: { ...preview, approvalRequired: true, line: { ...preview.line!, leftUsd: -5 } }, isPending: false, isError: false };
    draw();
    expect(screen.queryByText("Two approvals are needed")).not.toBeInTheDocument();
    expect(screen.getByText("Approval will be requested from Ann Lee")).toBeInTheDocument();
  });

  it("says approval is needed but no owner is set, in its own words", () => {
    state.q = { data: { ...preview, approvalRequired: true, line: { ...preview.line!, holderEmails: [] } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Approval is needed, but no owner is set on this line yet.")).toBeInTheDocument();
  });

  it("says approval is requested when the allocation is confirmed, for a tentative allocation, with no warning", () => {
    state.q = { data: { ...preview, approvalRequired: true }, isPending: false, isError: false };
    draw("2027-02-01", "add", false);
    expect(screen.getByText("Approval is requested when the allocation is confirmed.")).toBeInTheDocument();
    expect(screen.queryByText(/Approval will be requested/)).not.toBeInTheDocument();
    expect(screen.queryByText(/You can still add/)).not.toBeInTheDocument();
  });

  it("for a tentative allocation that needs no approval, says no approval is needed and when the request is created", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw("2027-02-01", "add", false);
    expect(screen.getByText("No approval is needed.")).toBeInTheDocument();
    expect(screen.getByText("The travel request is created when you confirm the allocation.")).toBeInTheDocument();
    expect(screen.queryByText(/Approval is requested when/)).not.toBeInTheDocument();
  });

  it("words the no-approval note and the missing line for confirming, not adding", () => {
    state.q = { data: preview, isPending: false, isError: false };
    const { unmount } = draw("2027-02-01", "confirm");
    expect(screen.getByText("The travel request is created when you confirm the allocation.")).toBeInTheDocument();
    unmount();
    state.q = { data: { ...preview, line: undefined, noLine: true, warning: false }, isPending: false, isError: false };
    draw("2027-02-01", "confirm");
    expect(screen.getByText("This allocation type has no budget line yet, so this allocation cannot be confirmed until one is set.")).toBeInTheDocument();
    expect(screen.queryByText(/cannot be added/)).not.toBeInTheDocument();
  });

  it("holds the save while the budget is still being read, saying it is checking, and releases it when it fails", () => {
    const blocked = vi.fn();
    state.q = { data: undefined, isPending: true, isFetching: true, isError: false };
    const { rerender } = render(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" onBlockedChange={blocked} />);
    expect(blocked).toHaveBeenLastCalledWith(true, true);
    state.q = { data: undefined, isPending: false, isFetching: false, isError: true };
    rerender(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" onBlockedChange={blocked} />);
    expect(blocked).toHaveBeenLastCalledWith(false, false);
  });

  it("does not hold a tentative allocation while the budget is read", () => {
    const blocked = vi.fn();
    state.q = { data: undefined, isPending: true, isFetching: true, isError: false };
    render(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" creates={false} onBlockedChange={blocked} />);
    expect(blocked).not.toHaveBeenCalledWith(true, true);
  });

  it("words the warning for a status change when asked to confirm", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw("2027-02-01", "confirm");
    expect(screen.getByText(/You can still confirm it.$/)).toBeInTheDocument();
    expect(screen.queryByText(/You can still add/)).not.toBeInTheDocument();
  });

  const noLine = { ...preview, line: undefined, noLine: true, warning: false, goLive: { enforcing: true } };
  const drawNoLine = (blocked = vi.fn(), creates = true) => {
    state.q = { data: noLine, isPending: false, isError: false };
    render(<BudgetPreviewCard engagementId="E1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" creates={creates} allocationTypeId="12" onBlockedChange={blocked} />);
    return blocked;
  };

  it("warns that the allocation cannot be added when the type has no budget line, offers Inform Travel Team, and tells the form it is blocked", () => {
    const blocked = drawNoLine();
    expect(screen.getByText("This allocation type has no budget line yet, so an allocation that needs travel cannot be added.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeInTheDocument();
    expect(blocked).toHaveBeenLastCalledWith(true, false);
  });

  it("calls the request once with the type and engagement, shows it busy, and confirms when sent", () => {
    state.inform.mockImplementation((_v: unknown, o: { onSuccess: (r: unknown) => void }) => o.onSuccess({ sent: true }));
    drawNoLine();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(state.inform).toHaveBeenCalledTimes(1);
    expect(state.inform.mock.calls[0][0]).toEqual({ allocationTypeId: "12", engagementId: "E1" });
    expect(screen.getByText("The Travel Team has been informed. You are copied on the email.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Inform Travel Team" })).not.toBeInTheDocument();
  });

  it("shows the server's message when the Travel Team was already informed", () => {
    state.inform.mockImplementation((_v: unknown, o: { onSuccess: (r: unknown) => void }) => o.onSuccess({ sent: false, message: "The Travel Team was already informed about this allocation type." }));
    drawNoLine();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(screen.getByText("The Travel Team was already informed about this allocation type.")).toBeInTheDocument();
  });

  it("shows the server's message on failure and leaves the button usable", () => {
    state.inform.mockImplementation((_v: unknown, o: { onError: (e: unknown) => void }) => o.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation type already has a budget line." }))));
    drawNoLine();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(screen.getByText("This allocation type already has a budget line.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeEnabled();
  });

  it("shows the button busy and disabled while the request runs", () => {
    state.informing = true;
    drawNoLine();
    expect(screen.getByRole("button", { name: "Informing…" })).toBeDisabled();
  });

  it("shows no button and blocks nothing before go-live", () => {
    state.q = { data: { ...noLine, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    const blocked = vi.fn();
    const { unmount } = render(<BudgetPreviewCard engagementId="E1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" allocationTypeId="12" onBlockedChange={blocked} />);
    expect(screen.queryByRole("button", { name: "Inform Travel Team" })).not.toBeInTheDocument();
    expect(screen.getByText(/Set one before budget approval starts/)).toBeInTheDocument();
    expect(blocked).not.toHaveBeenCalledWith(true);
    unmount();
  });

  it("for a tentative allocation, warns that it cannot be confirmed and offers Inform Travel Team, without blocking it", () => {
    const second = drawNoLine(vi.fn(), false);
    expect(screen.getByText("This allocation type has no budget line yet, so this allocation cannot be confirmed until one is set.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeInTheDocument();
    expect(second).not.toHaveBeenCalledWith(true);
  });

  it("shows one calm notice when budgets are not active, with no figures", () => {
    state.q = { data: { ...preview, notActive: true }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Travel budgets are not active right now.")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(screen.queryByText("Sales: EU")).not.toBeInTheDocument();
  });

  it("says no budget applies when the date is outside every year", () => {
    state.q = { data: { inScope: false, approvalRequired: false, needsSpecialApproval: false, noLine: false, notActive: false, goLive: { enforcing: true }, warning: false, ratesPending: false }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("No travel budget applies to trips starting on this date.")).toBeInTheDocument();
  });

  it("shows the error text when the budget cannot be read, and asks for valid dates first", () => {
    state.q = { data: undefined, isPending: false, isError: true };
    const { unmount } = draw();
    expect(screen.getByText("Budget details could not be loaded. You can still add the allocation.")).toBeInTheDocument();
    unmount();
    draw("");
    expect(screen.getByText("Choose valid dates to see the travel budget.")).toBeInTheDocument();
  });

  it("words the error for a status change when asked to confirm", () => {
    state.q = { data: undefined, isPending: false, isError: true };
    draw("2027-02-01", "confirm");
    expect(screen.getByText("Budget details could not be loaded. You can still confirm it.")).toBeInTheDocument();
  });
});
