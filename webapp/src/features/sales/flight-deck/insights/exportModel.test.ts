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
import { buildExportModel, exportedAtLabel, exportFileName, exporterLabel, filterLines, zoneLabel, type Block, type ExportData, type ExportInput } from "./exportModel";
import { DEFAULT_FILTERS } from "./insightsFilters";

const today = new Date(2026, 11, 1, 12);
const exportedAt = new Date(2026, 11, 1, 14, 5);

const data: ExportData = {
  totals: { totalViews: 1234, uniqueVisitors: 3, visitors: [{ email: "ann@x.com", name: "Ann Lee" }], timeSpentSeconds: 5400, actions: 789, avgActionsPerVisit: 2.46 },
  trends: [{ date: "2026-12-01", totalViews: 4, uniqueViews: 2, timeSpentSeconds: 90, totalEngagements: 6, avgActionsPerVisit: 1.5, visitorEmails: ["a@x.com"], sessionIds: ["a#1"] }],
  content: [{ contentId: 1, title: "Product deck", previewClicks: 5, outlinkClicks: 2, totalViews: 40, uniqueViews: 1, visitors: [{ email: "cy@x.com", name: "Cy Dee" }] }],
  leaders: [{ userEmail: "dan@x.com", userName: "Dan Fox", department: "SALES", region: "NA", visits: 7, actions: 30, avgTimeSpentSeconds: 125 }],
  regions: [{ region: "NA", uniqueVisits: 2, totalVisits: 9, actions: 20, avgTimeSpentSeconds: 70, visitors: [{ email: "eve@x.com", name: "Eve Gu" }] }],
  peaks: [{ peakHour: 9, dayOfWeek: "Tuesday", visitCount: 40 }],
  heatmap: [{ dayOfWeek: "Tuesday", hour: 9, count: 40 }, { dayOfWeek: "Sunday", hour: 23, count: 3 }],
  searches: [{ searchTerm: "AI", searchCount: 14, uniqueSearchCount: 1 }],
};
const input = (over: Partial<ExportInput> = {}): ExportInput => ({ filters: { ...DEFAULT_FILTERS, period: { kind: "7d", start: "", end: "" } }, ownFilters: {}, showTime: false, routes: [], today, exportedAt, view: {}, data, ...over });
const texts = (blocks: Block[]) => blocks.flatMap((b) => (b.kind === "table" ? [] : [b.text]));
const tables = (blocks: Block[]) => blocks.filter((b): b is Extract<Block, { kind: "table" }> => b.kind === "table");

describe("the file's small parts", () => {
  it("names the file for the viewer's own time", () => {
    expect(exportFileName(new Date(2026, 11, 1, 14, 5))).toBe("flight-deck-insights-2026-12-01-1405.pdf");
    expect(exportFileName(new Date(2027, 0, 9, 0, 0))).toBe("flight-deck-insights-2027-01-09-0000.pdf");
  });

  it("writes a time zone east or west of UTC", () => {
    expect(zoneLabel(330)).toBe("GMT+05:30");
    expect(zoneLabel(0)).toBe("GMT+00:00");
    expect(zoneLabel(-480)).toBe("GMT-08:00");
  });

  it("names who exported it as well as is known", () => {
    expect(exporterLabel({ givenName: "Ann", familyName: "Lee", email: "ann@x.com" })).toBe("Ann Lee (ann@x.com)");
    expect(exporterLabel({ displayName: "Ann", email: "ann@x.com" })).toBe("Ann (ann@x.com)");
    expect(exporterLabel({ email: "ann@x.com" })).toBe("ann@x.com");
    expect(exporterLabel({ displayName: "Ann" })).toBe("Ann");
    expect(exporterLabel({})).toBe("Unknown user");
  });
});

