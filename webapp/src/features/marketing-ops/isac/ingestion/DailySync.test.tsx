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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";
import type { SyncCycle } from "./ingestionTypes";
import DailySync from "./DailySync";

const m = vi.hoisted(() => {
  const mutation = () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null as unknown });
  return {
    cycles: { full: null, lead: null } as Record<string, unknown>,
    cycleQueries: {} as Record<string, Record<string, unknown>>,
    schedule: { enabled: true, hour: 5, minute: 0, timezone: "Asia/Kolkata", next_run: null } as unknown,
    scheduleQuery: null as Record<string, unknown> | null,
    startFull: mutation(),
    startLead: mutation(),
    save: mutation(),
    reset: mutation(),
  };
});
vi.mock("./useIngestion", () => ({
  useSyncCycle: (kind: string) =>
    m.cycleQueries[kind] ?? { data: m.cycles[kind], isPending: false, isSuccess: true, isError: false, isFetching: false, refetch: vi.fn() },
  useSyncSchedule: () => m.scheduleQuery ?? { data: m.schedule },
  useStartCycle: (kind: string) => (kind === "full" ? m.startFull : m.startLead),
  useSaveSyncSchedule: () => m.save,
  useResetSync: () => m.reset,
}));

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

function cycle(over: Partial<SyncCycle> = {}): SyncCycle {
  return {
    status: "done",
    started_at: minutesAgo(60),
    finished_at: minutesAgo(30),
    last_heartbeat: minutesAgo(30),
    elapsed_seconds: 1800,
    total: 3,
    ok: 3,
    failed: 0,
    skipped: 0,
    syncs: [
      { name: "SF Accounts", outcome: "done", rows: 120 },
      { name: "G2", outcome: "done" },
      { name: "SF Leads", outcome: "done", rows: 40 },
    ],
    ...over,
  };
}

beforeEach(() => {
  m.cycles = { full: cycle(), lead: null };
  m.scheduleQuery = null;
  m.cycleQueries = {};
  for (const mut of [m.startFull, m.startLead, m.save, m.reset]) {
    mut.mutate = vi.fn();
    mut.error = null;
  }
});

describe("DailySync", () => {
  it("shows a non-admin the schedule but no controls", () => {
    render(<DailySync isAdmin={false} />);
    expect(screen.getByText("Runs daily at 05:00 IST")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /run full sync now/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /run lead sync now/i })).not.toBeInTheDocument();
  });

  it("splits the lead steps out of the main grid", () => {
    render(<DailySync isAdmin />);
    expect(screen.getByText("3/3 synced")).toBeInTheDocument();
    expect(screen.getByText("120 rows")).toBeInTheDocument();
    const leads = screen.getByRole("region", { name: "Lead sync" });
    expect(within(leads).getByText("SF Leads")).toBeInTheDocument();
    expect(within(leads).queryByText("SF Accounts")).not.toBeInTheDocument();
  });

  it("offers an admin to clear a cycle that stopped beating, and marks where it died", async () => {
    m.cycles.full = cycle({
      status: "running",
      last_heartbeat: minutesAgo(20),
      ok: 1,
      syncs: [
        { name: "SF Accounts", outcome: "done" },
        { name: "G2", outcome: "running" },
      ],
    });
    render(<DailySync isAdmin />);
    expect(screen.getByText("died here")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear stuck cycle" }));
    expect(m.reset.mutate).toHaveBeenCalledWith("scheduled_cycle");
  });

  it("blocks a lead sync while the full cycle is running", () => {
    m.cycles.full = cycle({ status: "running", last_heartbeat: minutesAgo(0) });
    render(<DailySync isAdmin />);
    expect(screen.getByRole("button", { name: "Run lead sync now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Run full sync now" })).toBeDisabled();
  });

  it("shows the lead-only run when it is newer than the full cycle", () => {
    m.cycles.lead = cycle({
      started_at: minutesAgo(5),
      total: 1,
      ok: 0,
      failed: 1,
      syncs: [{ name: "Enrich New Leads", outcome: "failed", error: "Apollo quota" }],
    });
    render(<DailySync isAdmin />);
    expect(screen.getByText("Enrich New Leads")).toBeInTheDocument();
    expect(screen.getByText("Apollo quota")).toBeInTheDocument();
    expect(screen.queryByText("SF Leads")).not.toBeInTheDocument();
  });

  it("says so when no cycle has run", () => {
    m.cycles.full = null;
    render(<DailySync isAdmin />);
    expect(screen.getByText(/No scheduled sync has run yet/)).toBeInTheDocument();
    expect(screen.getByText("No lead sync has run yet.")).toBeInTheDocument();
  });

  it("says when the schedule can't be loaded, offers Retry, and keeps Run full sync", async () => {
    const refetch = vi.fn();
    m.scheduleQuery = {
      data: undefined,
      isError: true,
      isFetching: false,
      error: new HttpError("/sync/schedule", 500, JSON.stringify({ detail: "Database unavailable" })),
      refetch,
    };
    render(<DailySync isAdmin />);
    expect(screen.getByText("Couldn't load the daily schedule. Database unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Run full sync now" })).toBeEnabled();
  });

  it("tells a failed lead-cycle load apart from no lead sync", async () => {
    const refetch = vi.fn();
    m.cycles.full = null;
    m.cycleQueries.lead = {
      data: undefined,
      isPending: false,
      isSuccess: false,
      isError: true,
      isFetching: false,
      error: new HttpError("/sync/last-lead-cycle", 503, ""),
      refetch,
    };
    render(<DailySync isAdmin />);
    expect(screen.getByText(/Couldn't load the last lead-only sync/)).toBeInTheDocument();
    expect(screen.queryByText("No lead sync has run yet.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("saves an edited schedule as hour and minute", async () => {
    render(<DailySync isAdmin />);
    const time = screen.getByLabelText("Daily at (IST)");
    await userEvent.clear(time);
    await userEvent.type(time, "06:30");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(m.save.mutate).toHaveBeenCalledWith({ enabled: true, hour: 6, minute: 30 }, expect.anything());
  });
});
