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
// under the License.

// How the travel budget screens word money, percentages and where a suggestion came from.

import type { AllocationBudget, AllocationTypeRule, BudgetLine, GoLive, ReadinessCheck } from "../api/engagementTypes";
import { fmtDate, n0 } from "../model/format";

/** The Budget filter of the Allocations list: [value, label]. */
export const BUDGET_FILTER: readonly (readonly [string, string])[] = [
  ["notSet", "Not set"],
  ["pending", "Awaiting approval"],
  ["rejected", "Rejected"],
];

const MIN_BUDGET_YEAR = 2000;
const MAX_BUDGET_YEAR = 2100;

/** A budget year from the address, or undefined when it is not a whole year in range. */
export function yearParam(raw: string | null | undefined): number | undefined {
  const y = Number(raw);
  return raw && Number.isInteger(y) && y >= MIN_BUDGET_YEAR && y <= MAX_BUDGET_YEAR ? y : undefined;
}

/** What an allocation type's rule says: the name of its line, or Not set. */
export function ruleText(rule: AllocationTypeRule | undefined, lines: readonly BudgetLine[] | undefined): string {
  if (rule?.ruleKind !== "LINE") return "Not set";
  return lines?.find((l) => l.code === rule.lineCode)?.name ?? rule.lineCode ?? "Not set";
}

/** A success message with where the budget decision stands, when the allocation's travel request is held back ("Allocation added successfully. Waiting for budget approval"). */
export const withBudgetNote = (message: string, budget?: Pick<AllocationBudget, "message">): string => (budget?.message ? `${message}. ${budget.message}` : message);

/** Before the go-live instant: when it is, and that nothing is held until then. */
export const goLiveText = (g: GoLive): string => `Budget approval starts on ${fmtDate(g.effectiveFrom)}. Until then travel requests are created as usual.`;

/** True while budget approval has a start date and the server says it has not started. The server state decides, not the clock: a tab switches when its /user-info is read again. */
export const beforeGoLive = (g?: GoLive): g is GoLive & { effectiveFrom: string } => Boolean(g && !g.enforcing && g.effectiveFrom);


/** How many names to list before "and N more". */
const SHOWN = 5;

/** The server's sentence with the count once (it may already be in the sentence), "types" rather than "type(s)", and a few names. */
export function gapText(c: ReadinessCheck): string {
  const one = c.count === 1;
  let text = (c.code === "leadership_empty" ? "No special approvers are set" : c.message).replace(/\((e?s)\)/g, (_m, suffix: string) => (one ? "" : suffix));
  if (c.count > 1 && !new RegExp(`\\b${c.count}\\b`).test(text)) text += ` (${c.count})`;
  const names = c.items.slice(0, SHOWN);
  if (names.length) {
    const more = Math.max(c.count, c.items.length) - names.length;
    text += `: ${names.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
  }
  return text;
}


/** Shown for an allocation type that has no travel budget line: the same sentence wherever it appears. */
export const NO_LINE_NOTE = "This allocation type has no travel budget line yet. Allocations that need travel cannot be added until one is set.";

/** Whole USD for the overview: "USD 645,000", and "-USD 3,100" when negative. */
export const usdWhole = (amount: number): string => `${amount < 0 ? "-" : ""}USD ${n0(Math.abs(amount))}`;

/** The trip is more than what is left on the line, or the line has nothing left. */
export const isTight = (leftUsd: number, tripUsd?: number): boolean => leftUsd <= 0 || (tripUsd !== undefined && tripUsd > leftUsd);
