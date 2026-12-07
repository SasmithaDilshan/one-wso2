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

import { ANALYTICS_LAUNCH_DATE, dayFromYmd, periodDates, ymd, type Period } from "./insightsFilters";
import type { DailyTrend, HeatCell, PeakRow } from "./insightsTypes";

// Nothing is counted twice, and nothing missing is shown as zero.

const NUMBER = new Intl.NumberFormat("en-US");
export const formatCount = (n: number): string => NUMBER.format(n);
export const formatAverage = (n: number): string => n.toFixed(1);

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

export const hourWindow = (hour: number): string => `${String(hour).padStart(2, "0")}:00 – ${String((hour + 1) % 24).padStart(2, "0")}:00`;

export type Granularity = "daily" | "weekly" | "monthly" | "quarterly";

export interface TrendWindow {
  start: string;
  end: string;
}

/** The days a chart covers, so its points line up with the cards beside it; null with no start and no data. */
export function trendWindow(period: Period, today: Date, days: readonly DailyTrend[]): TrendWindow | null {
  const { startDate, endDate } = periodDates(period, today);
  const todayDay = ymd(today);
  let start = startDate;
  if (!start) {
    const first = days.map((d) => d.date).filter((d) => d >= ANALYTICS_LAUNCH_DATE).sort()[0];
    if (!first) return null;
    start = first;
  }
  if (start < ANALYTICS_LAUNCH_DATE) start = ANALYTICS_LAUNCH_DATE;
  let end = endDate || todayDay;
  if (end > todayDay) end = todayDay;
  if (end < start) end = start;
  return { start, end };
}

export function suggestGranularity(window: TrendWindow | null): Granularity {
  if (!window) return "daily";
  const days = Math.round((dayFromYmd(window.end).getTime() - dayFromYmd(window.start).getTime()) / 86_400_000) + 1;
  return days > 60 ? "monthly" : days > 14 ? "weekly" : "daily";
}

