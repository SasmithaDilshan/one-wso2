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
import { DEFAULT_PERIOD, type Period } from "./insightsFilters";
import { buildTrend, formatAverage, formatCount, formatDuration, heatGrid, heatStrength, hourWindow, peakDays, suggestGranularity, trendHasActivity, trendWindow } from "./insightsMath";
import type { DailyTrend } from "./insightsTypes";

const today = new Date(2026, 11, 1, 12);
const day = (date: string, over: Partial<DailyTrend> = {}): DailyTrend => ({ date, totalViews: 0, uniqueViews: 0, timeSpentSeconds: 0, totalEngagements: 0, avgActionsPerVisit: 0, visitorEmails: [], sessionIds: [], ...over });
const p = (kind: Period["kind"], start = "", end = ""): Period => ({ kind, start, end });

describe("formatting", () => {
  it("puts thousands separators in counts and one decimal in an average", () => {
    expect(formatCount(1234567)).toBe("1,234,567");
    expect(formatCount(0)).toBe("0");
    expect(formatAverage(2.25)).toBe("2.3");
    expect(formatAverage(0)).toBe("0.0");
  });

  it("shows a length of time without dropping the seconds of a short one", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(59.9)).toBe("59s");
    expect(formatDuration(60)).toBe("1m 0s");
    expect(formatDuration(750)).toBe("12m 30s");
    expect(formatDuration(3600)).toBe("1h 0m");
    expect(formatDuration(7500)).toBe("2h 5m");
    expect(formatDuration(-5)).toBe("0s");
  });

  it("names an hour's window, wrapping at midnight", () => {
    expect(hourWindow(9)).toBe("09:00 – 10:00");
    expect(hourWindow(23)).toBe("23:00 – 00:00");
    expect(hourWindow(0)).toBe("00:00 – 01:00");
  });
});

describe("the chart's window", () => {
  it("is the period, ending today", () => {
    expect(trendWindow(p("7d"), today, [])).toEqual({ start: "2026-11-25", end: "2026-12-01" });
  });

  it("never starts before launch", () => {
    expect(trendWindow(p("custom", "2026-01-01", "2026-09-01"), today, [])).toEqual({ start: "2026-08-21", end: "2026-09-01" });
  });

  it("never ends after today, and an end before the start becomes the start", () => {
    expect(trendWindow(p("custom", "2026-11-20", "2027-03-01"), today, [])).toEqual({ start: "2026-11-20", end: "2026-12-01" });
    expect(trendWindow(p("custom", "2026-11-20", "2026-11-10"), today, [])).toEqual({ start: "2026-11-20", end: "2026-11-20" });
  });

  it("starts all time at the first day there is data for, and has none without data", () => {
    expect(trendWindow(p("all"), today, [day("2026-10-12"), day("2026-09-30")])).toEqual({ start: "2026-09-30", end: "2026-12-01" });
    expect(trendWindow(p("all"), today, [])).toBeNull();
    expect(trendWindow(p("all"), today, [day("2026-01-01")])).toBeNull();
  });

  it("suggests days, weeks or months by length", () => {
    expect(suggestGranularity({ start: "2026-11-18", end: "2026-12-01" })).toBe("daily");
    expect(suggestGranularity({ start: "2026-11-17", end: "2026-12-01" })).toBe("weekly");
    expect(suggestGranularity({ start: "2026-10-03", end: "2026-12-01" })).toBe("weekly");
    expect(suggestGranularity({ start: "2026-10-02", end: "2026-12-01" })).toBe("monthly");
    expect(suggestGranularity(null)).toBe("daily");
  });
});

