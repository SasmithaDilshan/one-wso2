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
import { parseContent, parseHeatmap, parseLeaders, parsePeaks, parseRegions, parseRoutes, parseSearches, parseTotals, parseTrends, parseVisitors, routeOptions, UnexpectedAnswer } from "./insightsParse";

describe("totals", () => {
  const ok = { totalViews: 12, totalUniqueViews: 3, totalUniqueVisitorDetails: [{ email: "a@x.com", name: "Ann" }], totalTimeSpentSeconds: 600, totalEngagements: 20, avgActionsPerVisit: 2.5 };

  it("reads the numbers as the backend names them", () => {
    expect(parseTotals(ok)).toEqual({ totalViews: 12, uniqueVisitors: 3, visitors: [{ email: "a@x.com", name: "Ann" }], timeSpentSeconds: 600, actions: 20, avgActionsPerVisit: 2.5 });
  });

  it("reads a number sent as text", () => {
    expect(parseTotals({ ...ok, avgActionsPerVisit: "1.75" }).avgActionsPerVisit).toBe(1.75);
  });

  it("refuses an answer with a missing or broken number instead of showing zero", () => {
    expect(() => parseTotals({ ...ok, totalViews: undefined })).toThrow(UnexpectedAnswer);
    expect(() => parseTotals({ ...ok, totalTimeSpentSeconds: "soon" })).toThrow(UnexpectedAnswer);
    expect(() => parseTotals({ ...ok, totalEngagements: null })).toThrow(UnexpectedAnswer);
    expect(() => parseTotals({ ...ok, avgActionsPerVisit: NaN })).toThrow(UnexpectedAnswer);
    expect(() => parseTotals(null)).toThrow(UnexpectedAnswer);
    expect(() => parseTotals([])).toThrow(UnexpectedAnswer);
  });
});

describe("people lists", () => {
  it("takes a list, or the text of one, and names a person without a name after their email", () => {
    expect(parseVisitors([{ email: "ann@x.com" }, "bob@x.com", { email: " cy@x.com ", name: "Cy" }])).toEqual([
      { email: "ann@x.com", name: "ann" },
      { email: "bob@x.com", name: "bob" },
      { email: "cy@x.com", name: "Cy" },
    ]);
    expect(parseVisitors('[{"email":"a@x.com","name":"Ann"}]')).toEqual([{ email: "a@x.com", name: "Ann" }]);
  });

  it("leaves out an entry with no email and anything that isn't a list", () => {
    expect(parseVisitors([{ name: "Nobody" }, { email: "  " }, 4])).toEqual([]);
    expect(parseVisitors("not json")).toEqual([]);
    expect(parseVisitors(undefined)).toEqual([]);
  });
});

describe("the lists", () => {
  it("reads the trend, keeping only the day of a timestamp", () => {
    const [d] = parseTrends([{ date: "2026-11-30T00:00:00", totalViews: 1, uniqueViews: 1, timeSpentSeconds: 5, totalEngagements: 2, avgActionsPerVisit: 2, visitorEmails: ["a@x.com", 3], sessionIds: ["a#1"] }]);
    expect(d).toMatchObject({ date: "2026-11-30", visitorEmails: ["a@x.com"], sessionIds: ["a#1"] });
  });

  it("defaults the lists of people to empty but never the numbers", () => {
    const [d] = parseTrends([{ date: "2026-11-30", totalViews: 1, uniqueViews: 1, timeSpentSeconds: 5, totalEngagements: 2, avgActionsPerVisit: 2 }]);
    expect(d.visitorEmails).toEqual([]);
    expect(() => parseTrends([{ date: "2026-11-30", totalViews: 1 }])).toThrow(UnexpectedAnswer);
  });

  it("refuses something that isn't a list, or a list of something else", () => {
    for (const parse of [parseTrends, parseContent, parseLeaders, parseRegions, parseSearches, parsePeaks]) {
      expect(() => parse({})).toThrow(UnexpectedAnswer);
      expect(() => parse(undefined)).toThrow(UnexpectedAnswer);
      expect(() => parse([1])).toThrow(UnexpectedAnswer);
    }
  });

  it("reads top content, leaders, teams and searches", () => {
    expect(parseContent([{ contentId: 4, title: "Deck", previewClicks: 2, outlinkClicks: 1, totalViews: 5, uniqueViews: 3, uniqueVisitorDetails: [], fullCompletions: 9 }])[0]).toEqual({ contentId: 4, title: "Deck", previewClicks: 2, outlinkClicks: 1, totalViews: 5, uniqueViews: 3, visitors: [] });
    expect(parseContent([{ contentId: 4, title: "", previewClicks: 0, outlinkClicks: 0, totalViews: 0, uniqueViews: 0 }])[0].title).toBe("Content #4");
    expect(parseLeaders([{ userEmail: "a@x.com", userName: "", department: "SALES", region: "NA", visits: 2, actions: 9, avgTimeSpentSeconds: 30 }])[0].userName).toBe("a@x.com");
    expect(parseRegions([{ region: "NA", uniqueVisits: 2, totalVisits: 3, actions: 4, avgTimeSpentSeconds: 5, uniqueVisitorDetails: "[]" }])[0]).toMatchObject({ region: "NA", totalVisits: 3, visitors: [] });
    expect(parseSearches([{ searchTerm: "AI", searchCount: 4, uniqueSearchCount: 2 }])).toEqual([{ searchTerm: "AI", searchCount: 4, uniqueSearchCount: 2 }]);
  });

  it("refuses an hour that isn't one", () => {
    expect(parsePeaks([{ peakHour: 9, dayOfWeek: "Monday", visitCount: 4 }])).toEqual([{ peakHour: 9, dayOfWeek: "Monday", visitCount: 4 }]);
    expect(() => parsePeaks([{ peakHour: 24, dayOfWeek: "Monday", visitCount: 4 }])).toThrow(UnexpectedAnswer);
    expect(() => parsePeaks([{ peakHour: 1.5, dayOfWeek: "Monday", visitCount: 4 }])).toThrow(UnexpectedAnswer);
  });
});