export interface TrendPoint {
  key: string;
  label: string;
  title: string;
  from: string;
  to: string;
  days: number;
  wholeDays: number;
  partial: boolean;
  views: number;
  /** Null when the days carry no list of people to count from. */
  visitors: number | null;
  timeSeconds: number;
  actions: number;
  /** Null when there are actions but no visits to share them between. */
  avgActions: number | null;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const longDay = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const mediumDay = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const mediumDayYear = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const dayCount = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function spanOf(day: Date, g: Exclude<Granularity, "daily">): { first: Date; last: Date; key: string; label: string; title: string } {
  if (g === "weekly") {
    const first = addDays(day, -((day.getDay() + 6) % 7));
    const last = addDays(first, 6);
    return { first, last, key: ymd(first), label: mediumDay(first), title: `Week of ${mediumDay(first)} – ${mediumDayYear(last)}` };
  }
  if (g === "monthly") {
    const first = new Date(day.getFullYear(), day.getMonth(), 1);
    const last = new Date(day.getFullYear(), day.getMonth() + 1, 0);
    return { first, last, key: `${first.getFullYear()}-${first.getMonth()}`, label: `${first.toLocaleDateString("en-US", { month: "short" })} '${String(first.getFullYear()).slice(2)}`, title: `${MONTHS[first.getMonth()]} ${first.getFullYear()}` };
  }
  const q = Math.floor(day.getMonth() / 3);
  const first = new Date(day.getFullYear(), q * 3, 1);
  const last = new Date(day.getFullYear(), q * 3 + 3, 0);
  return { first, last, key: `${first.getFullYear()}-Q${q + 1}`, label: `Q${q + 1} '${String(first.getFullYear()).slice(2)}`, title: `Q${q + 1} ${first.getFullYear()} (${MONTHS[q * 3].slice(0, 3)} – ${MONTHS[q * 3 + 2].slice(0, 3)})` };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Every day of the window is a point, a day with no data a true zero. People and visits are counted once across a point's days, not added. */
export function buildTrend(days: readonly DailyTrend[], window: TrendWindow, granularity: Granularity): TrendPoint[] {
  const byDay = new Map<string, DailyTrend>();
  for (const d of days) byDay.set(d.date, d);
  const start = dayFromYmd(window.start);
  const end = dayFromYmd(window.end);
  const all: { date: Date; row: DailyTrend | undefined }[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) all.push({ date: d, row: byDay.get(ymd(d)) });

  if (granularity === "daily") {
    const withWeekday = all.length <= 14;
    return all.map(({ date, row }) => ({
      key: ymd(date),
      label: date.toLocaleDateString("en-US", { weekday: withWeekday ? "short" : undefined, month: "short", day: "numeric" }),
      title: longDay(date),
      from: ymd(date),
      to: ymd(date),
      days: 1,
      wholeDays: 1,
      partial: false,
      views: row?.totalViews ?? 0,
      visitors: row?.uniqueViews ?? 0,
      timeSeconds: row?.timeSpentSeconds ?? 0,
      actions: row?.totalEngagements ?? 0,
      avgActions: row?.avgActionsPerVisit ?? 0,
    }));
  }

  const groups = new Map<string, { span: ReturnType<typeof spanOf>; rows: { date: Date; row: DailyTrend | undefined }[] }>();
  for (const item of all) {
    const span = spanOf(item.date, granularity);
    const g = groups.get(span.key) ?? { span, rows: [] };
    g.rows.push(item);
    groups.set(span.key, g);
  }
  return [...groups.values()].map(({ span, rows }) => {
    const people = new Set<string>();
    const sessions = new Set<string>();
    let views = 0;
    let timeSeconds = 0;
    let actions = 0;
    let dayVisitorsSum = 0;
    for (const { row } of rows) {
      if (!row) continue;
      views += row.totalViews;
      timeSeconds += row.timeSpentSeconds;
      actions += row.totalEngagements;
      dayVisitorsSum += row.uniqueViews;
      row.visitorEmails.forEach((e) => people.add(e.trim().toLowerCase()));
      row.sessionIds.forEach((s) => sessions.add(s));
    }
    const wholeDays = dayCount(span.first, span.last);
    const covered = rows.length;
    const partial = covered < wholeDays;
    const from = ymd(rows[0].date);
    const to = ymd(rows[rows.length - 1].date);
    return {
      key: span.key,
      label: span.label,
      title: partial ? `${span.title} – ${covered} of ${wholeDays} days` : span.title,
      from,
      to,
      days: covered,
      wholeDays,
      partial,
      views,
      visitors: people.size > 0 || dayVisitorsSum === 0 ? people.size : null,
      timeSeconds,
      actions,
      avgActions: sessions.size > 0 ? round2(actions / sessions.size) : actions === 0 ? 0 : null,
    };
  });
}

export const trendHasActivity = (points: readonly TrendPoint[]): boolean => points.some((p) => p.views > 0 || p.actions > 0 || p.timeSeconds > 0 || (p.visitors ?? 0) > 0);

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export interface PeakDay {
  day: string;
  /** Null for a day with no views, which the backend leaves out. */
  peak: PeakRow | null;
}

export function peakDays(rows: readonly PeakRow[]): PeakDay[] {
  const found = new Map(rows.map((r) => [r.dayOfWeek.trim().toLowerCase(), r]));
  const week: PeakDay[] = WEEKDAYS.map((day) => ({ day, peak: found.get(day.toLowerCase()) ?? null }));
  const extras = rows.filter((r) => !WEEKDAYS.some((d) => d.toLowerCase() === r.dayOfWeek.trim().toLowerCase()));
  return [...week, ...extras.map((r) => ({ day: r.dayOfWeek, peak: r }))];
}

export interface HeatGrid {
  counts: number[][];
  max: number;
  total: number;
  busiest: { day: string; hour: number; count: number } | null;
}

export function heatGrid(cells: readonly HeatCell[]): HeatGrid {
  const counts = WEEKDAYS.map(() => Array.from({ length: 24 }, () => 0));
  for (const c of cells) {
    const d = WEEKDAYS.findIndex((w) => w.toLowerCase() === c.dayOfWeek.trim().toLowerCase());
    if (d < 0 || !Number.isInteger(c.hour) || c.hour < 0 || c.hour > 23) throw new Error(`Not a slot of the week: ${c.dayOfWeek} ${c.hour}`);
    counts[d][c.hour] += c.count;
  }
  let max = 0;
  let total = 0;
  let busiest: HeatGrid["busiest"] = null;
  counts.forEach((row, d) =>
    row.forEach((n, h) => {
      total += n;
      if (n > max) {
        max = n;
        busiest = { day: WEEKDAYS[d], hour: h, count: n };
      }
    }),
  );
  return { counts, max, total, busiest };
}

export const heatStrength = (count: number, max: number): number => (count <= 0 || max <= 0 ? 0 : 0.15 + 0.85 * Math.min(1, count / max));
