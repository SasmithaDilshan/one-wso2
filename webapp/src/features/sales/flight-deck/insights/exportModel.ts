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

import { describeFilters, type InsightsFilters } from "./insightsFilters";
import { buildTrend, formatAverage, formatCount, formatDuration, heatGrid, suggestGranularity, trendWindow, type Granularity } from "./insightsMath";
import type { ContentRow, ContentSort, DailyTrend, HeatCell, LeaderRow, LeaderSort, PeakRow, RegionRow, RegionSort, RouteRow, SearchRow, Totals, Visitor } from "./insightsTypes";
import { markerNumbers, type ExportView } from "./exportView";
import { METRICS, DEFAULT_METRICS } from "./trendMetrics";

export type ExportCardId = "trend" | "content" | "leaders" | "regions" | "peak" | "heatmap" | "searches";

export interface ExportSorts {
  content?: ContentSort;
  leaders?: LeaderSort;
  regions?: RegionSort;
}

export interface ExportData {
  totals: Totals;
  trends: DailyTrend[];
  content: ContentRow[];
  leaders: LeaderRow[];
  regions: RegionRow[];
  peaks: PeakRow[];
  /** Null when the backend has no heat map yet, which the file says. */
  heatmap: HeatCell[] | null;
  searches: SearchRow[];
}

export interface ExportInput {
  filters: InsightsFilters;
  ownFilters: Partial<Record<ExportCardId, InsightsFilters>>;
  showTime: boolean;
  routes: readonly RouteRow[];
  today: Date;
  exportedAt: Date;
  view: ExportView;
  data: ExportData;
}

export type Block =
  | { kind: "title"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "text"; text: string; tone?: "warn" | "muted" }
  | { kind: "table"; head: string[]; rows: string[][]; /** Columns to right-align. */ right?: number[]; /** Small type and centred figures, for a table that is wide. */ compact?: boolean };

export interface ExportModel {
  fileName: string;
  blocks: Block[];
}

const pad = (n: number) => String(n).padStart(2, "0");

