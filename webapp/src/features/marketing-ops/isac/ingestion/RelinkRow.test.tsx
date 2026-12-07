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
// under the License.

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RelinkRow from "./RelinkRow";

const m = vi.hoisted(() => ({
  runs: {} as Record<string, unknown>,
  watched: [] as [string, string | null][],
  start: { mutate: vi.fn(), isPending: false, error: null as unknown },
  reset: { mutate: vi.fn(), isPending: false, error: null as unknown },
}));
vi.mock("./useIngestion", () => ({
  useSourceRun: (source: string, runId: string | null) => {
    m.watched.push([source, runId]);
    return runId ? { data: m.runs[runId], isPending: false } : { data: undefined, isPending: false };
  },
  useStartRelink: () => m.start,
  useResetSync: () => m.reset,
}));

const wrap = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

beforeEach(() => {
  m.runs = {};
  m.watched = [];
  m.start = { mutate: vi.fn(), isPending: false, error: null };
  m.reset = { mutate: vi.fn(), isPending: false, error: null };
});

describe("RelinkRow", () => {
  it("lets anyone preview, and keeps applying the claims to admins", async () => {
    const { unmount } = wrap(<RelinkRow activeRunId={null} isAdmin={false} />);
    expect(screen.queryByRole("button", { name: "Re-link & heal domains" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Preview heal" }));
    expect(m.start.mutate).toHaveBeenCalledWith(true, expect.anything());
    unmount();

    m.start.mutate = vi.fn();
    wrap(<RelinkRow activeRunId={null} isAdmin />);
    await userEvent.click(screen.getByRole("button", { name: "Re-link & heal domains" }));
    expect(m.start.mutate).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Re-link & heal domains" }));
    expect(m.start.mutate).toHaveBeenCalledWith(false, expect.anything());
  });

  it("shows a preview's proposal and its contested domains", async () => {
    m.runs.r1 = {
      run_id: "r1",
      status: "done",
      total_linked: 30,
      total_orphan: 4,
      merge: { companies_merged: 2 },
      domain_heal: { dry_run: true, fillable: 12, contested: 1, contested_groups: { "acme.com": [7, 9] } },
      error: null,
    };
    wrap(<RelinkRow activeRunId="r1" isAdmin={false} />);
    expect(m.watched).toContainEqual(["relink-companies", "r1"]);
    expect(screen.getByText("Done · 2 merged · 30 linked · 4 still orphan")).toBeInTheDocument();
    expect(screen.getByText(/12 domainless companies would get a domain/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show contested groups" }));
    expect(screen.getByText("acme.com")).toBeVisible();
  });

  it("offers an admin to clear a run that stopped beating", async () => {
    m.runs.r2 = { run_id: "r2", status: "running", last_heartbeat: "2026-01-01T00:00:00", total_linked: null, total_orphan: null, error: null };
    wrap(<RelinkRow activeRunId="r2" isAdmin />);
    expect(screen.getByRole("button", { name: "Running…" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Clear stuck run" }));
    expect(m.reset.mutate).toHaveBeenCalledWith("company_relinker");
  });
});
