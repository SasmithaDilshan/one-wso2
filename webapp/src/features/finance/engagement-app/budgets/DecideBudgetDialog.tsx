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

import { useState, type JSX } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@wso2/oxygen-ui";
import { useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import { describeError } from "@api/errors";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { dialogPaperSx } from "@components/confirmation-dialog/dialogPaperSx";
import { useDecideBudgetApproval } from "../api/budgetApi";
import type { BudgetApprovalItem } from "../api/engagementTypes";
import { useEngagementBasis } from "../api/engagementBasis";
import { eaError } from "../api/engagementHttp";
import { EA_SCOPE_SX } from "../components/eaStyles";
import { FactsGrid } from "../components/Facts";
import { PersonTwo } from "../components/PersonChip";
import { usePeopleFaces } from "../api/usePeopleFaces";
import { fmtRange } from "../model/format";
import ApprovalChip from "./ApprovalChip";
import BudgetAnswer from "./BudgetAnswer";

const REASON_MAX_LENGTH = 500;
const REJECT_NOTE = "Reject to stop it, with a reason for the person who added the allocation.";

/**
 * One popup for both approval stages. It shows the allocation's details, the budget with the answer first, and what each choice does. Approve acts at once.
 * Reject asks for a reason in the same dialog first, with Back, so one mis-click cannot send a rejection. Any one owner (or special approver) decides, once, and
 * a rejection is final. The server works out the figures when it records the decision. A 409 (decided already, or the allocation changed) shows the server's
 * message and refreshes the list. For an allocation the person cannot decide, the popup is read-only.
 */
export default function DecideBudgetDialog({ item, onClose }: { readonly item: BudgetApprovalItem; readonly onClose: () => void }): JSX.Element {
  const decide = useDecideBudgetApproval();
  const notify = useNotifications();
  const queryClient = useQueryClient();
  const { key } = useEngagementBasis();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<unknown>();
  // The server said it was decided already or changed: nothing more can be sent for this row.
  const [stale, setStale] = useState(false);
  const special = item.stage === "LEADERSHIP";
  const faceOf = usePeopleFaces();
  const owners = (item.holderEmails ?? []).map((e) => faceOf(e).fullName ?? e);
  const b = item.breakdown;
  const nothingLeft = Boolean(b && (b.overBudget || b.incompleteFigures || b.leftUsd <= 0));
  const busy = decide.isPending;
  const message = error === undefined || error === null || error === "" ? "" : typeof error === "string" ? error : describeError(eaError(error));

  const send = (decision: "Approved" | "Rejected") => {
    if (decision === "Rejected" && !reason.trim()) return setError("Add a reason for the rejection.");
    setError(undefined);
    decide.mutate(
      { item, decision, reason: decision === "Rejected" ? reason : undefined },
      {
        // What the server did decides the message, not the figures loaded earlier.
        onSuccess: (outcome) => {
          notify.showSuccess(outcome === "Rejected" ? "Travel budget rejected" : outcome === "PendingLeadership" ? "Travel budget approved. A special approval is next" : "Travel budget approved");
          onClose();
        },
        onError: (e) => {
          setError(e);
          // 503: the figures are not complete yet and nothing changed, so the approver can try again. 403: the server's message says why.
          if (e instanceof HttpError && e.status === 409) {
            setStale(true);
            void queryClient.invalidateQueries({ queryKey: key("budgets", "approvals") });
          }
        },
      },
    );
  };

  const instruction = !b
    ? `Approve to record your decision. The travel request is created once every required approval is given. ${REJECT_NOTE}`
    : !special && nothingLeft
      ? `If you approve, a special approval is also needed before the travel request is created. ${REJECT_NOTE}`
      : `Approve to let the travel request be created. ${REJECT_NOTE}`;

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={() => (busy ? undefined : onClose())} sx={EA_SCOPE_SX} slotProps={{ paper: { sx: { ...dialogPaperSx, m: { xs: 1, sm: 4 } } } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        {special ? "Travel Budget Special Approval" : "Travel Budget Approval"}
        <Typography variant="body2" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
          {`${item.travellerName} to ${item.country || "the destination"}, ${fmtRange(item.startDate, item.endDate)}`}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <FactsGrid
            columns={3}
            facts={[
              { label: "Traveller", value: <PersonTwo name={item.travellerName} email={item.travellerEmail} sub={item.travellerEmail} /> },
              !special && owners.length > 0 && { label: "Budget Owner", value: owners.join(", ") },
              { label: "Allocation", value: `#${item.allocationId}` },
              { label: "Allocation Type", value: item.allocationType },
              { label: "Customer", value: item.customerName },
              { label: "Destination", value: item.country },
              { label: "Dates", value: fmtRange(item.startDate, item.endDate) },
              { label: "Allocated By", value: item.allocatorName },
              { label: "Job Number", value: item.jobNumber },
            ]}
          />
          {b ? (
            <>
              <BudgetAnswer budgetUsd={b.lineBudgetUsd} spentUsd={b.spentUsd} upcomingUsd={b.upcomingUsd} leftUsd={b.leftUsd} tripUsd={b.typicalCostUsd} nothingLeft={nothingLeft} />
              {b.note ? <Alert severity="info">{b.note}</Alert> : null}
              {b.incompleteFigures ? <Alert severity="warning">Some costs could not be converted, so this line is treated as over budget.</Alert> : null}
            </>
          ) : (
            <Alert severity="info">The line&apos;s figures could not be loaded. You can still decide.</Alert>
          )}
          {item.canDecide ? (
            <>
              <Typography variant="body2">{instruction}</Typography>
              {rejecting ? (
                <TextField
                  autoFocus
                  size="small"
                  fullWidth
                  required
                  multiline
                  minRows={2}
                  label="Reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError(undefined);
                  }}
                  slotProps={{ htmlInput: { maxLength: REASON_MAX_LENGTH } }}
                />
              ) : null}
            </>
          ) : (
            <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
              <ApprovalChip status={item.approval.status} />
              <Typography variant="body2" color="text.secondary">
                {item.approval.status === "Rejected" ? item.approval.reason : item.approval.decidedBy}
              </Typography>
            </Box>
          )}
          {message ? <Alert severity="error">{message}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: "nowrap" }}>
        {!item.canDecide ? (
          <>
            <Box sx={{ flex: 1 }} />
            <Button size="small" variant="contained" onClick={onClose}>
              Close
            </Button>
          </>
        ) : rejecting ? (
          <>
            <Button
              size="small"
              disabled={busy}
              onClick={() => {
                setRejecting(false);
                setError(undefined);
              }}
            >
              Back
            </Button>
            <Box sx={{ flex: 1 }} />
            <Button size="small" variant="contained" color="error" disabled={busy || stale} onClick={() => send("Rejected")}>
              {busy ? "Rejecting…" : "Confirm Rejection"}
            </Button>
          </>
        ) : (
          <>
            <Button size="small" onClick={onClose} disabled={busy}>
              {stale ? "Close" : "Cancel"}
            </Button>
            <Box sx={{ flex: 1 }} />
            <Button size="small" variant="outlined" color="error" disabled={busy || stale} onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <Button size="small" variant="contained" disabled={busy || stale} onClick={() => send("Approved")}>
              {busy ? "Approving…" : "Approve"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