describe("daily points", () => {
  const window = { start: "2026-11-29", end: "2026-12-01" };

  it("has every day, a day with no data as a true zero, and the backend's own numbers on the days that have some", () => {
    const pts = buildTrend([day("2026-11-30", { totalViews: 5, uniqueViews: 3, timeSpentSeconds: 90, totalEngagements: 7, avgActionsPerVisit: 1.75 })], window, "daily");
    expect(pts.map((x) => x.from)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
    expect(pts[0]).toMatchObject({ views: 0, visitors: 0, timeSeconds: 0, actions: 0, avgActions: 0 });
    expect(pts[1]).toMatchObject({ views: 5, visitors: 3, timeSeconds: 90, actions: 7, avgActions: 1.75, partial: false });
  });

  it("labels a short range with the weekday and a long one without", () => {
    expect(buildTrend([], window, "daily")[1].label).toBe("Mon, Nov 30");
    expect(buildTrend([], window, "daily")[1].title).toBe("Monday, November 30, 2026");
    expect(buildTrend([], { start: "2026-11-01", end: "2026-11-30" }, "daily")[3].label).toBe("Nov 4");
  });

  it("ignores data from days outside the window", () => {
    const pts = buildTrend([day("2026-11-20", { totalViews: 99 })], window, "daily");
    expect(pts.reduce((n, x) => n + x.views, 0)).toBe(0);
  });
});

describe("weekly points", () => {
  const window = { start: "2026-11-25", end: "2026-12-01" };

  it("runs Monday to Sunday and says when the period cuts a week short", () => {
    const pts = buildTrend([], window, "weekly");
    expect(pts.map((x) => [x.from, x.to, x.days, x.wholeDays, x.partial])).toEqual([
      ["2026-11-25", "2026-11-29", 5, 7, true],
      ["2026-11-30", "2026-12-01", 2, 7, true],
    ]);
    expect(pts[0].title).toBe("Week of Nov 23 – Nov 29, 2026 – 5 of 7 days");
    expect(pts[0].label).toBe("Nov 23");
  });

  it("has no partial mark on a whole week", () => {
    const pts = buildTrend([], { start: "2026-11-23", end: "2026-11-29" }, "weekly");
    expect(pts).toHaveLength(1);
    expect(pts[0]).toMatchObject({ partial: false, days: 7 });
    expect(pts[0].title).toBe("Week of Nov 23 – Nov 29, 2026");
  });

  it("adds views, time and actions, and counts a person and a visit once however many days they span", () => {
    const rows = [
      day("2026-11-30", { totalViews: 4, uniqueViews: 2, timeSpentSeconds: 100, totalEngagements: 6, visitorEmails: ["A@x.com", "b@x.com"], sessionIds: ["a#1", "b#1"] }),
      day("2026-12-01", { totalViews: 3, uniqueViews: 2, timeSpentSeconds: 50, totalEngagements: 3, visitorEmails: ["a@x.com", "c@x.com"], sessionIds: ["a#1", "c#1"] }),
    ];
    const [, second] = buildTrend(rows, window, "weekly");
    expect(second).toMatchObject({ views: 7, timeSeconds: 150, actions: 9, visitors: 3 });
    // 9 actions over 3 distinct visits, not over 4 visit-days.
    expect(second.avgActions).toBe(3);
  });

  it("rounds an average of visits to two places", () => {
    const rows = [day("2026-11-30", { totalEngagements: 10, visitorEmails: ["a@x.com"], sessionIds: ["a#1", "a#2", "a#3"], uniqueViews: 1 })];
    expect(buildTrend(rows, window, "weekly")[1].avgActions).toBe(3.33);
  });

  it("doesn't call a missing figure zero: people it can't count are null, and so are actions with no visits", () => {
    const [, second] = buildTrend([day("2026-11-30", { uniqueViews: 4, totalEngagements: 5 })], window, "weekly");
    expect(second.visitors).toBeNull();
    expect(second.avgActions).toBeNull();
    const [, quiet] = buildTrend([], window, "weekly");
    expect(quiet.visitors).toBe(0);
    expect(quiet.avgActions).toBe(0);
  });

  it("starts a week in the previous month when the week does", () => {
    const pts = buildTrend([], { start: "2026-12-01", end: "2026-12-07" }, "weekly");
    expect(pts.map((x) => [x.from, x.to])).toEqual([["2026-12-01", "2026-12-06"], ["2026-12-07", "2026-12-07"]]);
    expect(pts[0].label).toBe("Nov 30");
  });
});

describe("monthly and quarterly points", () => {
  it("follows the calendar and marks the months the period cuts short", () => {
    const pts = buildTrend([day("2026-10-15", { totalViews: 8 })], { start: "2026-10-10", end: "2026-12-01" }, "monthly");
    expect(pts.map((x) => [x.label, x.days, x.wholeDays, x.partial])).toEqual([["Oct '26", 22, 31, true], ["Nov '26", 30, 30, false], ["Dec '26", 1, 31, true]]);
    expect(pts[0].views).toBe(8);
    expect(pts[1].title).toBe("November 2026");
    expect(pts[0].title).toBe("October 2026 – 22 of 31 days");
  });

  it("groups quarters and names them", () => {
    const pts = buildTrend([], { start: "2026-08-21", end: "2026-12-01" }, "quarterly");
    expect(pts.map((x) => [x.label, x.partial])).toEqual([["Q3 '26", true], ["Q4 '26", true]]);
    expect(pts[1].title).toBe("Q4 2026 (Oct – Dec) – 62 of 92 days");
  });

  it("crosses a year", () => {
    const pts = buildTrend([], { start: "2026-12-30", end: "2027-01-02" }, "monthly");
    expect(pts.map((x) => x.label)).toEqual(["Dec '26", "Jan '27"]);
  });
});

describe("having activity", () => {
  it("tells a chart of only zeros from one with something in it", () => {
    const window = { start: "2026-11-29", end: "2026-12-01" };
    expect(trendHasActivity(buildTrend([], window, "daily"))).toBe(false);
    expect(trendHasActivity(buildTrend([day("2026-11-30", { timeSpentSeconds: 4 })], window, "daily"))).toBe(true);
  });
});

describe("peak days", () => {
  it("lists Monday to Sunday, leaving a day without views as none", () => {
    const rows = [
      { peakHour: 10, dayOfWeek: "Sunday", visitCount: 2 },
      { peakHour: 9, dayOfWeek: "Tuesday", visitCount: 40 },
    ];
    const week = peakDays(rows);
    expect(week.map((d) => d.day)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    expect(week[0].peak).toBeNull();
    expect(week[1].peak).toEqual(rows[1]);
    expect(week[6].peak).toEqual(rows[0]);
  });

  it("keeps a day the backend names differently instead of dropping it", () => {
    const week = peakDays([{ peakHour: 1, dayOfWeek: "Funday", visitCount: 3 }]);
    expect(week).toHaveLength(8);
    expect(week[7]).toEqual({ day: "Funday", peak: { peakHour: 1, dayOfWeek: "Funday", visitCount: 3 } });
  });

  it("matches a day name in any letter case", () => {
    expect(peakDays([{ peakHour: 8, dayOfWeek: " monday ", visitCount: 1 }])[0].peak?.visitCount).toBe(1);
  });
});

describe("the default period", () => {
  it("is the last 30 days", () => {
    expect(DEFAULT_PERIOD.kind).toBe("30d");
  });
});

describe("the heat map grid", () => {
  const cells = [
    { dayOfWeek: "Tuesday", hour: 9, count: 40 },
    { dayOfWeek: "Tuesday", hour: 15, count: 40 },
    { dayOfWeek: "Sunday", hour: 23, count: 3 },
    { dayOfWeek: "Monday", hour: 0, count: 1 },
  ];

  it("is seven weekdays by twenty-four hours with every slot there, Monday first, and zero where nothing was sent", () => {
    const g = heatGrid(cells);
    expect(g.counts).toHaveLength(7);
    expect(g.counts.every((row) => row.length === 24)).toBe(true);
    expect(g.counts[1][9]).toBe(40);
    expect(g.counts[6][23]).toBe(3);
    expect(g.counts[0][0]).toBe(1);
    expect(g.counts[3].every((n) => n === 0)).toBe(true);
    expect(g.total).toBe(84);
    expect(g.max).toBe(40);
  });

  it("names the busiest slot, taking the earliest day and then hour among equals", () => {
    expect(heatGrid(cells).busiest).toEqual({ day: "Tuesday", hour: 9, count: 40 });
    expect(heatGrid([{ dayOfWeek: "Sunday", hour: 1, count: 5 }, { dayOfWeek: "Monday", hour: 20, count: 5 }]).busiest).toEqual({ day: "Monday", hour: 20, count: 5 });
  });

  it("has no busiest slot and a zero maximum when there are no views", () => {
    expect(heatGrid([])).toMatchObject({ max: 0, total: 0, busiest: null });
  });

  it("adds slots that repeat, and refuses a slot that isn't one", () => {
    expect(heatGrid([{ dayOfWeek: "monday", hour: 3, count: 2 }, { dayOfWeek: "Monday", hour: 3, count: 4 }]).counts[0][3]).toBe(6);
    expect(() => heatGrid([{ dayOfWeek: "Funday", hour: 3, count: 2 }])).toThrow();
    expect(() => heatGrid([{ dayOfWeek: "Monday", hour: 24, count: 2 }])).toThrow();
  });

  it("shades from a faint tint to full strength, and nothing for no views", () => {
    expect(heatStrength(0, 40)).toBe(0);
    expect(heatStrength(5, 0)).toBe(0);
    expect(heatStrength(40, 40)).toBe(1);
    expect(heatStrength(1, 1000)).toBeGreaterThan(0.15);
    expect(heatStrength(1, 1000)).toBeLessThan(0.16);
    expect(heatStrength(500, 40)).toBe(1);
    expect(heatStrength(20, 40)).toBeLessThan(heatStrength(30, 40));
  });
});