describe("the page list", () => {
  const rows = [
    { routeId: 1, path: "/", menuItem: "Home", routeOrder: 0 },
    { routeId: 3, parentId: 1, path: "/products", menuItem: "Products", routeOrder: 2 },
    { routeId: 31, parentId: 3, path: "/products/api", menuItem: "WSO2 API Platform", routeOrder: 1 },
    { routeId: 32, parentId: 3, path: "/products/iam", menuItem: "Identity", routeOrder: 2 },
    { routeId: 4, parentId: 1, path: "/partners", menuItem: "Partners", routeOrder: 1 },
    { routeId: 5, parentId: 999, path: "/orphan", menuItem: "Orphan", routeOrder: 9 },
  ];

  it("reads the rows under their other names too, and leaves out one with no path or id", () => {
    const parsed = parseRoutes([...rows, { routeId: 7, path: " ", menuItem: "No path" }, { path: "/x", menuItem: "No id" }, { route_id: 8, parent_id: null, route_path: "/snake", menu_item: "Snake", route_order: 3 }, "junk"]);
    expect(parsed.map((r) => r.path)).toEqual(["/", "/products", "/products/api", "/products/iam", "/partners", "/orphan", "/snake"]);
    expect(parsed[0].parentId).toBeNull();
    expect(parsed[6]).toEqual({ routeId: 8, parentId: null, path: "/snake", label: "Snake", order: 3 });
  });

  it("takes the list from a body field, and refuses anything else", () => {
    expect(parseRoutes({ body: rows })).toHaveLength(6);
    expect(() => parseRoutes("nope")).toThrow(UnexpectedAnswer);
    expect(() => parseRoutes({ body: "x" })).toThrow(UnexpectedAnswer);
  });

  it("lists the pages in menu order with the pages under each one indented, and the home page at the top level", () => {
    const options = routeOptions(parseRoutes(rows));
    expect(options.map((o) => [o.depth, o.label])).toEqual([[0, "Home"], [0, "Partners"], [0, "Products"], [1, "WSO2 API Platform"], [1, "Identity"], [0, "Orphan"]]);
    expect(options[3].trail).toBe("Products › WSO2 API Platform");
    expect(options[3].path).toBe("/products/api");
  });

  it("keeps pages caught in a loop of parents, and doesn't loop forever", () => {
    const loop = [{ routeId: 10, parentId: 11, path: "/a", label: "A", order: 0 }, { routeId: 11, parentId: 10, path: "/b", label: "B", order: 0 }];
    expect(routeOptions(loop).map((o) => o.path).sort()).toEqual(["/a", "/b"]);
  });
});

describe("the heat map", () => {
  it("reads each slot, spelling a weekday the one way whatever the letter case", () => {
    expect(parseHeatmap([{ dayOfWeek: " tuesday ", hourOfDay: 9, visitCount: 40 }, { dayOfWeek: "Sunday", hourOfDay: 23, visitCount: "3" }])).toEqual([
      { dayOfWeek: "Tuesday", hour: 9, count: 40 },
      { dayOfWeek: "Sunday", hour: 23, count: 3 },
    ]);
    expect(parseHeatmap([])).toEqual([]);
  });

  it("adds the same slot twice together rather than losing one", () => {
    expect(parseHeatmap([{ dayOfWeek: "Monday", hourOfDay: 8, visitCount: 2 }, { dayOfWeek: "monday", hourOfDay: 8, visitCount: 5 }])).toEqual([{ dayOfWeek: "Monday", hour: 8, count: 7 }]);
  });

  it("refuses a slot that isn't one of the week, instead of dropping it", () => {
    const ok = { dayOfWeek: "Monday", hourOfDay: 8, visitCount: 2 };
    for (const bad of [{ ...ok, dayOfWeek: "Funday" }, { ...ok, dayOfWeek: null }, { ...ok, hourOfDay: 24 }, { ...ok, hourOfDay: -1 }, { ...ok, hourOfDay: 8.5 }, { ...ok, visitCount: -1 }, { ...ok, visitCount: "many" }, { dayOfWeek: "Monday" }]) {
      expect(() => parseHeatmap([ok, bad])).toThrow(UnexpectedAnswer);
    }
    expect(() => parseHeatmap({})).toThrow(UnexpectedAnswer);
  });
});
