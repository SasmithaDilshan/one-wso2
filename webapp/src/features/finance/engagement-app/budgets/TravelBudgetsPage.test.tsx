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

const state = vi.hoisted(() => ({ q: {} as Record<string, unknown>, admin: false, year: undefined as number | undefined }));
vi.mock("../api/budgetApi", () => ({
  useBudgetSummary: (year?: number) => {
    state.year = year;
    return state.q;
  },
}));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetAdmin: state.admin }) }));
vi.mock("./BudgetOverview", () => ({ default: ({ summary }: { summary?: unknown }) => <p>{summary ? "Summary table" : "Summary loading"}</p> }));
vi.mock("./GoLive", () => ({
  GoLiveReadiness: () => <p>Readiness panel</p>,
  ServerGoLiveHint: () => <p>Go-live hint</p>,
}));
vi.mock("../components/EaPage", () => ({ default: ({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) => <div><h1>{title}</h1>{actions}{children}</div> }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import TravelBudgetsPage from "./TravelBudgetsPage";

const draw = (url = "/") => render(<MemoryRouter initialEntries={[url]}><TravelBudgetsPage /></MemoryRouter>);

beforeEach(() => {
  state.admin = false;
  state.q = { data: { year: 2027, years: [2027], goLive: { enforcing: true } }, isPending: false, isError: false };
});

describe("TravelBudgetsPage", () => {
  it("shows the summary under its title, with no tabs", () => {
    draw();
    expect(screen.getByRole("heading", { name: "Travel Budgets" })).toBeInTheDocument();
    expect(screen.getByText("Summary table")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByText("Readiness panel")).not.toBeInTheDocument();
  });

  it("asks only for a whole year from the address, ignoring anything else", () => {
    draw("/?year=2026");
    expect(state.year).toBe(2026);
    for (const bad of ["2026.5", "Infinity", "abc", "-1", "99999"]) {
      draw(`/?year=${bad}`);
      expect(state.year).toBeUndefined();
    }
  });

  it("offers a year select only when there is more than one year", () => {
    const { unmount } = draw();
    expect(screen.queryByRole("combobox", { name: "Year" })).not.toBeInTheDocument();
    unmount();
    state.q = { data: { year: 2027, years: [2026, 2027], goLive: { enforcing: true } }, isPending: false, isError: false };
    draw();
    expect(screen.getByRole("combobox", { name: "Year" })).toBeInTheDocument();
  });

  it("shows the Go-Live Readiness panel to super admins of both apps only, and the hint before go-live", () => {
    state.admin = true;
    draw();
    expect(screen.getByText("Readiness panel")).toBeInTheDocument();
    expect(screen.getByText("Go-live hint")).toBeInTheDocument();
  });

  it("shows a failed state with a retry when the summary cannot be read", () => {
    state.q = { data: undefined, isPending: false, isError: true, error: new Error("no"), refetch: vi.fn(), isFetching: false };
    draw();
    expect(screen.getByText(/the travel budgets/i)).toBeInTheDocument();
    expect(screen.queryByText("Summary table")).not.toBeInTheDocument();
  });

  it("keeps the table in its loading state while the summary loads", () => {
    state.q = { data: undefined, isPending: true, isError: false };
    draw();
    expect(screen.getByText("Summary loading")).toBeInTheDocument();
  });
});
