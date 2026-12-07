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
import { Link as RouterLink } from "react-router";
import { Alert, Button } from "@wso2/oxygen-ui";
import { useBudgetApprovals } from "../api/budgetApi";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { engagementPaths } from "../engagementPaths";

/** The Dashboard shortcut for an owner of a budget line: how many allocations wait for their budget decision, and a way to them. */
export default function BudgetApprovalNotice(): JSX.Element | null {
  const { budgetApprovals } = useEngagementAccess();
  const waiting = useBudgetApprovals({ limit: 1 }, budgetApprovals);
  const n = waiting.data?.total ?? 0;
  if (!budgetApprovals || n === 0) return null;
  return (
    <Alert
      severity="info"
      sx={{ mb: 2 }}
      action={
        <Button component={RouterLink} to={engagementPaths.approvals("travel-budgets")} size="small" color="inherit">
          Review
        </Button>
      }
    >
      {`${n} ${n === 1 ? "allocation is" : "allocations are"} in your budget approvals.`}
    </Alert>
  );
}
