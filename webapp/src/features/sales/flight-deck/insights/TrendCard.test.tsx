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
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CardScope } from "./cardScope";
import { DEFAULT_FILTERS } from "./insightsFilters";
import type { DailyTrend } from "./insightsTypes";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ trends: vi.fn() }));
vi.mock("./useInsights", () => ({ useTrends: (...a: unknown[]) => mocks.trends(...a) }));
// Both need things a test browser doesn't have: the sign-in, and a chart's size.
vi.mock("./CardFilterButton", () => ({ default: () => null }));

import TrendCard from "./TrendCard";

const today = new Date(2026, 11, 1, 12);
const day = (date: string, over: Partial<DailyTrend> = {}): DailyTrend => ({ date, totalViews: 0, uniqueViews: 0, timeSpentSeconds: 0, totalEngagements: 0, avgActionsPerVisit: 0, visitorEmails: [], sessionIds: [], ...over });
const scope = (over: Partial<CardScope> = {}): CardScope => ({
  filters: { ...DEFAULT_FILTERS, period: { kind: "custom", start: "2026-11-25", end: "2026-12-01" } },
  own: false,
  setOwn: vi.fn(),
  routes: { options: undefined, loading: false, failed: false },
  today,
  showTime: false,
  ...over,
});
const ok = (data: DailyTrend[]) => ({ data, isPending: false, isError: false, isFetching: false, error: null, refetch: vi.fn() });

