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

export interface Visitor {
  email: string;
  name: string;
}

/** The numbers over the whole chosen window. */
export interface Totals {
  totalViews: number;
  /** People who opened something at least once in the window. */
  uniqueVisitors: number;
  /** Those people, one entry each: the whole list for the window, not a page of it. */
  visitors: Visitor[];
  timeSpentSeconds: number;
  actions: number;
  avgActionsPerVisit: number;
}

/** One day of the trend; a day with nothing in it is not sent at all, so a missing day means zero. */
export interface DailyTrend {
  /** The day as YYYY-MM-DD, in the viewer's own time zone: the backend shifts the time of each event by the offset the page sends. */
  date: string;
  totalViews: number;
  uniqueViews: number;
  timeSpentSeconds: number;
  totalEngagements: number;
  avgActionsPerVisit: number;
  /** Everyone active that day, once each (the whole list, no cut-off). */
  visitorEmails: string[];
  /** The visits active that day, once each (the whole list). A visit that runs past midnight is on both days, so across days they are merged as a set and never added up. */
  sessionIds: string[];
}

/** One content's numbers over the window. */
export interface ContentRow {
  contentId: number;
  title: string;
  previewClicks: number;
  outlinkClicks: number;
  totalViews: number;
  uniqueViews: number;
  visitors: Visitor[];
}

/** One person's activity over the window. */
export interface LeaderRow {
  userEmail: string;
  userName: string;
  department: string;
  region: string;
  visits: number;
  actions: number;
  avgTimeSpentSeconds: number;
}

/** One region's activity over the window. */
export interface RegionRow {
  region: string;
  uniqueVisits: number;
  totalVisits: number;
  actions: number;
  avgTimeSpentSeconds: number;
  visitors: Visitor[];
}

/** One search term, with how often it was searched. */
export interface SearchRow {
  searchTerm: string;
  searchCount: number;
  uniqueSearchCount: number;
}

/** How many visits fell in one hour of one day of the week. */
export interface PeakRow {
  peakHour: number;
  dayOfWeek: string;
  visitCount: number;
}

export interface HeatCell {
  dayOfWeek: string;
  hour: number;
  count: number;
}

export interface RouteRow {
  routeId: number;
  parentId: number | null;
  path: string;
  label: string;
  order: number;
}

export type ContentSort = "totalViews" | "uniqueViews";
export type LeaderSort = "actions" | "visits" | "avgTimeSpentSeconds";
export type RegionSort = "totalVisits" | "uniqueVisits" | "actions" | "avgTimeSpentSeconds";
