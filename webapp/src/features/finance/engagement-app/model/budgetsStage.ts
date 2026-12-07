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

// The one place that decides whether travel budgets show. The backend says so in /user-info: `budgets` is absent unless budgets are on in the backend and the
// entity applies them. There is no webapp setting.

/** `off`: nothing budget-related. `preview`: before go-live (budgets exist but approval has not started). `enforcing`: everything. */
export type BudgetsStage = "off" | "preview" | "enforcing";

/** The `budgets` object of GET /user-info. */
export interface BudgetsInfo {
  readonly enabled: boolean;
  /** Budget approval has started. */
  readonly enforcing: boolean;
  /** RFC 3339: when budget approval starts. */
  readonly effectiveFrom?: string;
  /** The budget guide to link to, when the backend has one set. */
  readonly docsUrl?: string;
}

/** absent -> off, enabled and not enforcing -> preview, enforcing -> enforcing. */
export function budgetsStage(budgets?: BudgetsInfo | null): BudgetsStage {
  if (!budgets?.enabled) return "off";
  return budgets.enforcing ? "enforcing" : "preview";
}
