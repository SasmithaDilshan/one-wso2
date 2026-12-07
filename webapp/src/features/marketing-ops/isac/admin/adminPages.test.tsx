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
import { MemoryRouter } from "react-router";
import IsacActivityLogPage from "./ActivityLogPage";
import IsacDataManagementPage from "./DataManagementPage";

const query = (data: unknown) => ({ data, isPending: false, isError: false, isFetching: false, isPlaceholderData: false, error: null, refetch: vi.fn() });
const mutation = () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, isSuccess: false, error: null, data: undefined as unknown });

const m = vi.hoisted(() => ({
  admin: true,
  enrichStart: vi.fn(),
  syncStart: vi.fn(),
  userActivity: vi.fn(),
  stageRun: null as unknown as ReturnType<typeof mutation>,
  loop: {} as Record<string, unknown>,
  report: vi.fn(),
  summaryError: false,
  stageStatus: { enabled: true, dry_run: false, email_configured: true, sender: "isac@wso2.com", allowlist: [], counts: { sent: 3 } },
}));

vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("./useIsacAdmin", () => ({
  MAX_ENRICH_BATCH: 500,
  RUNS_PER_PAGE: 10,
  USER_LOG_PAGE: 25,
  useIsIsacAdmin: () => m.admin,
  useRunningFlag: () => query({ running: false }),
  useStartLeadBackfill: () => mutation(),
  useLeadBackfillRun: () => query(undefined),
  useEnrichProgress: () => query({ enriched: 300, pending: 100 }),
  useEnrichBackfill: () => ({
    running: false,
    run: null,
    batches: 0,
    tally: { ok: 0, failed: 0, ineligible: 0 },
    info: null,
    error: null,
    cancelError: null,
    entity: null,
    start: m.enrichStart,
    stop: vi.fn(),
    dismiss: vi.fn(),
    ...m.loop,
  }),
  useWatchRun: () => ({ watch: vi.fn(async () => ({ run_id: "p1", status: "done", counts: { would_send: 42, scanned: 90 }, skipped_reasons: { already_synced: 48 } })) }),
  useLeadSyncApi: () => ({
    start: m.syncStart,
    runUrl: (id: string) => `/crm-sync/${id}`,
    cancel: vi.fn(),
    report: m.report,
    download: vi.fn(),
    refreshLists: vi.fn(),
  }),
  useLeadSyncCursor: () => query(1200),
  useLeadSyncFailedTotal: () => query(0),
  useLeadSyncRuns: () => query({ items: [], total: 0 }),
  useStageAlertsStatus: () => query(m.stageStatus),
  useSendStageAlertTest: () => mutation(),
  useRunStageAlerts: () => m.stageRun,
  useActivitySummary: () => ({
    ...query({
      period_days: 30,
      total_requests: 1200,
      unique_users: 12,
      registered_users: 40,
      total_active_seconds: 8100,
      previous: { total_requests: 1000, unique_users: 12, total_active_seconds: 0 },
      retention: { new: 2, returning: 10, churned: 1 },
      weekly: [],
      daily_usage: [],
      use_cases: [{ key: "leads", label: "Working leads", requests: 600, users: 9, share: 0.5 }],
      users: [
        { user_sub: "u1", user_email: "kim@wso2.com", user_name: "Kim Lee", request_count: 700, last_active: null, active_seconds: 5400, top_feature: "nl-query", first_seen: null },
      ],
    }),
    isError: m.summaryError,
    error: m.summaryError ? new Error("ISAC is down") : null,
  }),
  useUserActivity: (...args: unknown[]) => {
    m.userActivity(...args);
    return query({ items: [{ id: 1, route_tag: "companies", action: "view", created_at: null }], total: 1, page: 1, pages: 1 });
  },
}));

const open = (page: ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>);

beforeEach(() => {
  m.admin = true;
  m.enrichStart = vi.fn();
  m.syncStart = vi.fn(async () => "p1");
  m.userActivity = vi.fn();
  m.stageRun = mutation();
  m.loop = {};
  m.report = vi.fn(async () => ({ run: { run_id: "b1", status: "done", started_at: null, cursor: 5, dry_run: false, counts: {}, skipped_reasons: {} }, sent: 3, submit_failed: 0, salesforce: { synced: 3, failed: 0, pending: 0 }, top_errors: [], failed_total: 0 }));
  m.summaryError = false;
  m.stageStatus = { ...m.stageStatus, dry_run: false };
});

