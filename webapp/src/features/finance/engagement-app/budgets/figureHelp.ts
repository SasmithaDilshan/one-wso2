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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

/** What each figure means, shown in the (i) tooltips. */
export const FIGURE_HELP = {
  spent: "Travel costs already processed: invoices, per diem payments, card expenses and expense claims.",
  upcoming: "Approved trips whose costs are not processed yet, at the typical cost of a trip to that country.",
  awaiting: "Allocations waiting for budget approval, at their typical cost. They are not taken off Left.",
  trip: "The typical cost of a trip to this country.",
  left: "Budget minus spent so far and upcoming trips.",
  budget: "The travel budget for the year.",
  used: "Spent so far plus upcoming trips, as a share of the budget.",
} as const;
export type FigureHelp = keyof typeof FIGURE_HELP;

export const FIGURE_NAME: Readonly<Record<FigureHelp, string>> = { spent: "Spent so far", upcoming: "Upcoming trips", awaiting: "Waiting for approval", trip: "This trip", left: "Left", budget: "Budget", used: "Used" };
