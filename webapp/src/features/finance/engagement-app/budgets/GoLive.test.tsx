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

const state = vi.hoisted(() => ({ q: {} as Record<string, unknown>, info: undefined as unknown }));
vi.mock("../api/budgetApi", () => ({ useBudgetReadiness: () => state.q }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetsInfo: state.info }) }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { GoLiveHint, GoLiveReadiness, ServerGoLiveHint } from "./GoLive";
import { gapText } from "./budgetFormat";

const before = { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false };
const check = (code: string, ok: boolean, count = 0, message = "", items: string[] = []) => ({ code, ok, count, message, items });
const ready = (checks: unknown[], goLive: object = before, extra: object = {}) => ({ data: { goLive, installed: true, ready: checks.every((c) => (c as { ok: boolean }).ok), checks, ...extra }, isPending: false, isError: false });
const draw = () => render(<MemoryRouter><GoLiveReadiness /></MemoryRouter>);

beforeEach(() => {
  state.q = ready([]);
  state.info = undefined;
});

describe("GoLiveHint", () => {
  it("shows one calm hint with the date before go-live, nothing after it or when not active", () => {
    const { container, rerender } = render(<GoLiveHint goLive={before} />);
    expect(container).toHaveTextContent("Budget approval starts on 1 Jan 2999. Until then travel requests are created as usual.");
    rerender(<GoLiveHint goLive={{ effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true }} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<GoLiveHint goLive={before} notActive />);
    expect(container).toBeEmptyDOMElement();
    // The server's state decides, not the clock: a tab that has not read /user-info since go-live keeps the hint until it does.
    rerender(<GoLiveHint goLive={{ effectiveFrom: "2020-01-01T00:00:00Z", enforcing: false }} />);
    expect(container).toHaveTextContent("Budget approval starts on 1 Jan 2020.");
  });

  it("reads when approval starts from what the server says in /user-info, and shows nothing once enforcing or without budgets", () => {
    state.info = { enabled: true, enforcing: false, effectiveFrom: "2999-01-01T00:00:00Z" };
    const { container, rerender } = render(<ServerGoLiveHint />);
    expect(screen.getByText(/Budget approval starts on 1 Jan 2999/)).toBeInTheDocument();
    state.info = { enabled: true, enforcing: true, effectiveFrom: "2999-01-01T00:00:00Z" };
    rerender(<ServerGoLiveHint />);
    expect(container).toBeEmptyDOMElement();
    state.info = undefined;
    rerender(<ServerGoLiveHint />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("GoLiveReadiness", () => {
  it("lists each gap as a sentence with its count and where it is fixed", () => {
    state.q = ready([
      check("types_without_line", false, 3, "Allocation types without a budget line", ["Pre-Sale", "Workshop", "Event"]),
      check("leadership_empty", false, 1, "No leadership approvers are set"),
      check("budget_year", true),
      check("line_recipients_empty", false, 1, "Nobody is set to be told when an allocation waits for a line"),
    ]);
    draw();
    expect(screen.getByText("Go-Live Readiness")).toBeInTheDocument();
    expect(screen.getByText(/Allocation types without a budget line \(3\): Pre-Sale, Workshop, Event/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Allocation Types" })).toHaveAttribute("href", "/finance/engagement-app/settings/allocation-types?budgetLine=NONE");
    expect(screen.getByRole("link", { name: "Open Special Approvers" })).toHaveAttribute("href", "/finance/engagement-app/settings/travel-budgets#special-approvers");
    expect(screen.getByText("No special approvers are set")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("opens Budget Lines already filtered to lines that need an owner", () => {
    state.q = ready([check("lines_without_owner", false, 2, "2 lines need an owner", ["A", "B"])]);
    draw();
    expect(screen.getByRole("link", { name: "Open Budget Lines" })).toHaveAttribute("href", "/finance/engagement-app/settings/travel-budgets?owner=MISSING");
  });

  it("says everything is ready for the date when all is clear before go-live", () => {
    state.q = ready([check("budget_year", true), check("leadership_empty", true)]);
    draw();
    expect(screen.getByText("Everything is ready for 1 Jan 2999.")).toBeInTheDocument();
  });

  it("is hidden after go-live with nothing outstanding, and shows what is outstanding after it", () => {
    const live = { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true };
    state.q = ready([check("budget_year", true)], live);
    const { container, unmount } = draw();
    expect(container).toBeEmptyDOMElement();
    unmount();
    state.q = ready([check("leadership_empty", false, 1, "No leadership approvers are set")], live);
    draw();
    expect(screen.getByText(/No special approvers are set/)).toBeInTheDocument();
  });

  it("is hidden while the budget tables are not installed, and has loading and failed states", () => {
    state.q = ready([check("budget_year", false, 1, "x")], before, { installed: false });
    const a = draw();
    expect(a.container).toBeEmptyDOMElement();
    a.unmount();
    state.q = { data: undefined, isPending: true, isError: false };
    const b = draw();
    expect(screen.getByLabelText("Loading go-live readiness")).toBeInTheDocument();
    b.unmount();
    state.q = { data: undefined, isPending: false, isError: true, error: new Error("no"), refetch: vi.fn(), isFetching: false };
    draw();
    expect(screen.getByText(/the go-live readiness/i)).toBeInTheDocument();
  });
});

describe("gapText", () => {
  const names = ["A", "B", "C", "D", "E", "F", "G"];
  it("shows the count once when the sentence already has it, writes types not type(s), and caps the names", () => {
    const text = gapText(check("types_without_line", false, 177, "177 active allocation type(s) have no budget line", names));
    expect(text).toBe("177 active allocation types have no budget line: A, B, C, D, E and 172 more");
    expect(text.match(/177/g)).toHaveLength(1);
  });

  it("adds the count when the sentence has none, and says nothing more for a few names", () => {
    expect(gapText(check("x", false, 2, "Some lines have no owner", ["A", "B"]))).toBe("Some lines have no owner (2): A, B");
  });

  it("uses the singular for one", () => {
    expect(gapText(check("x", false, 1, "1 allocation type(s) has no line", ["A"]))).toBe("1 allocation type has no line: A");
  });
});
