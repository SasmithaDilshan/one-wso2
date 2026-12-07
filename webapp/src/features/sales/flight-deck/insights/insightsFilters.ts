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

import type { RouteRow } from "./insightsTypes";

/** The backend counts nothing before this day, whatever period is asked for. */
export const ANALYTICS_LAUNCH_DATE = "2026-08-21";

/** The regions and teams Flight Deck's people are filed under. They are matched exactly, so a region is its own choice. */
export const REGION_OPTIONS: readonly string[] = ["NA", "ME", "APAC", "AFRICA", "LATAM", "LATAM region", "EU", "UK", "UK & EU", "Sales Development"];
export const TEAM_OPTIONS: readonly string[] = ["SALES", "Sales Engineering"];

export type PeriodKind = "7d" | "30d" | "90d" | "all" | "custom";

export interface Period {
  kind: PeriodKind;
  /** Only for "custom": YYYY-MM-DD, either may be empty. */
  start: string;
  end: string;
}

export interface InsightsFilters {
  period: Period;
  /** A page's path, which takes in the pages under it; empty is every page. */
  pageRoute: string;
  regions: string[];
  teams: string[];
  emails: string[];
}

export const DEFAULT_PERIOD: Period = { kind: "30d", start: "", end: "" };
export const DEFAULT_FILTERS: InsightsFilters = { period: DEFAULT_PERIOD, pageRoute: "", regions: [], teams: [], emails: [] };

const PRESET_DAYS: Record<"7d" | "30d" | "90d", number> = { "7d": 7, "30d": 30, "90d": 90 };

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayFromYmd = (s: string): Date => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(dayFromYmd(s)) === s;

export function periodDates(period: Period, today: Date): { startDate: string; endDate: string } {
  if (period.kind === "all") return { startDate: "", endDate: "" };
  if (period.kind === "custom") return { startDate: isDay(period.start) ? period.start : "", endDate: isDay(period.end) ? period.end : "" };
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (PRESET_DAYS[period.kind] - 1));
  return { startDate: ymd(first), endDate: ymd(today) };
}

export function periodProblem(period: Period): string | null {
  if (period.kind !== "custom") return null;
  if (period.start && !isDay(period.start)) return "The start date isn't a date.";
  if (period.end && !isDay(period.end)) return "The end date isn't a date.";
  if (period.start && period.end && period.end < period.start) return "The end date must be on or after the start date.";
  return null;
}

export function coveredDays(period: Period, today: Date): { from: string; to: string } {
  const { startDate, endDate } = periodDates(period, today);
  const from = startDate && startDate > ANALYTICS_LAUNCH_DATE ? startDate : ANALYTICS_LAUNCH_DATE;
  const to = endDate && endDate < from ? from : endDate;
  return { from, to };
}

const shortDay = (s: string): string => dayFromYmd(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function describePeriod(period: Period, today: Date): string {
  const { from, to } = coveredDays(period, today);
  const clipped = (() => {
    const { startDate } = periodDates(period, today);
    return Boolean(startDate) && startDate < ANALYTICS_LAUNCH_DATE;
  })();
  const span = `${shortDay(from)} – ${to ? (to === ymd(today) ? "today" : shortDay(to)) : "today"}`;
  return clipped ? `${span} (nothing is counted before launch)` : span;
}

export const emailsOf = (f: InsightsFilters): string => f.emails.map((e) => e.trim()).filter(Boolean).join(",");

/** The request's query string: only what is set, and the time-zone offset always, read now so a change of daylight saving is not missed. */
export function insightsQuery(filters: InsightsFilters, today: Date, sortBy?: string, offsetMinutes: number = -today.getTimezoneOffset()): string {
  const { startDate, endDate } = periodDates(filters.period, today);
  const params = new URLSearchParams();
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  if (filters.regions.length) params.set("region", filters.regions.join(","));
  if (filters.teams.length) params.set("team", filters.teams.join(","));
  const emails = emailsOf(filters);
  if (emails) params.set("userEmail", emails);
  if (filters.pageRoute.trim()) params.set("pageRoute", filters.pageRoute.trim());
  if (sortBy) params.set("sortBy", sortBy);
  params.set("timezoneOffsetMinutes", String(offsetMinutes));
  return `?${params.toString()}`;
}

export const isNarrowed = (f: InsightsFilters): boolean => Boolean(f.pageRoute) || f.regions.length > 0 || f.teams.length > 0 || f.emails.length > 0;

export function describeFilters(f: InsightsFilters, today: Date, routes: readonly RouteRow[] = []): string[] {
  const page = f.pageRoute ? routes.find((r) => r.path.toLowerCase() === f.pageRoute.toLowerCase()) : undefined;
  return [
    `Period: ${describePeriod(f.period, today)}`,
    `Page: ${f.pageRoute ? (page ? `${page.label} (${f.pageRoute})` : f.pageRoute) : "All pages"}`,
    `Regions: ${f.regions.length ? f.regions.join(", ") : "All regions"}`,
    `Teams: ${f.teams.length ? f.teams.join(", ") : "All teams"}`,
    `People: ${f.emails.length ? f.emails.join(", ") : "Everyone"}`,
  ];
}
