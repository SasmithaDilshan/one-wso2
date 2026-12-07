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

import type { SummaryLine } from "../api/engagementTypes";

/** What a line has used: spent plus upcoming trips. */
export const usedOf = (f: { readonly spentUsd: number; readonly upcomingUsd: number }): number => f.spentUsd + f.upcomingUsd;

/** How a bar reads: not used yet, normal, nearly used (from 80%) or over budget (above 100%). Words always go with the colour. */
export type UsageState = "none" | "normal" | "nearly" | "over";

export const usageState = (f: { readonly spentUsd: number; readonly upcomingUsd: number; readonly usedPercent: number }): UsageState =>
  usedOf(f) <= 0 ? "none" : f.usedPercent > 100 ? "over" : f.usedPercent >= 80 ? "nearly" : "normal";

export interface LineGroup {
  readonly name: string;
  /** Most used first. */
  readonly lines: readonly SummaryLine[];
  readonly budgetUsd: number;
  readonly spentUsd: number;
  readonly upcomingUsd: number;
  readonly leftUsd: number;
  readonly usedPercent: number;
}

/** The lines grouped by function, groups with any use first (most used first) and the unused after in their own order, each with its totals, and its lines most used first. */
export function groupLines(lines: readonly SummaryLine[]): LineGroup[] {
  const by = new Map<string, SummaryLine[]>();
  for (const l of lines) by.set(l.functionName, [...(by.get(l.functionName) ?? []), l]);
  const all = [...by.entries()].map(([name, members]) => {
    const sum = (pick: (l: SummaryLine) => number) => members.reduce((n, l) => n + pick(l), 0);
    const budgetUsd = sum((l) => l.budgetUsd);
    const spentUsd = sum((l) => l.spentUsd);
    const upcomingUsd = sum((l) => l.upcomingUsd);
    return {
      name,
      lines: [...members].sort((a, b) => b.usedPercent - a.usedPercent || a.name.localeCompare(b.name)),
      budgetUsd,
      spentUsd,
      upcomingUsd,
      leftUsd: sum((l) => l.leftUsd),
      usedPercent: budgetUsd > 0 ? ((spentUsd + upcomingUsd) / budgetUsd) * 100 : 0,
    };
  });
  // Groups with any use first, most used first, then the unused ones as they came.
  return [...all.filter((g) => usedOf(g) > 0).sort((a, b) => b.usedPercent - a.usedPercent || a.name.localeCompare(b.name)), ...all.filter((g) => usedOf(g) <= 0)];
}
