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

import { useState } from "react";
import { Alert, Box, Button, Typography } from "@wso2/oxygen-ui";
import { BellRing, Send } from "@wso2/oxygen-ui-icons-react";
import { isacErrorMessage } from "../lib/isacError";
import { AdminCard, ConfirmDialog } from "./AdminParts";
import { useRunStageAlerts, useSendStageAlertTest, useStageAlertsStatus } from "./useIsacAdmin";

function Flag({ label, on, onText = "on", offText = "off" }: { label: string; on: boolean; onText?: string; offText?: string }) {
  return (
    <Typography component="span" variant="body2" sx={{ mr: 2 }}>
      {label}:{" "}
      <Box component="strong" sx={{ color: on ? "success.main" : "text.secondary" }}>
        {on ? onText : offText}
      </Box>
    </Typography>
  );
}

/** Followers are emailed when a company they follow moves up the funnel. The switches are ISAC settings; this proves the connection. */
export default function StageAlertsCard() {
  const status = useStageAlertsStatus();
  const test = useSendStageAlertTest();
  const runNow = useRunStageAlerts();
  const [confirming, setConfirming] = useState(false);
  const s = status.data;
  const counts = s ? Object.entries(s.counts) : [];
  const busy = test.isPending || runNow.isPending;
  const r = runNow.data;

  return (
    <AdminCard
      title="Account-follow stage alerts"
      description={
        <>
          After the daily score refresh, followers of a company whose funnel stage moved up are emailed once per move. Roll out with dry
          run on, then an allowlist of your own address, then everyone (ISAC's STAGE_ALERTS_* and EMAIL_SERVICE_* settings).
        </>
      }
      actions={
        <>
          <Button variant="outlined" startIcon={<Send size={16} />} disabled={busy || !s?.email_configured} onClick={() => test.mutate()}>
            {test.isPending ? "Sending…" : "Send me a test email"}
          </Button>
          <Button variant="contained" startIcon={<BellRing size={16} />} disabled={busy || !s} onClick={() => setConfirming(true)}>
            {runNow.isPending ? "Running…" : "Run alerts now"}
          </Button>
        </>
      }
    >
      {s && (
        <Box sx={{ mt: 1.25 }}>
          <Flag label="Enabled" on={s.enabled} />
          <Flag label="Dry run" on={s.dry_run} />
          <Flag label="Email service" on={s.email_configured} onText="configured" offText="not configured" />
          <Typography component="span" variant="body2" sx={{ mr: 2 }}>
            Sender: <strong>{s.sender ?? "—"}</strong>
          </Typography>
          <Typography component="span" variant="body2" sx={{ mr: 2 }}>
            Allowlist: <strong>{s.allowlist.length ? `${s.allowlist.length} address${s.allowlist.length === 1 ? "" : "es"}` : "everyone"}</strong>
          </Typography>
          <Typography component="span" variant="body2">
            Last 30 days: <strong>{counts.length ? counts.map(([k, v]) => `${v} ${k}`).join(" · ") : "nothing sent"}</strong>
          </Typography>
        </Box>
      )}
      {status.isError && !s && (
        <Alert severity="error" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={() => void status.refetch()}>Retry</Button>}>
          Couldn't read the alert settings. {isacErrorMessage(status.error)}
        </Alert>
      )}
      {test.isSuccess && (
        <Alert severity="info" sx={{ mt: 2 }} onClose={() => test.reset()}>
          Test email sent. Check your inbox, and that the WSO2 logo in the header loads.
        </Alert>
      )}
      {test.isError && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => test.reset()}>
          The test email failed. {isacErrorMessage(test.error)}
        </Alert>
      )}
      {r && (
        <Alert severity="info" sx={{ mt: 2 }} onClose={() => runNow.reset()}>
          Checked {r.pairs} pending move{r.pairs === 1 ? "" : "s"}: {r.sent} sent, {r.dry_run} dry run, {r.skipped} skipped, {r.failed} failed
          {r.dry_run_mode ? ". Dry-run mode is on, so nothing was emailed." : "."}
        </Alert>
      )}
      {runNow.isError && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => runNow.reset()}>
          The alert run failed. {isacErrorMessage(runNow.error)}
        </Alert>
      )}

      <ConfirmDialog
        open={confirming}
        title="Run stage alerts now?"
        confirmLabel="Run alerts"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          runNow.mutate();
        }}
      >
        {s?.dry_run
          ? "Dry run is on, so pending moves are checked and recorded but nobody is emailed."
          : `Followers of every company with a pending move up are emailed now${s?.allowlist.length ? ", limited to the allowlist" : ""}. Each move is emailed only once.`}
      </ConfirmDialog>
    </AdminCard>
  );
}