describe("ISAC Data Management", () => {
  it("tells someone ISAC doesn't treat as an admin, instead of showing the tasks", () => {
    m.admin = false;
    open(<IsacDataManagementPage />);
    expect(screen.getByText(/ISAC hasn't given you its admin role/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run backfill" })).not.toBeInTheDocument();
  });

  it("shows every maintenance task to an ISAC admin", () => {
    open(<IsacDataManagementPage />);
    for (const name of ["Canonical lead backfill", "Enrich from Apollo and ZoomInfo", "Sync enriched leads to Salesforce", "Account-follow stage alerts"]) {
      expect(screen.getByRole("region", { name })).toBeInTheDocument();
    }
    expect(screen.getByText(/300 enriched, 100 waiting \(75% done\)/)).toBeInTheDocument();
  });

  it("asks before spending enrichment credits, with the cost", async () => {
    open(<IsacDataManagementPage />);
    await userEvent.click(screen.getByRole("button", { name: "Run enrichment" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("200 credits")).toBeInTheDocument();
    expect(m.enrichStart).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Run enrichment" }));
    expect(m.enrichStart).toHaveBeenCalledWith({ entity: "leads", sources: ["apollo", "zoominfo"], count: 100, untilDone: false });
  });

  it("previews the Salesforce sync without asking, and asks before sending", async () => {
    open(<IsacDataManagementPage />);
    const card = screen.getByRole("region", { name: "Sync enriched leads to Salesforce" });
    await userEvent.click(within(card).getByRole("button", { name: "Preview (dry run)" }));
    expect(m.syncStart).toHaveBeenCalledWith({ dry_run: true, limit: 60000 });
    expect(await within(card).findByText(/42 lead\(s\) would be sent, 90 checked, skipped: 48 already synced/)).toBeInTheDocument();

    await userEvent.click(within(card).getByRole("button", { name: "Send next 500" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/continues after lead #1,200/)).toBeInTheDocument();
    expect(m.syncStart).toHaveBeenCalledTimes(1);
    await userEvent.click(within(dialog).getByRole("button", { name: "Send to Salesforce" }));
    expect(m.syncStart).toHaveBeenLastCalledWith({ limit: 500, start_after_id: 1200 });
  });

  it("keeps a finished enrichment labelled with what it enriched", async () => {
    m.loop = { batches: 1, entity: "leads", tally: { ok: 40, failed: 0, ineligible: 0 }, run: { status: "done" } };
    open(<IsacDataManagementPage />);
    await userEvent.click(screen.getByLabelText("Type"));
    await userEvent.click(screen.getByRole("option", { name: "Accounts" }));
    expect(screen.getByText("Enriched 40 leads in 1 batch.")).toBeInTheDocument();
  });

  it("keeps a preview's date with its counts", async () => {
    open(<IsacDataManagementPage />);
    const card = screen.getByRole("region", { name: "Sync enriched leads to Salesforce" });
    const date = within(card).getByLabelText("Created from (optional)");
    await userEvent.type(date, "2026-01-01");
    await userEvent.click(within(card).getByRole("button", { name: "Preview (dry run)" }));
    expect(await within(card).findByText(/Preview \(created from 2026-01-01\)/)).toBeInTheDocument();
    await userEvent.clear(date);
    await userEvent.type(date, "2026-12-01");
    expect(within(card).getByText(/Preview \(created from 2026-01-01\)/)).toBeInTheDocument();
  });

  it("says when a sent batch's report can't be read, keeping the outcome, and retries it", async () => {
    m.syncStart = vi.fn(async () => "b1");
    const ok = m.report.getMockImplementation()!;
    m.report = vi.fn().mockRejectedValueOnce(new Error("Report service down")).mockImplementation(ok);
    open(<IsacDataManagementPage />);
    const card = screen.getByRole("region", { name: "Sync enriched leads to Salesforce" });
    await userEvent.click(within(card).getByRole("button", { name: "Send next 500" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Send to Salesforce" }));
    expect(await within(card).findByText(/Couldn't load the report for batch b1\. Report service down/)).toBeInTheDocument();
    expect(within(card).getByText(/Nothing left to send in this range/)).toBeInTheDocument();
    await userEvent.click(await within(card).findByRole("button", { name: "Retry" }));
    expect(await within(card).findByText(/^Batch b1 ·/)).toBeInTheDocument();
    expect(within(card).queryByText(/Couldn't load the report/)).not.toBeInTheDocument();
  });

  it("asks before emailing followers, and says when dry run means nobody is", async () => {
    m.stageStatus = { ...m.stageStatus, dry_run: true };
    open(<IsacDataManagementPage />);
    await userEvent.click(screen.getByRole("button", { name: "Run alerts now" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Dry run is on/)).toBeInTheDocument();
    expect(m.stageRun.mutate).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Run alerts" }));
    expect(m.stageRun.mutate).toHaveBeenCalled();
  });
});

describe("ISAC Activity Log", () => {
  it("shows the period's figures, against the previous period", () => {
    open(<IsacActivityLogPage />);
    expect(screen.getByText("30%")).toBeInTheDocument();
    expect(screen.getByText("1,200")).toBeInTheDocument();
    expect(screen.getByText("▲ 20%")).toBeInTheDocument();
    expect(screen.getByText("2h 15m")).toBeInTheDocument();
    expect(screen.getByText(/mostly Ask AI/)).toBeInTheDocument();
  });

  it("loads a person's actions only once their row is opened", async () => {
    open(<IsacActivityLogPage />);
    expect(m.userActivity).toHaveBeenLastCalledWith("u1", expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), 1, false);
    await userEvent.click(screen.getByRole("button", { name: /Kim Lee/ }));
    expect(m.userActivity).toHaveBeenLastCalledWith("u1", expect.any(String), 1, true);
    expect(await screen.findByRole("table", { name: "Kim Lee's activity" })).toHaveTextContent("Companies");
  });

  it("keeps the figures, with a warning and Retry, when a refresh fails", () => {
    m.summaryError = true;
    open(<IsacActivityLogPage />);
    expect(screen.getByText(/Couldn't refresh the activity, so these figures may be out of date\. ISAC is down/)).toBeInTheDocument();
    expect(screen.getByText("1,200")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("filters people by name or email", async () => {
    open(<IsacActivityLogPage />);
    await userEvent.type(screen.getByLabelText("Search users"), "nobody");
    expect(screen.getByText("Nobody matches that search.")).toBeInTheDocument();
  });
});
