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

import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { Alert } from "@wso2/oxygen-ui";
import {
  BANKING_ADMIN_PATH,
  bankingAdminGateFor,
  canSeeBankingAdminTab,
  firstAllowedBankingAdminTab,
  type BankingAdminSegment,
} from "../bankingAdminTabs";
import { useBankingAdminFlags } from "../useBankingAdminFlags";

/**
 * Guards one tab's route. BankingAdminRoute already keeps out anyone who
 * holds none of this section's roles; this is the finer split within that —
 * Change Requests is People-Ops-only, and a read-only report viewer may open
 * Report alone. A tab the caller can't see is
 * not merely absent from the bar — reaching its URL directly redirects to
 * whichever tab they may see instead. Same pattern Claim Approval's own
 * ClaimApprovalTabRoute already uses for its gateId.
 *
 * Takes the tab's `segment` and looks its gate up in BANKING_ADMIN_TABS,
 * rather than being handed a gate id of its own: the tab bar reads that same
 * table, and a route that named its gate separately could disagree with it.
 * That disagreement is not a harmless mismatch — the bar would offer a tab
 * whose own route refuses it, and the index redirect would be sent back into
 * it forever.
 */
export default function BankingAdminTabRoute({
  segment,
  children,
}: {
  segment: BankingAdminSegment;
  children: ReactNode;
}) {
  const flags = useBankingAdminFlags();

  if (!canSeeBankingAdminTab(bankingAdminGateFor(segment), flags)) {
    const first = firstAllowedBankingAdminTab(flags);
    if (first) return <Navigate to={`${BANKING_ADMIN_PATH}/${first.segment}`} replace />;
    return <Alert severity="info">This isn&apos;t available for your role.</Alert>;
  }
  return <>{children}</>;
}
