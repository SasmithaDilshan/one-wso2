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


export interface SignalSort {
  field: string;
  dir: "asc" | "desc";
}

/** ISAC's list parameters: sort_by/sort_dir, a cf_<column> per non-empty column filter, region and search. */
export function signalParams({
  sort,
  filters,
  region,
  search,
  params,
}: {
  sort: SignalSort | null;
  filters: Record<string, string>;
  region: string;
  search: string;
  params?: Record<string, string>;
}): URLSearchParams {
  const q = new URLSearchParams(params);
  if (sort) {
    q.set("sort_by", sort.field);
    q.set("sort_dir", sort.dir);
  }
  for (const [column, value] of Object.entries(filters)) {
    if (value.trim()) q.set(`cf_${column}`, value.trim());
  }
  if (region) q.set("region", region);
  if (search) q.set("search", search);
  return q;
}

export function cellText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}
