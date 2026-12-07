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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import ManualSync from "./ManualSync";

const m = vi.hoisted(() => ({
  active: {} as Record<string, string>,
  states: {} as Record<string, Record<string, unknown>>,
  runs: {} as Record<string, unknown>,
  watched: [] as [string, string | null][],
  start: { mutate: vi.fn(), isPending: false, error: null as unknown },
  reset: { mutate: vi.fn(), isPending: false, error: null as unknown },
}));
vi.mock("./useIngestion", () => ({
  useActiveRuns: () => ({ data: m.active }),
  useSourceState: (source: string) =>
    m.states[source] ?? { data: { last_sync: "2026-12-01", last_sync_at: null }, isPending: false, isSuccess: true, isError: false },
  useSourceRun: (source: string, runId: string | null) => {
    m.watched.push([source, runId]);
    return runId ? { data: m.runs[runId], isPending: false, isError: false } : { data: undefined, isPending: false, isError: false };
  },
  useStartSourceSync: () => m.start,
  useStartRelink: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  useResetSync: () => m.reset,
}));

const wrap = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const now = () => new Date().toISOString();

beforeEach(() => {
  m.active = {};
  m.states = {};
  m.runs = {};
  m.watched = [];
  m.start = { mutate: vi.fn(), isPending: false, error: null };
  m.reset = { mutate: vi.fn(), isPending: false, error: null };
});

describe("ManualSync", () => {
  it("follows a run ISAC reports as live, with its progress", () => {
    m.active = { sf_leads: "r9" };
    m.runs = { r9: { run_id: "r9", status: "running", rows_so_far: 1500, last_heartbeat: now(), error: null } };
    wrap(<ManualSync isAdmin={false} />);
    expect(m.watched).toContainEqual(["sf-leads", "r9"]);
    expect(screen.getByText("1,500 leads so far")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sync Salesforce Leads" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sync Salesforce Accounts" })).toBeEnabled();
  });

  it("starts a sync and follows the run it started", async () => {
    m.start.mutate = vi.fn((_v, opts?: { onSuccess?: (id: string) => void }) => opts?.onSuccess?.("r1"));
    m.runs = { r1: { run_id: "r1", status: "done", rows: 42, new: 2, error: null } };
    wrap(<ManualSync isAdmin={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Sync Reo.dev Reo intent" }));
    expect(m.start.mutate).toHaveBeenCalledWith({ source: "reo", full: false }, expect.anything());
    expect(screen.getByText("Done · 42 records · 2 new")).toBeInTheDocument();
  });

  it("offers an admin to clear a run that stopped beating", async () => {
    m.active = { g2: "r2" };
    m.runs = { r2: { run_id: "r2", status: "running", last_heartbeat: "2026-01-01T00:00:00", error: null } };
    wrap(<ManualSync isAdmin />);
    await userEvent.click(screen.getByRole("button", { name: "Clear stuck run" }));
    expect(m.reset.mutate).toHaveBeenCalledWith("g2");
  });

  it("keeps the full re-sync to admins, behind a confirmation", async () => {
    const { unmount } = wrap(<ManualSync isAdmin={false} />);
    expect(screen.queryByRole("button", { name: /full re-sync/i })).not.toBeInTheDocument();
    unmount();

    wrap(<ManualSync isAdmin />);
    await userEvent.click(screen.getByRole("button", { name: "Full re-sync…" }));
    expect(m.start.mutate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Start full re-sync" }));
    expect(m.start.mutate).toHaveBeenCalledWith({ source: "sf-leads", full: true }, expect.anything());
  });

  it("says ISAC retries an interrupted run only for sources it really retries", () => {
    m.active = { sf_leads: "r3", reo: "r4" };
    m.runs = {
      r3: { run_id: "r3", status: "interrupted", error: null },
      r4: { run_id: "r4", status: "interrupted", error: null },
    };
    wrap(<ManualSync isAdmin={false} />);
    expect(screen.getByText("Interrupted by a restart. ISAC is retrying it…")).toBeInTheDocument();
    expect(screen.getByText("Interrupted by a restart. ISAC will mark it failed; sync it again.")).toBeInTheDocument();
  });

  it("tells an admin a full re-sync resumes by itself after a restart", async () => {
    wrap(<ManualSync isAdmin />);
    await userEvent.click(screen.getByRole("button", { name: "Full re-sync…" }));
    expect(screen.getByText(/ISAC resumes it automatically from the last saved page/)).toBeInTheDocument();
  });

  it("doesn't call a source never synced when its state can't be read", async () => {
    const refetch = vi.fn();
    m.states.reo = {
      data: undefined,
      isPending: false,
      isSuccess: false,
      isError: true,
      isFetching: false,
      error: new HttpError("/sync/reo/state", 503, ""),
      refetch,
    };
    m.states.certifications = { data: { last_sync: null, last_sync_at: null }, isPending: false, isSuccess: true, isError: false };
    wrap(<ManualSync isAdmin={false} />);
    expect(screen.getAllByText("Never synced")).toHaveLength(1);
    await userEvent.click(screen.getByText("Couldn't load the last sync · Retry"));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows why ISAC refused to start", () => {
    m.start.error = new HttpError("/sync/reo", 409, JSON.stringify({ error: "Reo sync is already running." }));
    wrap(<ManualSync isAdmin={false} />);
    expect(screen.getAllByText("Reo sync is already running.").length).toBeGreaterThan(0);
  });
});
