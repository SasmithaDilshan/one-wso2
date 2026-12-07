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

import { describe, expect, it } from "vitest";
import { coveredDays, DEFAULT_FILTERS, describeFilters, describePeriod, insightsQuery, isNarrowed, periodDates, periodProblem, ymd, type InsightsFilters, type Period } from "./insightsFilters";

const today = new Date(2026, 11, 1, 15, 30);
const p = (kind: Period["kind"], start = "", end = ""): Period => ({ kind, start, end });
const f = (over: Partial<InsightsFilters> = {}): InsightsFilters => ({ ...DEFAULT_FILTERS, ...over });

describe("period dates", () => {
  it("counts a preset's days with today included, and ends today", () => {
    expect(periodDates(p("7d"), today)).toEqual({ startDate: "2026-11-25", endDate: "2026-12-01" });
    expect(periodDates(p("30d"), today)).toEqual({ startDate: "2026-11-02", endDate: "2026-12-01" });
    expect(periodDates(p("90d"), today)).toEqual({ startDate: "2026-09-03", endDate: "2026-12-01" });
  });

  it("asks for no dates at all for all time", () => {
    expect(periodDates(p("all"), today)).toEqual({ startDate: "", endDate: "" });
  });

  it("passes a custom period's dates on, leaving out one that isn't a date", () => {
    expect(periodDates(p("custom", "2026-10-01", "2026-10-31"), today)).toEqual({ startDate: "2026-10-01", endDate: "2026-10-31" });
    expect(periodDates(p("custom", "2026-10-01", ""), today)).toEqual({ startDate: "2026-10-01", endDate: "" });
    expect(periodDates(p("custom", "2026-02-30", "garbage"), today)).toEqual({ startDate: "", endDate: "" });
  });

  it("reads the day in the viewer's own time zone, not UTC", () => {
    expect(ymd(new Date(2026, 11, 1, 0, 5))).toBe("2026-12-01");
    expect(ymd(new Date(2026, 11, 1, 23, 55))).toBe("2026-12-01");
  });

  it("works across a month and a year", () => {
    expect(periodDates(p("7d"), new Date(2027, 0, 3))).toEqual({ startDate: "2026-12-28", endDate: "2027-01-03" });
  });
});

describe("a custom period that can't be asked for", () => {
  it("rejects an end before the start, and allows the same day", () => {
    expect(periodProblem(p("custom", "2026-10-05", "2026-10-01"))).toMatch(/on or after/);
    expect(periodProblem(p("custom", "2026-10-05", "2026-10-05"))).toBeNull();
    expect(periodProblem(p("custom", "2026-10-05", ""))).toBeNull();
    expect(periodProblem(p("7d"))).toBeNull();
  });

  it("rejects a date that isn't one", () => {
    expect(periodProblem(p("custom", "nope", ""))).toMatch(/start date/);
    expect(periodProblem(p("custom", "", "2026-13-01"))).toMatch(/end date/);
  });
});

describe("the days the numbers cover", () => {
  it("never starts before launch, as the backend counts it", () => {
    expect(coveredDays(p("all"), today)).toEqual({ from: "2026-08-21", to: "" });
    expect(coveredDays(p("custom", "2026-01-01", "2026-12-01"), today)).toEqual({ from: "2026-08-21", to: "2026-12-01" });
  });

  it("moves an end that is before the start up to it", () => {
    expect(coveredDays(p("custom", "", "2026-05-01"), today)).toEqual({ from: "2026-08-21", to: "2026-08-21" });
  });

  it("says so in words, including that launch cut it short", () => {
    expect(describePeriod(p("7d"), today)).toBe("Nov 25, 2026 – today");
    expect(describePeriod(p("all"), today)).toBe("Aug 21, 2026 – today");
    expect(describePeriod(p("custom", "2026-01-01", "2026-10-31"), today)).toBe("Aug 21, 2026 – Oct 31, 2026 (nothing is counted before launch)");
  });
});

describe("the request", () => {
  it("carries the period, the filters and the time zone, and nothing that isn't set", () => {
    const qs = insightsQuery(f({ period: p("7d") }), today, undefined, 330);
    expect(new URLSearchParams(qs).get("startDate")).toBe("2026-11-25");
    expect(new URLSearchParams(qs).get("endDate")).toBe("2026-12-01");
    expect(new URLSearchParams(qs).get("timezoneOffsetMinutes")).toBe("330");
    expect(qs).not.toMatch(/region|team|userEmail|pageRoute|sortBy/);
  });

  it("joins several regions, teams and people with commas", () => {
    const qs = new URLSearchParams(insightsQuery(f({ period: p("all"), regions: ["NA", "UK & EU"], teams: ["SALES"], emails: ["a@x.com", "b@x.com"], pageRoute: " /products " }), today, "visits", -60));
    expect(qs.get("region")).toBe("NA,UK & EU");
    expect(qs.get("team")).toBe("SALES");
    expect(qs.get("userEmail")).toBe("a@x.com,b@x.com");
    expect(qs.get("pageRoute")).toBe("/products");
    expect(qs.get("sortBy")).toBe("visits");
    expect(qs.get("timezoneOffsetMinutes")).toBe("-60");
    expect(qs.has("startDate")).toBe(false);
  });


  it("knows when something other than the period narrows the numbers", () => {
    expect(isNarrowed(f())).toBe(false);
    expect(isNarrowed(f({ teams: ["SALES"] }))).toBe(true);
  });

  it("writes the filters out, naming a page by its label", () => {
    const lines = describeFilters(f({ pageRoute: "/products", emails: ["a@x.com"] }), today, [{ routeId: 3, parentId: null, path: "/products", label: "Products", order: 1 }]);
    expect(lines).toEqual(["Period: Nov 2, 2026 – today", "Page: Products (/products)", "Regions: All regions", "Teams: All teams", "People: a@x.com"]);
  });
});
