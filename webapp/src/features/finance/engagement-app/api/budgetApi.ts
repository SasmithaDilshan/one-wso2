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


// The travel budget endpoints of the Engagement App Backend: one hook each. The wire types, mappers and views are in the three API layer files.

import { authedDelete, authedPost, authedPut } from "@api/http";
import { engagementServiceUrls as urls, type EngagementQueryParams } from "@config/apiConfig";
import type { AllocationTypeDef, ApprovalOutcome, BudgetApprovalItem, EngagementTypeId } from "./engagementTypes";
import type { WBudgetApprovalPage, WBudgetLine, WBudgetReadiness, WBudgetYears, WRule } from "./engagementWire";
import { allocationTypeRule, budgetApprovalPage, budgetLine, budgetPreview, budgetReadiness, budgetSummary, budgetYears } from "./engagementMappers";
import { useEngagementGet, useReferenceData } from "./useEngagementApi";
import { useEngagementAccess } from "./useEngagementUserInfo";
import { ALLOCATION_AFFECTS, useEngagementMutation } from "./useEngagementMutations";

const MINUTE = 60 * 1000;

// ---------------------------------------------------------------- reads

/**
 * Whether a budget read may ask: only for what the server says is on. `"on"` reads (summary, lines, rules, leadership, readiness) work from the
 * preview stage, `"enforcing"` reads (preview, approvals) only from go-live. With no `budgets` from the server nothing asks.
 */
const useBudgetReadAllowed = (level: "on" | "enforcing", enabled: boolean): boolean => {
  const a = useEngagementAccess();
  return enabled && (level === "enforcing" ? a.budgetsEnforcing : a.budgetsOn);
};

export interface PreviewParams {
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
}

export const useBudgetPreview = (params: PreviewParams, enabled: boolean) =>
  useEngagementGet(["budgets", "preview", params], urls.budgetPreview({ ...params }), budgetPreview, { enabled: useBudgetReadAllowed("enforcing", enabled), staleTime: MINUTE });

export const useBudgetSummary = (year?: number, enabled = true) =>
  useEngagementGet(["budgets", "summary", year], urls.budgetSummary(year), budgetSummary, { enabled: useBudgetReadAllowed("on", enabled), staleTime: MINUTE });

/** The years that have budget lines (the backend sends each as an object with its dates), and the years a budget admin may start now. */
export const useBudgetYears = (enabled = true) =>
  useEngagementGet(["budgets", "years"], urls.budgetYears, (w: WBudgetYears) => budgetYears(w), { enabled: useBudgetReadAllowed("on", enabled), staleTime: MINUTE });

export const useBudgetLines = (year?: number, includeRetired = false, enabled = true) =>
  useEngagementGet(["budgets", "lines", year, includeRetired], urls.budgetLines(year, includeRetired), (w: { lines: WBudgetLine[] }) => w.lines.map(budgetLine), {
    enabled: useBudgetReadAllowed("on", enabled),
    staleTime: 5 * MINUTE,
  });

export const useAllocationTypeRules = (enabled = true) =>
  useEngagementGet(["budgets", "rules"], urls.budgetRules, (w: { rules: WRule[] }) => w.rules.map(allocationTypeRule), { enabled: useBudgetReadAllowed("on", enabled), staleTime: 5 * MINUTE });

// ---------------------------------------------------------------- approvals

/**
 * The allocations waiting for the signed-in person's budget decision (`status` "pending", the default) or decided in the last 90 days ("decided").
 */
export const useBudgetApprovals = (params: EngagementQueryParams, enabled = true) =>
  useEngagementGet(["budgets", "approvals", params], urls.budgetApprovals(params), (w: WBudgetApprovalPage) => budgetApprovalPage(w), {
    enabled: useBudgetReadAllowed("enforcing", enabled),
    keepPrevious: true,
    staleTime: MINUTE,
  });

// ---------------------------------------------------------------- special approvers

/** The people who approve an allocation whose line has nothing left, after its owners. */
export const useSpecialApprovers = (enabled = true) =>
  useEngagementGet(["budgets", "leadership-approvers"], urls.budgetLeadershipApprovers, (w: { emails: string[] }): readonly string[] => w.emails ?? [], {
    enabled: useBudgetReadAllowed("on", enabled),
    staleTime: MINUTE,
  });

// ---------------------------------------------------------------- writes

const BUDGETS: readonly (readonly unknown[])[] = [["budgets"]];

