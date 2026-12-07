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
import { Box, Typography } from "@wso2/oxygen-ui";
import type { AllocationTypeDef } from "../api/engagementTypes";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { InformTravelTeam } from "./InformTravelTeam";
import { NO_LINE_NOTE } from "./budgetFormat";

/**
 * Under the Allocation Type field of the engagement form: the type's travel budget line, quietly, or that it has none with a way to tell the Travel Team.
 * Nothing before budget approval starts, and nothing when the server does not say. It never blocks saving the engagement.
 */
export default function AllocationTypeLine({ type }: { readonly type?: AllocationTypeDef }): JSX.Element | null {
  const { budgetsEnforcing } = useEngagementAccess();
  if (!budgetsEnforcing || !type || type.budgetLine === undefined) return null;
  if (type.budgetLine)
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
        {`Travel budget line: ${type.budgetLine.name}`}
      </Typography>
    );
  return (
    <Box sx={{ mt: 0.75, display: "grid", gap: 0.75 }}>
      <Typography variant="caption" color="text.secondary">
        {NO_LINE_NOTE}
      </Typography>
      <InformTravelTeam key={type.id} allocationTypeId={type.id} />
    </Box>
  );
}
