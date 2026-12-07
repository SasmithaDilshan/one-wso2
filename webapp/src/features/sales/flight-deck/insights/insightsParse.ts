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

import type { ContentRow, DailyTrend, HeatCell, LeaderRow, PeakRow, RegionRow, RouteRow, SearchRow, Totals, Visitor } from "./insightsTypes";

// A bad number or list is an error with a Retry, never a zero: on this page zero means "nobody did".

export class UnexpectedAnswer extends Error {
  constructor(what: string) {
    super(`The analytics answer for ${what} wasn't in the expected form.`);
    this.name = "UnexpectedAnswer";
  }
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

function num(v: unknown, what: string): number {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new UnexpectedAnswer(what);
  return n;
}
const str = (v: unknown): string => (typeof v === "string" ? v : "");

function list(v: unknown, what: string): Rec[] {
  if (!Array.isArray(v)) throw new UnexpectedAnswer(what);
  return v.map((x) => {
    if (!isRec(x)) throw new UnexpectedAnswer(what);
    return x;
  });
}

/** A list of people, which the backend may send as a list or as the JSON text of one; an entry without an email is left out. */
export function parseVisitors(v: unknown): Visitor[] {
  let raw: unknown = v;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const out: Visitor[] = [];
  for (const item of raw) {
    const email = typeof item === "string" ? item : isRec(item) ? str(item.email) : "";
    if (!email.trim()) continue;
    const given = isRec(item) ? str(item.name).trim() : "";
    out.push({ email: email.trim(), name: given || email.trim().split("@")[0] });
  }
  return out;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function parseTotals(raw: unknown): Totals {
  if (!isRec(raw)) throw new UnexpectedAnswer("the totals");
  return {
    totalViews: num(raw.totalViews, "total views"),
    uniqueVisitors: num(raw.totalUniqueViews, "unique visitors"),
    visitors: parseVisitors(raw.totalUniqueVisitorDetails),
    timeSpentSeconds: num(raw.totalTimeSpentSeconds, "time spent"),
    actions: num(raw.totalEngagements, "actions"),
    avgActionsPerVisit: num(raw.avgActionsPerVisit, "average actions per visit"),
  };
}

export const parseTrends = (raw: unknown): DailyTrend[] =>
  list(raw, "the trend").map((r) => ({
    date: str(r.date).split("T")[0],
    totalViews: num(r.totalViews, "daily views"),
    uniqueViews: num(r.uniqueViews, "daily visitors"),
    timeSpentSeconds: num(r.timeSpentSeconds, "daily time"),
    totalEngagements: num(r.totalEngagements, "daily actions"),
    avgActionsPerVisit: num(r.avgActionsPerVisit, "daily average actions"),
    visitorEmails: strings(r.visitorEmails),
    sessionIds: strings(r.sessionIds),
  }));

export const parseContent = (raw: unknown): ContentRow[] =>
  list(raw, "top content").map((r) => ({
    contentId: num(r.contentId, "a content id"),
    title: str(r.title) || `Content #${String(r.contentId)}`,
    previewClicks: num(r.previewClicks, "preview clicks"),
    outlinkClicks: num(r.outlinkClicks, "outlink clicks"),
    totalViews: num(r.totalViews, "content views"),
    uniqueViews: num(r.uniqueViews, "content visitors"),
    visitors: parseVisitors(r.uniqueVisitorDetails),
  }));

export const parseLeaders = (raw: unknown): LeaderRow[] =>
  list(raw, "the leaderboard").map((r) => ({
    userEmail: str(r.userEmail),
    userName: str(r.userName) || str(r.userEmail),
    department: str(r.department),
    region: str(r.region),
    visits: num(r.visits, "visits"),
    actions: num(r.actions, "actions"),
    avgTimeSpentSeconds: num(r.avgTimeSpentSeconds, "average time"),
  }));

export const parseRegions = (raw: unknown): RegionRow[] =>
  list(raw, "the team table").map((r) => ({
    region: str(r.region),
    uniqueVisits: num(r.uniqueVisits, "unique visitors"),
    totalVisits: num(r.totalVisits, "visits"),
    actions: num(r.actions, "actions"),
    avgTimeSpentSeconds: num(r.avgTimeSpentSeconds, "average time"),
    visitors: parseVisitors(r.uniqueVisitorDetails),
  }));

export const parseSearches = (raw: unknown): SearchRow[] =>
  list(raw, "the searches").map((r) => ({
    searchTerm: str(r.searchTerm),
    searchCount: num(r.searchCount, "searches"),
    uniqueSearchCount: num(r.uniqueSearchCount, "people who searched"),
  }));

export const parsePeaks = (raw: unknown): PeakRow[] =>
  list(raw, "the peak hours").map((r) => {
    const hour = num(r.peakHour, "a peak hour");
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new UnexpectedAnswer("a peak hour");
    return { peakHour: hour, dayOfWeek: str(r.dayOfWeek), visitCount: num(r.visitCount, "views") };
  });

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** A bad day or hour is an error, not a cell to drop. The same weekday and hour twice are added together. */
export function parseHeatmap(raw: unknown): HeatCell[] {
  const merged = new Map<string, HeatCell>();
  for (const r of list(raw, "the heat map")) {
    const day = DAY_NAMES.find((d) => d.toLowerCase() === str(r.dayOfWeek).trim().toLowerCase());
    const hour = num(r.hourOfDay, "an hour");
    const count = num(r.visitCount, "views");
    if (!day || !Number.isInteger(hour) || hour < 0 || hour > 23 || count < 0) throw new UnexpectedAnswer("the heat map");
    const key = `${day}#${hour}`;
    const seen = merged.get(key);
    if (seen) seen.count += count;
    else merged.set(key, { dayOfWeek: day, hour, count });
  }
  return [...merged.values()];
}

/** Flat page rows as GET /analytics/routes sends them; a row without a path can't be filtered on and is left out. */
export function parseRoutes(raw: unknown): RouteRow[] {
  const rows = Array.isArray(raw) ? raw : isRec(raw) && Array.isArray(raw.body) ? raw.body : null;
  if (!rows) throw new UnexpectedAnswer("the page list");
  const out: RouteRow[] = [];
  for (const r of rows) {
    if (!isRec(r)) continue;
    const path = str(r.path ?? r.routePath ?? r.route_path).trim();
    const id = Number(r.routeId ?? r.route_id ?? r.id);
    if (!path || !Number.isFinite(id)) continue;
    const parent = r.parentId ?? r.parent_id;
    out.push({
      routeId: id,
      parentId: parent === null || parent === undefined || !Number.isFinite(Number(parent)) ? null : Number(parent),
      path,
      label: (str(r.menuItem ?? r.menu_item ?? r.title ?? r.label).trim() || "Unnamed page"),
      order: Number.isFinite(Number(r.routeOrder ?? r.route_order)) ? Number(r.routeOrder ?? r.route_order) : 0,
    });
  }
  return out;
}

export interface RouteOption {
  path: string;
  label: string;
  depth: number;
  trail: string;
}

export function routeOptions(rows: readonly RouteRow[]): RouteOption[] {
  const byId = new Map(rows.map((r) => [r.routeId, r]));
  const children = new Map<number | null, RouteRow[]>();
  for (const r of rows) {
    // The home page (id 1) is the root: what hangs under it is a top-level page.
    const parent = r.parentId !== null && r.parentId !== 0 && r.parentId !== 1 && byId.has(r.parentId) ? r.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), r]);
  }
  const sort = (a: RouteRow, b: RouteRow) => a.order - b.order || a.label.localeCompare(b.label);
  const out: RouteOption[] = [];
  const seen = new Set<number>();
  const walk = (parent: number | null, depth: number, trail: string[]) => {
    for (const r of [...(children.get(parent) ?? [])].sort(sort)) {
      if (seen.has(r.routeId)) continue;
      seen.add(r.routeId);
      const here = [...trail, r.label];
      out.push({ path: r.path, label: r.label, depth, trail: here.join(" › ") });
      walk(r.routeId, depth + 1, here);
    }
  };
  walk(null, 0, []);
  // Pages caught in a loop of parents are still pages: they go at the top rather than disappear.
  for (const r of [...rows].sort(sort)) {
    if (seen.has(r.routeId)) continue;
    seen.add(r.routeId);
    out.push({ path: r.path, label: r.label, depth: 0, trail: r.label });
  }
  return out;
}
