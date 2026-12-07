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
import { Alert, Box, Button, LinearProgress, Typography } from "@wso2/oxygen-ui";
import { WandSparkles } from "@wso2/oxygen-ui-icons-react";
import { HttpError } from "@api/http";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { isacErrorMessage } from "../lib/isacError";
import { AdminCard } from "./AdminParts";
import { useLeadBackfillRun, useRunningFlag, useStartLeadBackfill } from "./useIsacAdmin";

/** Resolves Salesforce leads and contacts into ISAC's canonical leads. Idempotent: it only fills gaps. */
export default function LeadBackfillCard() {
  const flag = useRunningFlag("lead-backfill", urls.leadBackfillRunning);
  const start = useStartLeadBackfill();
  const [runId, setRunId] = useState<string | null>(null);
  const run = useLeadBackfillRun(runId);
  const [info, setInfo] = useState<string | null>(null);

  const status = runId !== null ? (run.data?.status ?? "running") : null;
  const elsewhere = runId === null && !!flag.data?.running;
  const busy = start.isPending || status === "running" || elsewhere;

  const begin = () => {
    setInfo(null);
    setRunId(null);
    start.mutate(undefined, {
      onSuccess: (r) => setRunId(r.run_id),
      onError: (e) => {
        // A run already going (409) is watched rather than reported as a failure.
        if (e instanceof HttpError && e.status === 409) {
          start.reset();
          setInfo("A lead backfill is already in progress. Watching it.");
          void flag.refetch();
        }
      },
    });
  };

  const r = run.data;
  const attached = r?.attach_linked ? Object.entries(r.attach_linked).map(([k, v]) => `${k}: ${v.toLocaleString()}`).join(" · ") : null;

  return (
    <AdminCard
      title="Canonical lead backfill"
      description={
        <>
          Resolves Salesforce leads and contacts into ISAC's canonical leads (deduplicated by email), fills the funnel and journey
          roll-up, and links enrichment, campaign, certification and Reo records to each person. Ongoing syncs keep it current; run it
          after a change to how leads are resolved. Safe to re-run: it only fills gaps.
        </>
      }
      actions={
        <Button variant="contained" startIcon={<WandSparkles size={16} />} disabled={busy} onClick={begin}>
          {busy ? "Running…" : "Run backfill"}
        </Button>
      }
    >
      {(status === "running" || elsewhere) && !run.error && (
        <Box sx={{ mt: 2 }} role="status">
          <LinearProgress aria-label="Lead backfill progress" />
          <Typography variant="caption" color="text.secondary">
            {elsewhere ? "A backfill started elsewhere is running." : "Resolving leads…"} This can take a few minutes; you can leave this page.
          </Typography>
        </Box>
      )}
      {info && (
        <Alert severity="info" sx={{ mt: 2 }} onClose={() => setInfo(null)}>
          {info}
        </Alert>
      )}
      {start.isError && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => start.reset()}>
          Couldn't start the backfill. {isacErrorMessage(start.error)}
        </Alert>
      )}
      {run.error && status === "running" && (
        <Alert
          severity="warning"
          sx={{ mt: 2 }}
          action={
            <Button color="inherit" size="small" disabled={run.isFetching} onClick={() => void run.refetch()}>
              Retry
            </Button>
          }
        >
          The backfill is running, but its progress couldn't be read. {isacErrorMessage(run.error)}
        </Alert>
      )}
      {r?.status === "done" && (
        <Alert severity="success" sx={{ mt: 2 }} onClose={() => setRunId(null)}>
          Linked {(r.sf_leads ?? 0).toLocaleString()} leads and {(r.contacts ?? 0).toLocaleString()} contacts to canonical people
          {r.skipped_no_email ? ` (${r.skipped_no_email.toLocaleString()} skipped, with no email)` : ""}.
          {attached && <Box component="span" sx={{ display: "block", mt: 0.5 }}>Records linked: {attached}.</Box>}
        </Alert>
      )}
      {r && r.status !== "running" && r.status !== "done" && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => setRunId(null)}>
          The backfill {r.status === "failed" ? "failed" : `ended (${r.status})`}. {r.error ?? ""}
        </Alert>
      )}
    </AdminCard>
  );
}
