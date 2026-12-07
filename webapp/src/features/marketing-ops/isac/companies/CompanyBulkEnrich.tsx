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

import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Typography } from "@wso2/oxygen-ui";
import { isacErrorMessage } from "../lib/isacError";
import type { IsacCompanyBulkRun } from "./companyTypes";
import { MAX_COMPANY_BULK } from "./useCompanyActions";

export function ConfirmCompanyBulkEnrich({
  open,
  count,
  starting,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  count: number;
  starting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const running = Math.min(count, MAX_COMPANY_BULK);
  return (
    <Dialog open={open} onClose={starting ? undefined : onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>
        Enrich {running.toLocaleString()} compan{running === 1 ? "y" : "ies"}?
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          Found values are written to <strong>empty fields only</strong>; existing values are never overwritten. This calls
          Apollo and AI and may use provider credits. A source used on a company in the last 30 days is skipped.
          {count > MAX_COMPANY_BULK ? ` Only the first ${MAX_COMPANY_BULK} of the ${count} selected will run.` : ""}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={starting}>
          Cancel
        </Button>
        <Button variant="contained" onClick={onConfirm} disabled={starting}>
          {starting ? "Starting…" : "Run enrichment"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function CompanyBulkProgress({
  run,
  error,
  retrying,
  onRetry,
  onDismiss,
}: {
  run: IsacCompanyBulkRun | undefined;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const done = run?.done ?? 0;
  const total = run?.total ?? 0;
  const status = run?.status ?? "running";
  // A failed poll of an unfinished run: say so, keep the last count, offer Retry.
  if (error && status === "running") {
    return (
      <Alert
        severity="warning"
        onClose={onDismiss}
        action={
          <Button color="inherit" size="small" disabled={retrying} onClick={onRetry}>
            Retry
          </Button>
        }
        sx={{ mb: 2 }}
      >
        The enrichment is running, but its progress couldn't be read
        {total > 0 ? ` (last seen ${done.toLocaleString()} of ${total.toLocaleString()})` : ""}. {isacErrorMessage(error)}
      </Alert>
    );
  }
  if (status === "running") {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        Enriching companies… {total > 0 ? `${done.toLocaleString()} of ${total.toLocaleString()}` : ""}
        <LinearProgress variant={total > 0 ? "determinate" : "indeterminate"} value={total > 0 ? (done / total) * 100 : 0} sx={{ mt: 1 }} />
      </Alert>
    );
  }
  return (
    <Alert severity={status === "failed" ? "error" : "success"} onClose={onDismiss} sx={{ mb: 2 }}>
      {status === "failed"
        ? `Bulk enrichment failed.${run?.error ? ` ${run.error}` : ""}`
        : `Enrichment finished: ${done.toLocaleString()} of ${total.toLocaleString()} companies processed.`}
    </Alert>
  );
}