export function zoneLabel(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  return `GMT${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function exportedAtLabel(at: Date): string {
  return `${at.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} (${zoneLabel(-at.getTimezoneOffset())})`;
}

export const exportFileName = (at: Date): string => `flight-deck-insights-${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}.pdf`;

const people = (visitors: Visitor[]): string[][] => visitors.map((v) => [v.name, v.email]);
const peopleCount = (n: number) => `${formatCount(n)} unique visitor${n === 1 ? "" : "s"}`;

export function exporterLabel(user: { email?: string; givenName?: string; familyName?: string; displayName?: string }): string {
  const name = [user.givenName, user.familyName].filter(Boolean).join(" ").trim() || user.displayName?.trim() || user.email?.trim() || "";
  if (!name) return "Unknown user";
  return user.email && user.email.trim() !== name ? `${name} (${user.email.trim()})` : name;
}

export const KPI_LINES = {
  views: "Page visits: each time someone spent time on a Flight Deck page counts once, however long they stayed.",
  visitors: "The people who spent time on at least one Flight Deck page in this period.",
  time: "Active time on Flight Deck pages, added up. Time with the tab hidden, or after 5 minutes without activity, is not counted.",
  actions: "Everything people did besides spending time on a page: opening content, searching, and opening a link in a new tab. Opening a content and then opening it in a new tab counts as 2.",
  average: "Total actions divided by visits. A visit ends after 30 minutes without any activity.",
} as const;

const CONTENT_RANK: Record<ContentSort, string> = { totalViews: "views", uniqueViews: "people" };
const LEADER_RANK: Record<LeaderSort, string> = { actions: "actions", visits: "visits", avgTimeSpentSeconds: "time per visit" };
const REGION_RANK: Record<RegionSort, string> = { totalVisits: "visits", uniqueVisits: "people", actions: "actions", avgTimeSpentSeconds: "time per visit" };
const GROUPED: Record<Granularity, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly" };

export const filterLines = (filters: InsightsFilters, today: Date, routes: readonly RouteRow[]): string[] => describeFilters(filters, today, routes);

export function buildExportModel(input: ExportInput): ExportModel {
  const { filters, ownFilters, showTime, routes, today, view, data } = input;
  const n = markerNumbers(showTime);
  const blocks: Block[] = [];

  // Under a card's marker: what it says about the card's own filters, when they are not the page's.
  const section = (id: ExportCardId | null, marker: number, title: string) => {
    blocks.push({ kind: "heading", text: `[${marker}] ${title}` });
    const own = id ? ownFilters[id] : undefined;
    if (own) {
      blocks.push({ kind: "text", text: "This card uses its own filters", tone: "warn" });
      describeFilters(own, today, routes).forEach((text) => blocks.push({ kind: "text", text }));
    }
  };

  blocks.push({ kind: "title", text: "Details" });
  blocks.push({ kind: "text", text: "Information that the page shows only on hover or on click, written out in full, and what each card counts.", tone: "muted" });

  const { totals } = data;
  section(null, n.views, "Total views");
  blocks.push({ kind: "text", text: `${formatCount(totals.totalViews)}. ${KPI_LINES.views}` });

  section(null, n.visitors, "Unique visitors");
  blocks.push({ kind: "text", text: KPI_LINES.visitors });
  blocks.push({ kind: "text", text: `${peopleCount(totals.uniqueVisitors)}${totals.visitors.length < totals.uniqueVisitors ? ` (the list has ${formatCount(totals.visitors.length)})` : ""}`, tone: "muted" });
  blocks.push({ kind: "table", head: ["Name", "Email"], rows: people(totals.visitors).length ? people(totals.visitors) : [["No names to show", ""]] });

  if (showTime) {
    section(null, n.time, "Time spent");
    blocks.push({ kind: "text", text: `${formatDuration(totals.timeSpentSeconds)}. ${KPI_LINES.time}` });
  }
  section(null, n.actions, "Total actions");
  blocks.push({ kind: "text", text: `${formatCount(totals.actions)}. ${KPI_LINES.actions}` });
  section(null, n.average, "Actions per visit");
  blocks.push({ kind: "text", text: `${formatAverage(totals.avgActionsPerVisit)}. ${KPI_LINES.average}` });

  section("trend", n.trend, "Metrics over time");
  const trendFilters = ownFilters.trend ?? filters;
  const window = trendWindow(trendFilters.period, today, data.trends);
  if (!window) {
    blocks.push({ kind: "text", text: "No activity was recorded for these filters in this period." });
  } else {
    const granularity: Granularity = view.trend?.granularity ?? suggestGranularity(window);
    const chosen = METRICS.filter((m) => (view.trend?.metrics ?? DEFAULT_METRICS).includes(m.id) && (showTime || m.id !== "time"));
    const metrics = chosen.length ? chosen : METRICS.filter((m) => DEFAULT_METRICS.includes(m.id));
    const points = buildTrend(data.trends, window, granularity);
    blocks.push({ kind: "text", text: `Grouped by: ${GROUPED[granularity]}. Weeks run Monday to Sunday; months and quarters follow the calendar. People are counted once across the days of a point, so a weekly total is not the sum of its days.` });
    blocks.push({ kind: "text", text: `Metrics shown: ${metrics.map((m) => m.label).join(", ")}.` });
    blocks.push({ kind: "text", text: "The exact values behind each point on the chart (what the hover box shows):", tone: "muted" });
    blocks.push({ kind: "table", head: ["Period", ...metrics.map((m) => m.label)], rows: points.map((p) => [p.title, ...metrics.map((m) => { const v = m.pick(p); return v === null ? "—" : m.show(v); })]), right: metrics.map((_, i) => i + 1) });
  }

  section("content", n.content, "Most viewed content");
  blocks.push({ kind: "text", text: "Top 10. Content that has been removed or hidden isn't listed." });
  blocks.push({ kind: "text", text: "Previews: opened in the preview and viewed for at least 10 seconds. A link that couldn't be shown in the preview is not counted here." });
  blocks.push({ kind: "text", text: "Links: opened in a new tab, including \"Open in New Window\" on a preview that couldn't be shown." });
  blocks.push({ kind: "text", text: "Views: times the content was opened. Opening the preview counts once, even if its link is also opened from there." });
  blocks.push({ kind: "text", text: "People: different people who viewed or opened it." });
  blocks.push({ kind: "text", text: `Ranked by: ${CONTENT_RANK[view.content ?? "totalViews"]}.`, tone: "muted" });
  if (!data.content.length) blocks.push({ kind: "text", text: "No content was opened for these filters in this period." });
  else {
    blocks.push({ kind: "text", text: "Full content titles and the people who viewed each one:", tone: "muted" });
    data.content.forEach((c, i) => {
      blocks.push({ kind: "text", text: `${i + 1}. ${c.title} – ${peopleCount(c.uniqueViews)}${c.visitors.length < c.uniqueViews ? ` (the list has ${formatCount(c.visitors.length)})` : ""}` });
      if (c.visitors.length) blocks.push({ kind: "table", head: ["Name", "Email"], rows: people(c.visitors) });
    });
  }

  section("leaders", n.leaders, "Most active people");
  blocks.push({ kind: "text", text: "Top 10 people for the filters, ranked by the measure chosen on the card." });
  blocks.push({ kind: "text", text: "Admins and members of the analytics viewer group are not counted in this list.", tone: "warn" });
  blocks.push({ kind: "text", text: `Ranked by: ${LEADER_RANK[view.leaders ?? "actions"]}.`, tone: "muted" });

  section("regions", n.regions, "Teams and regions");
  blocks.push({ kind: "text", text: "Activity by team and region: people, visits and actions side by side. Every team and region with activity is listed." });
  blocks.push({ kind: "text", text: `Ranked by: ${REGION_RANK[view.regions ?? "totalVisits"]}.`, tone: "muted" });
  if (!data.regions.length) blocks.push({ kind: "text", text: "No team or region had activity for these filters in this period." });
  else {
    blocks.push({ kind: "text", text: "People in each team and region:", tone: "muted" });
    data.regions.forEach((r) => {
      blocks.push({ kind: "text", text: `${r.region} – ${peopleCount(r.uniqueVisits)}${r.visitors.length < r.uniqueVisits ? ` (the list has ${formatCount(r.visitors.length)})` : ""}` });
      if (r.visitors.length) blocks.push({ kind: "table", head: ["Name", "Email"], rows: people(r.visitors) });
    });
  }

  section("heatmap", n.heatmap, "Activity by weekday and hour");
  if (!data.heatmap) {
    blocks.push({ kind: "text", text: "Not available: the Flight Deck backend doesn't have the heat map yet." });
  } else if (!data.heatmap.length) {
    blocks.push({ kind: "text", text: "No content was viewed for these filters in this period." });
  } else {
    const grid = heatGrid(data.heatmap);
    blocks.push({ kind: "text", text: "Content views in each hour of each weekday, in the time zone of the person who exported this file. Each figure adds up every such weekday in the period; a dash is an hour with no views. The page shows these figures only on hover." });
    blocks.push({ kind: "table", compact: true, head: ["", ...Array.from({ length: 24 }, (_, h) => pad(h))], rows: grid.counts.map((row, d) => [["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][d] ?? String(d), ...row.map((c) => (c ? formatCount(c) : "–"))]) });
  }

  section("peak", n.peak, "Busiest hour of each weekday");
  blocks.push({ kind: "text", text: "The hour with the most content views on that weekday, in the time zone of the person who exported this file. Counts add up every such weekday in the period." });

  section("searches", n.searches, "Most searched tags");
  blocks.push({ kind: "text", text: "Top 10. Only searches that match a tag name are counted, so free-text searches don't appear." });

  return { fileName: exportFileName(input.exportedAt), blocks };
}