export interface BudgetLineInput {
  readonly year: number;
  readonly code: string;
  readonly functionName: string;
  readonly subFunction: string;
  /** The whole set of owners; leave out to keep the current ones. */
  readonly holderEmails?: readonly string[];
  readonly amountUsd: number;
  readonly sortOrder: number;
  /** Left out keeps the line's current setting. */
  readonly approvalRequired?: boolean;
  readonly status?: "Active" | "Retired";
}

/** Add a line (no `id`, with its idempotency key) or save all of an existing line's fields. Settles once the lists are read again, so the table shows the new figures when the toast does. */
export const useSaveBudgetLine = () =>
  useEngagementMutation(
    ({ id, body, idempotencyKey }: { id?: number; body: BudgetLineInput; idempotencyKey?: string }, token) => {
      if (id === undefined) return authedPost<unknown>(urls.budgetLines(), token, body, idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined);
      const { functionName, subFunction, holderEmails, amountUsd, sortOrder, status, approvalRequired } = body;
      return authedPut<unknown>(urls.budgetLine(id), token, {
        functionName,
        subFunction,
        holderEmails,
        amountUsd,
        sortOrder,
        status: status ?? "Active",
        approvalRequired,
      });
    },
    // A renamed line also shows on the allocation rows and trips that carry it.
    () => ALLOCATION_AFFECTS,
  );

export const useRetireBudgetLine = () => useEngagementMutation(({ id }: { id: number }, token) => authedDelete(urls.budgetLine(id), token), () => ALLOCATION_AFFECTS);

/** The allocation type of an engagement or allocation, with its budget line once budget approval has started. */
export const useAllocationTypeOf = (typeId: EngagementTypeId | undefined, name: string | undefined): AllocationTypeDef | undefined => {
  const ref = useReferenceData();
  return ref.data?.engagementTypes.find((t) => t.id === typeId)?.allocationTypes.find((a) => a.name === name);
};

/** Tells the Travel Team that an allocation type has no budget line. The caller is copied on the email. `message` is the server's, when it has one. */
export const useInformTravelTeam = () =>
  useEngagementMutation(
    ({ allocationTypeId, engagementId }: { allocationTypeId: string; engagementId?: string }, token) =>
      authedPost<{ sent?: boolean; message?: string }>(urls.budgetLineRequests, token, { allocationTypeId: Number(allocationTypeId), engagementId }),
    () => [],
  );

/** Starts a year with a copy of the earlier year's lines, amounts, owners and approval settings. Settles once the years and lines are read again. */
export const useStartBudgetYear = () =>
  useEngagementMutation(({ year }: { year: number }, token) => authedPost<{ year?: number }>(urls.budgetYears, token, { year }), () => BUDGETS);

/**
 * Replaces the whole set of special approvers (a super admin of both apps). Not a background write: the mutation settles only after the list is read
 * again, so the next edit is built from what the server holds.
 */
export const useSaveSpecialApprovers = () =>
  useEngagementMutation(
    ({ emails }: { emails: readonly string[] }, token) => authedPut<{ emails: string[] }>(urls.budgetLeadershipApprovers, token, { emails }),
    () => BUDGETS,
  );


/**
 * An approver approves or rejects (a rejection needs a reason in the screen) what is waiting at their stage. The server picks the stage and works out the
 * figures, so none are sent.
 */
export const useDecideBudgetApproval = () =>
  useEngagementMutation(
    async ({ item, decision, reason }: { item: BudgetApprovalItem; decision: "Approved" | "Rejected"; reason?: string }, token): Promise<ApprovalOutcome> => {
      const res = await authedPost<{ state?: string } | null>(urls.allocationBudgetApproval(item.allocationId), token, {
        decision,
        reason: reason?.trim() || undefined,
        // From the item the dialog was opened with, not read again at click time: a changed row answers 409.
        stateKey: item.stateKey,
      });
      return res?.state === "PendingLeadership" ? "PendingLeadership" : res?.state === "Rejected" ? "Rejected" : decision === "Rejected" ? "Rejected" : "Approved";
    },
    () => ALLOCATION_AFFECTS,
    true,
  );

export const useBudgetReadiness = (enabled = true) =>
  useEngagementGet(["budgets", "readiness"], urls.budgetReadiness, (w: WBudgetReadiness) => budgetReadiness(w), { enabled: useBudgetReadAllowed("on", enabled), staleTime: MINUTE });