beforeEach(() => {
  mocks.trends.mockReset().mockReturnValue(ok([
    day("2026-11-30", { totalViews: 4, uniqueViews: 2, timeSpentSeconds: 150, totalEngagements: 6, avgActionsPerVisit: 1.5, visitorEmails: ["a@x.com", "b@x.com"], sessionIds: ["a#1", "b#1"] }),
    day("2026-12-01", { totalViews: 3, uniqueViews: 2, timeSpentSeconds: 30, totalEngagements: 3, avgActionsPerVisit: 1, visitorEmails: ["a@x.com", "c@x.com"], sessionIds: ["a#1", "c#1"] }),
  ]));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

const openTable = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Show as a table" }));
  return user;
};

describe("the chart's table", () => {
  it("has every day of the period, a day with no data as zeros, and the backend's numbers on the days with some", async () => {
    render(<TrendCard scope={scope()} />);
    await openTable();
    const table = screen.getByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(7);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent)).toEqual(["Wednesday, November 25, 2026", "Thursday, November 26, 2026", "Friday, November 27, 2026", "Saturday, November 28, 2026", "Sunday, November 29, 2026", "Monday, November 30, 2026", "Tuesday, December 1, 2026"]);
    expect(within(rows[0]).getAllByRole("cell").map((c) => c.textContent).slice(1)).toEqual(["0", "0", "0", "0.0"]);
    expect(within(rows[5]).getAllByRole("cell").map((c) => c.textContent).slice(1)).toEqual(["4", "2", "6", "1.5"]);
  });

  it("leaves time out of it until time is shown, then has it in full", async () => {
    const { unmount } = render(<TrendCard scope={scope()} />);
    await openTable();
    expect(within(screen.getByRole("table")).queryByText("Time spent")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Choose metrics" }));
    expect(screen.queryByRole("checkbox", { name: "Time spent" })).not.toBeInTheDocument();
    unmount();
    render(<TrendCard scope={scope({ showTime: true })} />);
    await openTable();
    expect(within(screen.getByRole("table")).getByText("2m 30s")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Choose metrics" }));
    expect(screen.getByRole("checkbox", { name: "Time spent" })).toBeInTheDocument();
  });
});

describe("grouping", () => {
  it("suggests weeks for a few weeks and says a week the period cuts short is cut short", async () => {
    mocks.trends.mockReturnValue(ok([day("2026-11-30", { totalViews: 4, uniqueViews: 2, visitorEmails: ["a@x.com", "b@x.com"], sessionIds: ["a#1"] }), day("2026-12-01", { totalViews: 3, uniqueViews: 2, visitorEmails: ["a@x.com", "c@x.com"], sessionIds: ["a#1"] })]));
    render(<TrendCard scope={scope({ filters: { ...DEFAULT_FILTERS, period: { kind: "custom", start: "2026-11-10", end: "2026-12-01" } } })} />);
    expect(screen.getByRole("button", { name: "Weekly" })).toHaveAttribute("aria-pressed", "true");
    await openTable();
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows[0].textContent).toContain("Week of Nov 9 – Nov 15, 2026 – 6 of 7 days");
    const last = within(rows[rows.length - 1]).getAllByRole("cell").map((c) => c.textContent);
    expect(last.slice(1, 3)).toEqual(["7", "3"]);
    expect(screen.getByText(/Weeks run Monday to Sunday/)).toBeInTheDocument();
    expect(screen.getByText(/People are counted once across the days of a point/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Choose metrics" }));
    await user.click(screen.getByRole("checkbox", { name: "Unique visitors" }));
    expect(screen.queryByText(/People are counted once/)).not.toBeInTheDocument();
  });

  it("lets the person choose, and goes back to a suggestion when the period changes", async () => {
    const { rerender } = render(<TrendCard scope={scope()} />);
    expect(screen.getByRole("button", { name: "Daily" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.setup().click(screen.getByRole("button", { name: "Monthly" }));
    expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute("aria-pressed", "true");
    rerender(<TrendCard scope={scope({ filters: { ...DEFAULT_FILTERS, period: { kind: "custom", start: "2026-09-01", end: "2026-12-01" } } })} />);
    expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute("aria-pressed", "true");
    rerender(<TrendCard scope={scope({ filters: { ...DEFAULT_FILTERS, period: { kind: "custom", start: "2026-11-28", end: "2026-12-01" } } })} />);
    expect(screen.getByRole("button", { name: "Daily" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a person-count it can't work out as a dash, not zero", async () => {
    mocks.trends.mockReturnValue(ok([day("2026-11-30", { uniqueViews: 4, totalViews: 4 })]));
    render(<TrendCard scope={scope({ filters: { ...DEFAULT_FILTERS, period: { kind: "custom", start: "2026-11-10", end: "2026-12-01" } } })} />);
    await openTable();
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(within(rows[rows.length - 1]).getAllByRole("cell")[2].textContent).toBe("—");
  });
});

describe("when there is nothing, or it failed", () => {
  it("says nothing was recorded for a successful answer of zeros, with no chart or table", () => {
    mocks.trends.mockReturnValue(ok([]));
    render(<TrendCard scope={scope()} />);
    expect(screen.getByText("No activity was recorded for these filters in this period.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show as a table" })).not.toBeInTheDocument();
  });

  it("says it couldn't load, rather than drawing zeros", async () => {
    const refetch = vi.fn();
    mocks.trends.mockReturnValue({ data: undefined, isPending: false, isError: true, isFetching: false, error: new Error("x"), refetch });
    render(<TrendCard scope={scope()} />);
    expect(screen.getByText(/Couldn't load these numbers/)).toBeInTheDocument();
    expect(screen.queryByText(/No activity was recorded/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows its own filter label when it has one", () => {
    render(<TrendCard scope={scope({ own: true })} />);
    expect(screen.getByText("Own filter")).toBeInTheDocument();
  });
});

describe("choosing the metrics drawn together", () => {
  const drawn = () => within(screen.getByRole("group", { name: "Metrics shown", hidden: true })).getAllByText(/./).map((n) => n.textContent);

  it("draws total views and unique visitors to begin with, and lets others be added", async () => {
    render(<TrendCard scope={scope()} />);
    expect(drawn()).toEqual(["Total views", "Unique visitors"]);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Choose metrics" }));
    await user.click(screen.getByRole("checkbox", { name: "Total actions" }));
    await user.keyboard("{Escape}");
    expect(drawn()).toEqual(["Total views", "Unique visitors", "Total actions"]);
  });

  it("keeps at least one metric: unticking the last one does nothing", async () => {
    render(<TrendCard scope={scope()} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Choose metrics" }));
    await user.click(screen.getByRole("checkbox", { name: "Unique visitors" }));
    await user.click(screen.getByRole("checkbox", { name: "Total views" }));
    expect(screen.getByRole("checkbox", { name: "Total views" })).toBeChecked();
    expect(drawn()).toEqual(["Total views"]);
  });

  it("offers time spent only when time is shown, and brings the pair back if hiding it would leave nothing", async () => {
    const { rerender } = render(<TrendCard scope={scope({ showTime: true })} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Choose metrics" }));
    await user.click(screen.getByRole("checkbox", { name: "Time spent" }));
    await user.click(screen.getByRole("checkbox", { name: "Total views" }));
    await user.click(screen.getByRole("checkbox", { name: "Unique visitors" }));
    expect(drawn()).toEqual(["Time spent"]);
    rerender(<TrendCard scope={scope({ showTime: false })} />);
    expect(drawn()).toEqual(["Total views", "Unique visitors"]);
  });
});
