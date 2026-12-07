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
import { fireEvent, render, screen } from "@testing-library/react";
import type { PushResult } from "../eventsTypes";

let result: PushResult | undefined;
const retry = vi.fn();
const download = vi.fn();
let fetching = false;
vi.mock("../../api/useEvents", () => ({
  usePushResult: () => ({ data: result, isError: false, isFetching: fetching }),
  useRetryPush: () => ({ mutate: retry, isPending: false, isError: false }),
  useDownloadFailedLeads: () => ({ mutate: download, isPending: false, isError: false }),
}));

const { default: PushPanel } = await import("./PushPanel");

const base: PushResult = { status: null, started_at: null, finished_at: null, summary: {}, error: null, failed: [] };

beforeEach(() => {
  retry.mockReset();
  download.mockReset();
  fetching = false;
});

describe("PushPanel", () => {
  it("follows a push under way", () => {
    result = { ...base, status: "pushing" };
    render(<PushPanel id="s1" approved />);
    expect(screen.getByRole("status").textContent).toMatch(/Sending the leads to Salesforce/);
  });

  it("shows the step a push is on, its batch and how far overall", () => {
    result = {
      ...base,
      status: "pushing",
      summary: { progress: { stage: "creating", done: 25, total: 50, leads: 80 } },
    };
    render(<PushPanel id="s1" approved />);
    expect(screen.getByRole("status").textContent).toBe(
      "Sending 80 leads to Salesforce… 35% Creating new leads, 25 of 50.",
    );
    expect(screen.getByRole("progressbar", { name: "Sent to Salesforce so far" }).getAttribute("aria-valuenow")).toBe("35");
    const current = screen.getByRole("listitem", { current: "step" });
    expect(current.textContent).toBe("Creating new leads · 25 of 50");
    expect(screen.getByText(/carries on in Salesforce even if you leave or close this page/)).toBeTruthy();
  });

  it("offers to send a list approved before the push existed", () => {
    result = base;
    render(<PushPanel id="s1" approved />);
    expect(screen.getByText(/Not sent to Salesforce/)).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send to Salesforce" }));
    expect(retry).toHaveBeenCalledWith("s1");
  });

  it("waits for a fresh answer before calling a list not sent", () => {
    result = base;
    fetching = true;
    const { container } = render(<PushPanel id="s1" approved />);
    expect(container.textContent).toBe("");
  });

  it("says nothing for a list imported before the push existed", () => {
    result = base;
    const { container } = render(<PushPanel id="s1" approved={false} />);
    expect(container.textContent).toBe("");
  });

  it("lists the leads that failed and retries the push", () => {
    result = {
      ...base,
      status: "partial",
      summary: { leads_created: 1, members_added: 1, failed: 1 },
      failed: [{ email: "bad@example.com", tab: "Booth", row_number: 2, error: "Company: required" }],
    };
    render(<PushPanel id="s1" approved eventName="Example Summit" />);
    expect(screen.getByText(/1 lead didn't go into Salesforce/)).toBeTruthy();
    expect(screen.getByRole("list", { name: "Leads that failed" }).textContent).toContain(
      "row 2 · bad@example.com — Company: required",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledWith("s1");
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(download).toHaveBeenCalledWith({ id: "s1", filename: "Example Summit - not in Salesforce.csv" });
  });

  it("lists ten failed leads until asked for all of them", () => {
    const failed = Array.from({ length: 25 }, (_, i) => ({
      email: `lead${i}@example.com`,
      tab: "Booth",
      row_number: i + 1,
      error: "The campaign has no “Booth Scan” member status.",
    }));
    result = { ...base, status: "partial", summary: { failed: 300 }, failed };
    render(<PushPanel id="s1" approved />);
    const list = () => screen.getByRole("list", { name: "Leads that failed" });
    expect(list().children).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Show all 300" }));
    expect(list().children).toHaveLength(25);
    // The server sent 25 of 300: the rest are in the download.
    expect(screen.getByText(/and 275 more\. Download has every one\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(list().children).toHaveLength(10);
  });

  it("says plainly when nothing went in, without a row of zeros", () => {
    result = {
      ...base,
      status: "partial",
      summary: { failed: 4, merged: 1 },
      failed: [{ email: "a@example.com", tab: "Booth", row_number: 1, error: "No status." }],
    };
    render(<PushPanel id="s1" approved />);
    expect(screen.getByText(/None of the 4 leads went into Salesforce\./)).toBeTruthy();
    expect(screen.queryByText(/0 new leads/)).toBeNull();
    expect(screen.queryByText(/higher in the lead-type order/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });

  it("says why a push couldn't run", () => {
    result = { ...base, status: "failed", error: "Couldn't reach Salesforce." };
    render(<PushPanel id="s1" approved />);
    expect(screen.getByText(/couldn't be sent to Salesforce/).textContent).toBeTruthy();
    expect(screen.getByText(/Couldn't reach Salesforce\./)).toBeTruthy();
  });

  it("notes when new leads couldn't be given to the SDR owner", () => {
    result = { ...base, status: "pushed", summary: { leads_created: 3, members_added: 3, owner_found: false } };
    render(<PushPanel id="s1" approved={false} />);
    expect(screen.getByText(/kept Salesforce's default owner/)).toBeTruthy();
  });
});
