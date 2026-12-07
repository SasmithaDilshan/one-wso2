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
import type { HeatCell } from "./insightsTypes";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ heatmap: vi.fn() }));
vi.mock("./useInsights", () => ({ useActivityHeatmap: (...a: unknown[]) => mocks.heatmap(...a) }));
vi.mock("./CardFilterButton", () => ({ default: () => null }));
// The real error class: the card tells a missing backend part from any other failure by its status.
vi.mock("@api/http", () => ({
  HttpError: class HttpError extends Error {
    constructor(public status = 0) {
      super(`HTTP ${status}`);
    }
  },
}));

import HeatmapCard from "./HeatmapCard";

const scope = (over: Partial<CardScope> = {}): CardScope => ({ filters: DEFAULT_FILTERS, own: false, setOwn: vi.fn(), routes: { options: undefined, loading: false, failed: false }, today: new Date(2026, 11, 1, 12), showTime: false, ...over });
const ok = (data: HeatCell[]) => ({ data, isPending: false, isError: false, isFetching: false, error: null, refetch: vi.fn() });
const cells: HeatCell[] = [{ dayOfWeek: "Tuesday", hour: 9, count: 40 }, { dayOfWeek: "Tuesday", hour: 15, count: 1 }, { dayOfWeek: "Sunday", hour: 23, count: 3 }];

beforeEach(() => mocks.heatmap.mockReset().mockReturnValue(ok(cells)));

describe("the heat map", () => {
  it("names the busiest slot, in the singular or plural", () => {
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByText(/Tuesday 09:00 – 10:00/)).toBeInTheDocument();
    expect(screen.getByText(/\(40 views\)/)).toBeInTheDocument();
    mocks.heatmap.mockReturnValue(ok([{ dayOfWeek: "Monday", hour: 0, count: 1 }]));
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByText(/\(1 view\)/)).toBeInTheDocument();
  });

  it("describes the whole grid in words for a screen reader, with the table to match", () => {
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByRole("img", { name: /Busiest: Tuesday 09:00 – 10:00, 40 views\. The same numbers are in the table below/ })).toBeInTheDocument();
  });

  it("has every hour of every weekday in the table, a dash where there were no views", async () => {
    render(<HeatmapCard scope={scope()} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Show as a table" }));
    const table = screen.getByRole("table", { name: "Content views by weekday and hour" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(8);
    expect(within(rows[0]).getAllByRole("columnheader")).toHaveLength(25);
    const tuesday = within(rows[2]).getAllByRole("cell").map((c) => c.textContent);
    expect(tuesday[0]).toBe("Tuesday");
    expect(tuesday).toHaveLength(25);
    expect(tuesday[1 + 9]).toBe("40");
    expect(tuesday[1 + 15]).toBe("1");
    expect(tuesday[1 + 3]).toBe("–");
    expect(within(rows[7]).getAllByRole("cell")[1 + 23].textContent).toBe("3");
    expect(within(rows[1]).getAllByRole("cell").slice(1).every((c) => c.textContent === "–")).toBe(true);
  });

  it("says in a note that the hours follow the current time zone, and what a square adds up", () => {
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByText(/adds up the content views in that hour on every such weekday in the period/)).toBeInTheDocument();
    expect(screen.getByText(/change of daylight saving inside it moves some views by an hour/)).toBeInTheDocument();
  });

  it("says plainly when there were no views, with no grid", () => {
    mocks.heatmap.mockReturnValue(ok([]));
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByText("No content was viewed for these filters in this period.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("says it couldn't load, with Retry, and is not mistaken for an empty week", async () => {
    const refetch = vi.fn();
    mocks.heatmap.mockReturnValue({ data: undefined, isPending: false, isError: true, isFetching: false, error: new Error("x"), refetch });
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByText(/Couldn't load these numbers/)).toBeInTheDocument();
    expect(screen.queryByText(/No content was viewed/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("says the backend is too old, instead of an error, when it has no heat map yet", async () => {
    const { HttpError } = await import("@api/http");
    const NotFound = HttpError as unknown as new (status: number) => Error;
    mocks.heatmap.mockReturnValue({ data: undefined, isPending: false, isError: true, isFetching: false, error: new NotFound(404), refetch: vi.fn() });
    render(<HeatmapCard scope={scope()} />);
    expect(screen.getByText(/needs a newer version of the Flight Deck backend/)).toBeInTheDocument();
    expect(screen.queryByText(/Couldn't load these numbers/)).not.toBeInTheDocument();
  });

  it("shows a loading state, and its own-filter label", () => {
    mocks.heatmap.mockReturnValue({ data: undefined, isPending: true, isError: false, isFetching: true, error: null, refetch: vi.fn() });
    const { unmount } = render(<HeatmapCard scope={scope()} />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    unmount();
    mocks.heatmap.mockReturnValue(ok(cells));
    render(<HeatmapCard scope={scope({ own: true })} />);
    expect(screen.getByText("Own filter")).toBeInTheDocument();
  });
});