describe("the Details pages", () => {
  it("open with a Details title, and number each card as the picture of the page does", () => {
    const blocks = buildExportModel(input()).blocks;
    const t = texts(blocks);
    expect(t[0]).toBe("Details");
    const headings = blocks.filter((b) => b.kind === "heading").map((b) => b.text);
    expect(headings).toEqual(["[1] Total views", "[2] Unique visitors", "[3] Total actions", "[4] Actions per visit", "[5] Metrics over time", "[6] Most viewed content", "[7] Most active people", "[8] Teams and regions", "[9] Activity by weekday and hour", "[10] Busiest hour of each weekday", "[11] Most searched tags"]);
  });

  it("counts time spent among the numbered cards only when it is shown", () => {
    const headings = buildExportModel(input({ showTime: true })).blocks.filter((b) => b.kind === "heading").map((b) => b.text);
    expect(headings.slice(0, 4)).toEqual(["[1] Total views", "[2] Unique visitors", "[3] Time spent", "[4] Total actions"]);
    expect(headings).toHaveLength(12);
  });

  it("explains each headline number, and lists the visitors the page only shows on click", () => {
    const blocks = buildExportModel(input()).blocks;
    const t = texts(blocks);
    expect(t).toContain("1,234. Page visits: each time someone spent time on a Flight Deck page counts once, however long they stayed.");
    expect(t).toContain("3 unique visitors (the list has 1)");
    expect(tables(blocks)[0]).toMatchObject({ head: ["Name", "Email"], rows: [["Ann Lee", "ann@x.com"]] });
  });

  it("says that the visitor list is shorter than the count when it is", () => {
    const t = texts(buildExportModel(input({ data: { ...data, totals: { ...data.totals, uniqueVisitors: 5 } } })).blocks);
    expect(t).toContain("5 unique visitors (the list has 1)");
  });

  it("gives the exact values behind the chart, for the grouping and the measures the card was showing", () => {
    const blocks = buildExportModel(input({ view: { trend: { granularity: "daily", metrics: ["views", "actions"] } } })).blocks;
    const t = texts(blocks);
    expect(t).toContain("Grouped by: Daily. Weeks run Monday to Sunday; months and quarters follow the calendar. People are counted once across the days of a point, so a weekly total is not the sum of its days.");
    expect(t).toContain("Metrics shown: Total views, Total actions.");
    const chart = tables(blocks).find((tb) => tb.head[0] === "Period");
    expect(chart?.head).toEqual(["Period", "Total views", "Total actions"]);
    expect(chart?.rows).toHaveLength(7);
    expect(chart?.rows[6]).toEqual(["Tuesday, December 1, 2026", "4", "6"]);
  });

  it("draws total views and unique visitors in the chart's table when nothing was said", () => {
    const chart = tables(buildExportModel(input()).blocks).find((tb) => tb.head[0] === "Period");
    expect(chart?.head).toEqual(["Period", "Total views", "Unique visitors"]);
  });

  it("names what the lists were ranked by, and the full title and people behind each content and region", () => {
    const blocks = buildExportModel(input({ view: { content: "uniqueViews", leaders: "visits", regions: "actions" } })).blocks;
    const t = texts(blocks);
    expect(t).toContain("Ranked by: people.");
    expect(t).toContain("Ranked by: visits.");
    expect(t).toContain("Ranked by: actions.");
    expect(t).toContain("1. Product deck – 1 unique visitor");
    expect(t).toContain("NA – 2 unique visitors (the list has 1)");
    const names = tables(blocks).map((tb) => tb.rows.map((r) => r[0]).join(","));
    expect(names).toEqual(expect.arrayContaining(["Cy Dee", "Eve Gu"]));
  });

  it("opens ranked as the page does when the cards said nothing", () => {
    const t = texts(buildExportModel(input()).blocks);
    expect(t).toContain("Ranked by: views.");
    expect(t).toContain("Ranked by: actions.");
    expect(t).toContain("Ranked by: visits.");
  });

  it("says the most active people list leaves admins out, and does not repeat the lists the page already shows in full", () => {
    const blocks = buildExportModel(input()).blocks;
    expect(texts(blocks)).toContain("Admins and members of the analytics viewer group are not counted in this list.");
    const all = JSON.stringify(blocks);
    expect(all).not.toContain("Dan Fox");
    expect(tables(blocks).some((tb) => tb.head[0] === "Weekday" || tb.head[0] === "Tag")).toBe(false);
  });

  it("names a card that used its own filters, with those filters, under that card", () => {
    const own = { ...DEFAULT_FILTERS, period: { kind: "30d" as const, start: "", end: "" }, regions: ["NA"] };
    const blocks = buildExportModel(input({ ownFilters: { content: own } })).blocks;
    const i = blocks.findIndex((b) => b.kind === "heading" && b.text === "[6] Most viewed content");
    const after = blocks.slice(i + 1, i + 6);
    expect(after[0]).toMatchObject({ kind: "text", text: "This card uses its own filters", tone: "warn" });
    expect(after.map((b) => (b.kind === "text" ? b.text : ""))).toContain("Regions: NA");
  });

  it("builds the chart from the card's own period when it has one", () => {
    const own = { ...DEFAULT_FILTERS, period: { kind: "custom" as const, start: "2026-11-29", end: "2026-12-01" } };
    const chart = tables(buildExportModel(input({ ownFilters: { trend: own } })).blocks).find((tb) => tb.head[0] === "Period");
    expect(chart?.rows).toHaveLength(3);
  });

  it("says plainly when there is nothing, instead of leaving an empty table", () => {
    const quiet: ExportData = { ...data, totals: { ...data.totals, uniqueVisitors: 0, visitors: [] }, trends: [], content: [], regions: [], peaks: [], searches: [] };
    const blocks = buildExportModel(input({ data: quiet, filters: { ...DEFAULT_FILTERS, period: { kind: "all", start: "", end: "" } } })).blocks;
    const t = texts(blocks);
    expect(t).toContain("No activity was recorded for these filters in this period.");
    expect(t).toContain("No content was opened for these filters in this period.");
    expect(t).toContain("No team or region had activity for these filters in this period.");
    expect(tables(blocks).some((tb) => tb.rows.length === 0)).toBe(false);
  });
});

describe("the heat map in the Details", () => {
  it("is a table of seven weekdays by twenty-four hours, with a dash for an hour with no views", () => {
    const heat = tables(buildExportModel(input()).blocks).find((tb) => tb.compact);
    expect(heat?.head).toHaveLength(25);
    expect(heat?.rows.map((r) => r[0])).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(heat?.rows[1][1 + 9]).toBe("40");
    expect(heat?.rows[6][1 + 23]).toBe("3");
    expect(heat?.rows[0][1]).toBe("–");
  });

  it("says plainly that the backend lacks it, rather than leaving it out without a word", () => {
    expect(texts(buildExportModel(input({ data: { ...data, heatmap: null } })).blocks)).toContain("Not available: the Flight Deck backend doesn't have the heat map yet.");
  });
});

describe("the header facts the picture carries", () => {
  it("writes the time the file was made with its zone, and the filter lines of the page", () => {
    expect(exportedAtLabel(exportedAt)).toMatch(/^Dec 1, 2026, 02:05 PM \(GMT[+-]\d\d:\d\d\)$/);
    const lines = filterLines({ ...DEFAULT_FILTERS, period: { kind: "7d", start: "", end: "" } }, today, []);
    expect(lines).toContain("Period: Nov 25, 2026 – today");
    expect(lines).toContain("Page: All pages");
    expect(lines).toContain("People: Everyone");
  });
});
