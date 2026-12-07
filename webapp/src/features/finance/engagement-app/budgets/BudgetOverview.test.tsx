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

import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => (e: string) => ({ fullName: e === "ann@example.com" ? "Ann Lee" : undefined }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { BudgetSummary, SummaryLine } from "../api/engagementTypes";
import BudgetOverview from "./BudgetOverview";

const line = (o: Partial<SummaryLine>): SummaryLine => ({
  lineId: 1, code: "C", functionName: "Sales", name: "L", budgetUsd: 1000, spentUsd: 0, upcomingUsd: 0, leftUsd: 1000, usedPercent: 0,
  awaitingApprovalUsd: 0, awaitingApprovalCount: 0, holderEmails: [], approvalRequired: false, status: "Active", trips: 0, openTripsWithoutCost: 0, unconvertedCount: 0, ratesPending: false, ...o,
} as SummaryLine);

const lines = [
  line({ lineId: 1, functionName: "Sales", name: "Low", spentUsd: 100, usedPercent: 10, leftUsd: 900 }),
  line({ lineId: 2, functionName: "Eng", name: "Near", spentUsd: 600, upcomingUsd: 250, usedPercent: 85, leftUsd: 150, approvalRequired: true, holderEmails: ["ann@example.com"], awaitingApprovalCount: 2, awaitingApprovalUsd: 5600 }),
  line({ lineId: 3, functionName: "Sales", name: "Over", spentUsd: 1100, usedPercent: 110, leftUsd: -100, approvalRequired: true }),
  line({ lineId: 4, functionName: "Eng", name: "Idle" }),
];

const summary = (o: Partial<BudgetSummary> = {}): BudgetSummary => ({
  year: 2027, years: [2027], ratesPending: false, expenseAvailable: true, goLive: { enforcing: true }, truncated: false, lines,
  totals: { budgetUsd: 4000, spentUsd: 1800, upcomingUsd: 250, leftUsd: 1950, usedPercent: 51.25, awaitingApprovalUsd: 8400, awaitingApprovalCount: 3 },
  unassigned: { spentUsd: 0, trips: 0 }, unconverted: { count: 0, currencies: [] }, ...o,
} as BudgetSummary);

const draw = (ui: ReactElement, url = "/") => render(<MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>);

const open = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

describe("BudgetOverview", () => {
  it("shows the three cards: budget, used with its bar and legend, and left with the allocations waiting", () => {
    draw(<BudgetOverview summary={summary()} />);
    expect(screen.getByText("USD 4,000")).toBeInTheDocument();
    expect(screen.getByText("4 budget lines")).toBeInTheDocument();
    expect(screen.getByText("USD 2,050")).toBeInTheDocument();
    expect(screen.getByText("Spent so far 1,800")).toBeInTheDocument();
    expect(screen.getByText("Upcoming trips 250")).toBeInTheDocument();
    expect(screen.getByText("USD 1,950")).toBeInTheDocument();
    expect(screen.getByText("3 allocations are waiting for approval (USD 8,400)")).toBeInTheDocument();
  });

  it("shows no waiting sentence when nothing waits, or before go-live", () => {
    const none = summary({ totals: { ...summary().totals, awaitingApprovalCount: 0, awaitingApprovalUsd: 0 } });
    const { unmount } = draw(<BudgetOverview summary={none} />);
    expect(screen.queryByText(/waiting for approval/)).not.toBeInTheDocument();
    unmount();
    draw(<BudgetOverview summary={summary()} showAwaiting={false} />);
    expect(screen.queryByText(/waiting for approval/)).not.toBeInTheDocument();
  });

  it("says over budget on the Left card when the total is negative", () => {
    draw(<BudgetOverview summary={summary({ totals: { ...summary().totals, leftUsd: -50 } })} />);
    expect(screen.getByText("USD 50 over budget")).toBeInTheDocument();
  });

  it("groups lines by function with totals, most used group first (Sales is at 60%, Eng at 43%)", () => {
    draw(<BudgetOverview summary={summary()} />);
    const text = document.body.textContent ?? "";
    expect(text.indexOf("Eng2 lines")).toBeGreaterThan(-1);
    expect(text.indexOf("Sales2 lines")).toBeLessThan(text.indexOf("Eng2 lines"));
    expect(screen.getByRole("button", { name: /Sales/ })).toHaveTextContent("2 lines");
    expect(screen.getByRole("button", { name: /Sales/ })).toHaveTextContent("2,000");
  });

  const idle = (lineId: number, functionName: string, o: Partial<SummaryLine> = {}) => line({ lineId, functionName, name: `L${lineId}`, ...o });

  it("opens only the groups that have any use, not the first by position", () => {
    const lines2 = [idle(1, "Zero A"), idle(2, "Active", { spentUsd: 10, usedPercent: 1 }), idle(3, "Zero B")];
    draw(<BudgetOverview summary={summary({ lines: lines2 })} />);
    expect(screen.getByRole("button", { name: /Active/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /Zero A/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: /Zero B/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("L2")).toBeInTheDocument();
    expect(screen.queryByText("L1")).not.toBeInTheDocument();
    open(/Zero A/);
    expect(screen.getByText("L1")).toBeInTheDocument();
    open(/Zero A/);
    expect(screen.queryByText("L1")).not.toBeInTheDocument();
  });

  it("keeps a group open over a match after it was opened by hand and the list is then searched", () => {
    const lines2 = [idle(1, "Zero A"), idle(2, "Zero B")];
    draw(<BudgetOverview summary={summary({ lines: lines2 })} />);
    open(/Zero B/);
    expect(screen.getByText("L2")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search budget lines"), { target: { value: "l2" } });
    expect(screen.getByRole("button", { name: /Zero B/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("L2")).toBeInTheDocument();
  });

  it("rounds the percentage so it agrees with the words beside it", () => {
    const lines2 = [
      idle(1, "Sales", { spentUsd: 1003, budgetUsd: 1000, usedPercent: 100.3, leftUsd: -3 }),
      idle(2, "Sales", { spentUsd: 996, budgetUsd: 1000, usedPercent: 99.6, leftUsd: 4 }),
      idle(3, "Sales", { spentUsd: 796, budgetUsd: 1000, usedPercent: 79.6, leftUsd: 204 }),
    ];
    draw(<BudgetOverview summary={summary({ lines: lines2 })} />);
    expect(screen.getByText("101% · over budget")).toBeInTheDocument();
    expect(screen.getByText("99% · nearly used")).toBeInTheDocument();
    expect(screen.getByText("79%")).toBeInTheDocument();
  });

  it("shows spend with no budget line even when there are no lines at all", () => {
    draw(<BudgetOverview summary={summary({ lines: [], unassigned: { spentUsd: 900, tripsWithoutLine: 1, noTripSpendUsd: 0 } })} />);
    expect(screen.getByText("No Budget Lines Yet")).toBeInTheDocument();
    expect(screen.getByText("USD 900 of spend has no budget line.")).toBeInTheDocument();
  });

  it("opens the first group when nothing is used anywhere, and opens matches when searching", () => {
    const lines2 = [idle(1, "Zero A"), idle(2, "Zero B")];
    const { unmount } = draw(<BudgetOverview summary={summary({ lines: lines2 })} />);
    expect(screen.getByRole("button", { name: /Zero A/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /Zero B/ })).toHaveAttribute("aria-expanded", "false");
    fireEvent.change(screen.getByLabelText("Search budget lines"), { target: { value: "l2" } });
    expect(screen.getByRole("button", { name: /Zero B/ })).toHaveAttribute("aria-expanded", "true");
    unmount();
  });

  it("shows a dash, not 0, in the Used column of groups and lines with no use, and keeps Budget and Left", () => {
    draw(<BudgetOverview summary={summary({ lines: [idle(1, "Zero A", { budgetUsd: 500, leftUsd: 500 })] })} />);
    const group = screen.getByRole("button", { name: /Zero A/ });
    expect(group).toHaveTextContent("500");
    expect(group).toHaveTextContent("—");
    const rowBtn = screen.getByRole("button", { name: /^L1/ });
    expect(rowBtn).toHaveTextContent("—");
    expect(rowBtn).not.toHaveTextContent(/\b0\b/);
  });

  it("says less than 1% for a small use, never 0% beside an amount", () => {
    const small = idle(1, "Sales", { budgetUsd: 100000, spentUsd: 11691, usedPercent: 0.4 });
    draw(<BudgetOverview summary={summary({ lines: [small], totals: { ...summary().totals, budgetUsd: 100000, spentUsd: 11691, upcomingUsd: 0, leftUsd: 88309, usedPercent: 0.4 } })} />);
    expect(screen.getAllByText(/less than 1%/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/^0%/)).not.toBeInTheDocument();
  });

  it("keeps the note short, shows unassigned spend on its own line only when above zero, and titles the bar column Progress", () => {
    const { unmount } = draw(<BudgetOverview summary={summary()} />);
    expect(screen.getByText("Click a line to see its details.")).toBeInTheDocument();
    expect(screen.queryByText(/NetSuite/)).not.toBeInTheDocument();
    expect(screen.queryByText(/no budget line/)).not.toBeInTheDocument();
    expect(screen.getByText("Progress")).toBeInTheDocument();
    unmount();
    draw(<BudgetOverview summary={summary({ unassigned: { spentUsd: 1261, tripsWithoutLine: 2, noTripSpendUsd: 0 } })} />);
    expect(screen.getByText("USD 1,261 of spend has no budget line.")).toBeInTheDocument();
  });

  it("puts the most used line first in a group, with words beside the bar and the dash for no use", () => {
    draw(<BudgetOverview summary={summary()} />);
    const text = document.body.textContent ?? "";
    expect(text.indexOf("Over")).toBeLessThan(text.indexOf("Low"));
    expect(screen.getByText("110% · over budget")).toBeInTheDocument();
    expect(screen.getByText("85% · nearly used")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText("Not used yet")).toBeInTheDocument();
    expect(screen.getByText("-100")).toBeInTheDocument();
  });

  it("shows the three approver forms under each line", () => {
    draw(<BudgetOverview summary={summary()} />);
    expect(screen.getByText("Ann Lee")).toBeInTheDocument();
    expect(screen.getByText(/^Approval by/)).toBeInTheDocument();
    expect(screen.getByText("Approval needed, no owner set")).toBeInTheDocument();
    expect(screen.getAllByText("No approval needed")).toHaveLength(2);
  });

  it("opens a line in place with its figures, the waiting allocations and the special approval sentence", () => {
    draw(<BudgetOverview summary={summary()} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    const near = screen.getByRole("button", { name: /^Near Approval/ });
    expect(near).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(near);
    expect(near).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("region", { name: "Near details" });
    expect(panel).toHaveTextContent("Spent so far");
    expect(panel).toHaveTextContent("USD 600");
    expect(panel).toHaveTextContent("Upcoming trips");
    expect(panel).toHaveTextContent("Waiting for approval");
    expect(panel).toHaveTextContent("2 allocations · USD 5,600");
    expect(panel).toHaveTextContent("Left");
    expect(panel).toHaveTextContent("When the line has nothing left, a special approval is also needed.");
    expect(within(panel).getAllByRole("button", { name: /^What is / })).toHaveLength(4);
    fireEvent.click(near);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("hides the Waiting for approval row when nothing waits on the line", () => {
    draw(<BudgetOverview summary={summary()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Low/ }));
    const panel = screen.getByRole("region", { name: "Low details" });
    expect(panel).not.toHaveTextContent("Waiting for approval");
    expect(panel).not.toHaveTextContent("0 allocations");
  });

  it("leaves out the waiting row before go-live and the special approval sentence for a line that needs no approval", () => {
    draw(<BudgetOverview summary={summary()} showAwaiting={false} />);
    fireEvent.click(screen.getByRole("button", { name: /^Idle/ }));
    const panel = screen.getByRole("region", { name: "Idle details" });
    expect(panel).not.toHaveTextContent("Waiting for approval");
    expect(panel).not.toHaveTextContent("special approval");
  });

  it("filters to lines near or over budget with a count, and goes back with All lines", () => {
    draw(<BudgetOverview summary={summary()} />);
    open("Near or over budget (2)");
    expect(screen.getByRole("button", { name: "Near or over budget (2)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Low")).not.toBeInTheDocument();
    expect(screen.getByText("Near")).toBeInTheDocument();
    open("All lines");
    expect(screen.getByText("Low")).toBeInTheDocument();
  });

  it("searches by name or owner, and says when nothing matches", () => {
    draw(<BudgetOverview summary={summary()} />);
    fireEvent.change(screen.getByLabelText("Search budget lines"), { target: { value: "ann lee" } });
    expect(screen.getByText("Near")).toBeInTheDocument();
    expect(screen.queryByText("Low")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search budget lines"), { target: { value: "zzz" } });
    expect(screen.getByText("No Budget Lines Match")).toBeInTheDocument();
  });

  it("shows a skeleton while loading and an empty state with no lines", () => {
    const { unmount } = draw(<BudgetOverview />);
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
    unmount();
    draw(<BudgetOverview summary={summary({ lines: [] })} />);
    expect(screen.getByText("No Budget Lines Yet")).toBeInTheDocument();
  });

  it("takes the search and the near-or-over filter from the address", () => {
    draw(<BudgetOverview summary={summary()} />, "/?q=near&near=1&year=2027");
    expect(screen.getByRole("textbox", { name: "Search budget lines" })).toHaveValue("near");
    expect(screen.getByRole("button", { name: /Near or over budget/ })).toHaveAttribute("aria-pressed", "true");
  });
});
