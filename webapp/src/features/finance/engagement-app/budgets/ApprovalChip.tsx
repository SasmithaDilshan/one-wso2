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

import type { JSX } from "react";
import type { BudgetApprovalState, BudgetState } from "../api/engagementTypes";
import { Status } from "../components/StatusChips";

const LABEL: Readonly<Record<BudgetApprovalState, string>> = {
  Pending: "Awaiting Budget Approval",
  PendingLeadership: "Awaiting Special Approval",
  Approved: "Budget Approved",
  Rejected: "Budget Rejected",
  Withdrawn: "Withdrawn",
};

/** A budget approval, in the words the screens use. */
export default function ApprovalChip({ status }: { readonly status: BudgetApprovalState }): JSX.Element {
  return <Status label={LABEL[status]} tone={status === "Pending" || status === "PendingLeadership" ? "warning" : status === "Approved" ? "success" : status === "Withdrawn" ? "default" : "error"} />;
}

const STATE_LABEL: Readonly<Record<BudgetState, string>> = {
  NoLine: "Waiting for a Budget Line",
  PendingApproval: "Awaiting Budget Approval",
  PendingLeadership: "Awaiting Special Approval",
  Approved: "Budget Approved",
  Rejected: "Budget Rejected",
  Preparing: "Travel Request Being Prepared",
};

/** Where an allocation's budget decision stands while it has no travel request. */
export function BudgetStateChip({ state }: { readonly state: BudgetState }): JSX.Element {
  return <Status label={STATE_LABEL[state]} tone={state === "Rejected" ? "error" : state === "Approved" ? "success" : state === "Preparing" ? "default" : state === "NoLine" ? "info" : "warning"} />;
}
