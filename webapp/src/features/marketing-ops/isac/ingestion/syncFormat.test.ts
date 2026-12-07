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

import { describe, expect, it } from "vitest";
import { formatElapsed, g2LastSync, looksDead, parseUtcMs, rowsOf, stepState, syncType } from "./syncFormat";

const NOW = Date.parse("2026-12-02T10:00:00Z");

describe("parseUtcMs", () => {
  it("reads a timestamp without a zone as UTC", () => {
    expect(parseUtcMs("2026-12-02T10:00:00")).toBe(NOW);
    expect(parseUtcMs("2026-12-02T10:00:00Z")).toBe(NOW);
    expect(parseUtcMs("2026-12-02T15:30:00+05:30")).toBe(NOW);
  });

  it("returns null for nothing or nonsense", () => {
    expect(parseUtcMs(null)).toBeNull();
    expect(parseUtcMs("soon")).toBeNull();
  });
});

describe("looksDead", () => {
  it("trusts a recent heartbeat however long the run has gone", () => {
    const run = { status: "running", started_at: "2026-12-02T02:00:00", last_heartbeat: "2026-12-02T09:58:00" };
    expect(looksDead(run, NOW)).toBe(false);
  });

  it("calls a run dead once its heartbeat is over 5 minutes old", () => {
    expect(looksDead({ status: "running", last_heartbeat: "2026-12-02T09:54:00" }, NOW)).toBe(true);
  });

  it("falls back to the start time for runs that never beat", () => {
    expect(looksDead({ status: "running", started_at: "2026-12-02T09:00:00" }, NOW)).toBe(false);
    expect(looksDead({ status: "running", started_at: "2026-12-02T07:00:00" }, NOW)).toBe(true);
  });

  it("never calls a finished run dead", () => {
    expect(looksDead({ status: "failed", last_heartbeat: "2026-12-01T00:00:00" }, NOW)).toBe(false);
  });
});

describe("G2", () => {
  it("takes the latest sync across products", () => {
    const state = {
      "WSO2 API Platform": { account_intent: "2026-11-30", account_intent_at: "2026-11-30T05:00:00" },
      "WSO2 Identity Platform": { account_intent: "2026-12-01", account_intent_at: "2026-12-01T05:00:00" },
      "WSO2 Integration Platform": null,
    };
    expect(g2LastSync(state)).toEqual({ last_sync: "2026-12-01", last_sync_at: "2026-12-01T05:00:00" });
    expect(g2LastSync({})).toEqual({ last_sync: null, last_sync_at: null });
  });

  it("adds up rows per product", () => {
    const products = { a: { account_intent: { rows: 3 } }, b: { account_intent: { rows: 4 } }, c: {} };
    expect(rowsOf({ products })).toBe(7);
    expect(rowsOf({ rows: 12, products })).toBe(12);
    expect(rowsOf({})).toBeNull();
  });
});

describe("stepState", () => {
  it("marks the step a dead cycle stopped on", () => {
    expect(stepState("running", true)).toEqual({ label: "died here", tone: "error", muted: false });
    expect(stepState("running", false).tone).toBe("info");
  });

  it("mutes steps that didn't run", () => {
    expect(stepState("pending", false)).toEqual({ label: "waiting", tone: "default", muted: true });
    expect(stepState("skipped", false).muted).toBe(true);
    expect(stepState("partial", false).tone).toBe("warning");
  });
});

it("formats elapsed time and run types", () => {
  expect(formatElapsed(42.4)).toBe("42s");
  expect(formatElapsed(125)).toBe("2m 5s");
  expect(syncType("linkedin-job-title")).toBe("linkedin_job_title");
});
