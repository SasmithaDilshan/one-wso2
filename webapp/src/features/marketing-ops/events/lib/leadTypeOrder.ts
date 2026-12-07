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

// Which lead type wins (Settings → Events), as LeadTypeOrder shows it.

import type { MemberStatus } from "../eventsTypes";

/** The stored order: by priority, then display order for any without one. */
export function storedOrder(statuses: MemberStatus[]): string[] {
  return [...statuses]
    .sort(
      (a, b) =>
        (a.priority ?? Number.MAX_SAFE_INTEGER) - (b.priority ?? Number.MAX_SAFE_INTEGER) ||
        (a.sort_order ?? 0) - (b.sort_order ?? 0),
    )
    .map((s) => s.name);
}
