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

import { useState, type JSX } from "react";
import { Box, Button, Stack, Typography } from "@wso2/oxygen-ui";
import { BudgetStateChip } from "../budgets/ApprovalChip";
import BudgetDetailsDialog from "../budgets/BudgetDetailsDialog";
import type { Allocation } from "../api/engagementTypes";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { engagementPaths } from "../engagementPaths";
import JobLink from "../invoices/JobLink";

/** "09:00 – 11:00 (Asia/Colombo)" for an hourly allocation, else nothing. */
export function HourlyLabel({ allocation }: { allocation: Allocation }): JSX.Element | null {
  const h = allocation.hourly;
  return h ? <>{`${h.from} – ${h.to} (${h.timeZone})`}</> : null;
}

/**
 * The Travel column: the travel request it created (a link when the viewer may open it), Not Raised while it has not been, or Not Required. While the budget
 * decision holds the trip back, the cell always has one shape: the status chip with a small Details button, and the budget line under it. Details opens the
 * full story. No job number appears until the trip exists.
 */
export function TravelCell({ allocation, travelBase = engagementPaths.travelRequest }: { allocation: Allocation; travelBase?: (job: string) => string }): JSX.Element {
  const a = allocation;
  const { budgetsEnforcing } = useEngagementAccess();
  const [open, setOpen] = useState(false);
  if (a.travelRequired !== "Yes") return <Muted>Not Required</Muted>;
  const hasTrip = Boolean(a.travelRequest || a.travelRaised);
  // An approved budget with its trip is no hold. Approved with no job number yet is a neutral state.
  // Budget states and chips show only once budget approval has started.
  const budget = budgetsEnforcing ? a.budget : undefined;
  const held = budget && ((budget.state !== "Approved" && budget.state !== "Preparing") || !hasTrip) ? budget : undefined;
  const job = a.travelRequest ? <JobLink job={a.travelRequest} to={travelBase} /> : held ? null : a.travelRaised ? <>Yes</> : <Muted>Not Raised</Muted>;
  if (!held) return <>{job}</>;
  return (
    <Stack spacing={0.25} sx={{ alignItems: "flex-start", minWidth: 0, maxWidth: "100%" }} onClick={(e) => e.stopPropagation()}>
      {job}
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1, rowGap: 0.25 }}>
        <BudgetStateChip state={held.state} />
        <Button size="small" onClick={() => setOpen(true)} sx={{ p: 0, minWidth: 0, textTransform: "none", fontSize: 12.5 }}>
          Details
        </Button>
      </Box>
      {held.line ? (
        <Typography component="span" title={held.line.name} sx={{ fontSize: 12, color: "text.secondary", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {held.line.name}
        </Typography>
      ) : null}
      {open ? <BudgetDetailsDialog allocation={a} budget={held} onClose={() => setOpen(false)} /> : null}
    </Stack>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return (
    <Typography component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
      {children}
    </Typography>
  );
}
