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

import type { JSX, ReactNode } from "react";
import { Box, Typography } from "@wso2/oxygen-ui";
import type { Allocation } from "../api/engagementTypes";
import { usePeopleFaces } from "../api/usePeopleFaces";
import EaDialog from "../components/EaDialog";
import { fmtDate } from "../model/format";

type Held = NonNullable<Allocation["budget"]>;

const TITLE = "Travel Budget Details";

/** What the state means for the person who added the allocation, in plain sentences. */
function story(b: Held): ReactNode {
  switch (b.state) {
    case "PendingApproval":
      return "This allocation is waiting for the budget owner to approve the travel budget. The travel request is created once the budget is approved.";
    case "PendingLeadership":
      return "The budget line has nothing left, so this allocation is waiting for a special approval. The travel request is created once it is given.";
    case "NoLine":
      return "This allocation is waiting for a travel budget line. The travel request is created once the allocation type has a line and the budget is approved.";
    case "Approved":
      return "The travel budget is approved. The travel request is being created.";
    case "Preparing":
      return "The travel request is being prepared.";
    case "Rejected":
      return `Unfortunately, ${b.stage === "special" ? "the special approver" : "the budget owner"} has not approved the travel budget for this allocation.`;
  }
}

/** The full story of an allocation's budget state: the sentence, the reason and next steps for a rejection. */
export default function BudgetDetailsDialog({ allocation: a, budget: b, onClose }: { readonly allocation: Allocation; readonly budget: Held; readonly onClose: () => void }): JSX.Element {
  const faceOf = usePeopleFaces();
  // The person's name from the directory, the email only when no name is known.
  const decider = b.decidedBy ? (faceOf(b.decidedBy).fullName ?? b.decidedBy) : undefined;
  const rejected = b.state === "Rejected";
  const decision = [decider ? `Decided by ${decider}` : undefined, b.decidedAt ? `${decider ? "on" : "Decided on"} ${fmtDate(b.decidedAt)}` : undefined].filter(Boolean).join(" ");
  return (
    <EaDialog title={TITLE} subtitle={`${a.consultant.name || a.consultant.email}, ${fmtDate(a.start)} to ${fmtDate(a.end)}`} onClose={onClose}>
      <Box sx={{ display: "grid", gap: 2 }}>
        <Typography sx={{ fontSize: 14 }}>{story(b)}</Typography>
        {b.line ? (
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            Budget line: <strong>{b.line.name}</strong>
          </Typography>
        ) : null}
        {rejected && b.reason ? (
          <Box component="blockquote" sx={{ m: 0, pl: 1.5, py: 0.25, borderLeft: 3, borderColor: "divider", fontSize: 14, fontStyle: "italic", overflowWrap: "anywhere" }}>
            {b.reason}
          </Box>
        ) : null}
        {rejected && decision ? <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>{decision}</Typography> : null}
        {rejected ? (
          <Box>
            <Typography component="h3" sx={{ fontSize: 13.5, fontWeight: 600, mb: 0.5 }}>
              What you can do
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 13.5, "& li": { mb: 0.5 } }}>
              <li>No travel request has been created for this allocation.</li>
              {decider ? <li>{`Talk to ${decider} about the reason.`}</li> : null}
              <li>If the trip is still needed, add the person to the engagement again. That starts a new request for approval.</li>
            </Box>
          </Box>
        ) : null}
      </Box>
    </EaDialog>
  );
}
