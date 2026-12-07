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

import { Navigate, Outlet } from "react-router";
import { Box } from "@wso2/oxygen-ui";
import PerspectiveHeader from "@components/perspective-header/PerspectiveHeader";
import RoutedTabs from "@components/routed-tabs/RoutedTabs";
import {
  BANKING_ADMIN_PATH,
  BANKING_ADMIN_TABS,
  canSeeBankingAdminTab,
  firstAllowedBankingAdminTab,
} from "../bankingAdminTabs";
import { useBankingAdminFlags } from "../useBankingAdminFlags";

// The frame every Banking admin tab shares: the header and the tab bar, with
// an <Outlet /> for whichever tab the URL names — same shape as the
// employee-facing BankingPage. BankingAdminRoute has already confirmed the
// caller holds one of the roles this section is for by the time this renders;
// the filter below is the finer question of WHICH tabs that particular caller
// may see — for a read-only report viewer, just Report.
export default function BankingAdminPage() {
  const flags = useBankingAdminFlags();
  const visible = BANKING_ADMIN_TABS.filter((t) => canSeeBankingAdminTab(t.gateId, flags));

  // A read-only report viewer can act on nothing, so they are not told they
  // can: the admins' wording is kept for the admins, who reach the approve,
  // reject, file-on-behalf and threshold controls that it describes.
  const isAdmin = flags.isPeopleOperationsAdmin || flags.isFinanceAdmin;

  return (
    <Box>
      <PerspectiveHeader
        title="Banking"
        subtitle={
          isAdmin
            ? "Review and act on employee bank account changes."
            : "View employee bank account changes."
        }
      />
      <RoutedTabs basePath={BANKING_ADMIN_PATH} tabs={visible} ariaLabel="Banking admin sections" />
      <Outlet />
    </Box>
  );
}

/** `/banking/admin` itself has nothing to show — send the caller to the first tab they may open. */
export function BankingAdminIndex() {
  const flags = useBankingAdminFlags();
  const first = firstAllowedBankingAdminTab(flags);
  // BankingAdminRoute already required isPeopleOperationsAdmin ||
  // isFinanceAdmin || isReportViewer to reach here, and every one of those
  // three allows at least one tab — `first` is only undefined for the
  // instant before that same privileges fetch (already in flight for the
  // route guard) has resolved here too.
  if (!first) return null;
  return <Navigate to={`${BANKING_ADMIN_PATH}/${first.segment}`} replace />;
}
