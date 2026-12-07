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

import type { TraceStep } from "./askTypes";

export const TOOL_LABELS: Record<string, string> = {
  search_accounts: "Searched accounts",
  search_people: "Searched people",
  get_facets: "Checked filter values",
  find_person: "Looked up the person",
  get_account_story: "Read the account's signals",
  get_movers: "Checked what changed",
  propose_enrichment: "Prepared enrichment",
  propose_apollo_list: "Prepared Apollo list",
  enrich_csv: "Enriched from file",
  account_contacts: "Looked up contacts at your accounts",
  find_account_contacts: "Checked contacts at the accounts",
};

const HIDDEN_FILTERS = new Set(["page", "per_page"]);

/** A step's filters as "key: value", without paging. */
export function stepFilters(input: Record<string, unknown>): string[] {
  return Object.entries(input)
    .filter(([k, v]) => !HIDDEN_FILTERS.has(k) && v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`);
}

/** How a step ended: a count for a search, "done" for anything else, or still running. */
export function stepOutcome(s: TraceStep): string {
  if (s.error) return "failed";
  if (!s.done) return "running…";
  const count = s.total != null ? `${s.total.toLocaleString()} result${s.total === 1 ? "" : "s"}` : "done";
  return s.ms != null ? `${count} · ${(s.ms / 1000).toFixed(1)}s` : count;
}

/** Saved conversations grouped by when they were last used. */
export function dayBucket(iso: string | null, now = new Date()): string {
  if (!iso) return "Earlier";
  const then = new Date(/(Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`);
  // Local midnights, not multiples of 24 hours, so a 23- or 25-hour day doesn't shift the groups.
  const startOf = (daysAgo: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  if (then >= startOf(0)) return "Today";
  if (then >= startOf(1)) return "Yesterday";
  if (then >= startOf(7)) return "Previous 7 days";
  return "Earlier";
}
