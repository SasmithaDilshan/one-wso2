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
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { CircleStop, CloudUpload, Download, RefreshCw, Search } from "@wso2/oxygen-ui-icons-react";
import { HttpError } from "@api/http";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { saveBlob } from "../../events/lib/download";
import { formatDateTime } from "../lib/leadFormat";
import { isacErrorMessage } from "../lib/isacError";
import { clampCount, skippedText } from "./adminFormat";
import { AdminCard, ConfirmDialog, Stat } from "./AdminParts";
import type { LeadSyncReport, LeadSyncRun } from "./adminTypes";
import {
  RUNS_PER_PAGE,
  useLeadSyncApi,
  useLeadSyncCursor,
  useLeadSyncFailedTotal,
  useLeadSyncRuns,
  useRunningFlag,
  useWatchRun,
} from "./useIsacAdmin";

const MAX_BATCH = 5000;
const PREVIEW_LIMIT = 60000;

/** A 409 is another bulk sync or the nightly push holding the lock. */
const startError = (e: unknown) =>
  e instanceof HttpError && e.status === 409
    ? "A bulk sync or the nightly lead push is already running. Try again when it finishes."
    : `Couldn't start it. ${isacErrorMessage(e)}`;

/** Pushes enriched lead fields to Salesforce through CRM Upload, batch by batch, and reports how each batch landed. */
export default function LeadSyncCard() {
  const api = useLeadSyncApi();
  const { watch } = useWatchRun();
  const flag = useRunningFlag("lead-sync", urls.leadSyncBulkRunning);
  const cursor = useLeadSyncCursor();
  const failed = useLeadSyncFailedTotal();
  const [page, setPage] = useState(0);
  const runs = useLeadSyncRuns(page + 1);

  const [batchSize, setBatchSize] = useState(500);
  const [createdFrom, setCreatedFrom] = useState("");
  const [continueOn, setContinueOn] = useState(true);
  const [busy, setBusy] = useState<"preview" | "send" | "refresh" | null>(null);
  const [activeRun, setActiveRun] = useState<string | null>(null);
  // The date a preview ran with stays with its counts, whatever the field says now.
  const [preview, setPreview] = useState<{ run: LeadSyncRun; createdFrom: string } | null>(null);
  const [report, setReport] = useState<LeadSyncReport | null>(null);
  // A batch whose report couldn't be read, kept apart from the batch's own outcome.
  const [reportError, setReportError] = useState<{ runId: string; message: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const size = clampCount(batchSize, MAX_BATCH);
  const lastCursor = cursor.data ?? null;
  const startAfter = continueOn && lastCursor ? lastCursor : 0;
  const locked = busy !== null || !!flag.data?.running;

  const body = (extra: Record<string, unknown>) => ({ ...extra, ...(createdFrom && { created_from: createdFrom }) });

  const runPreview = async () => {
    setError(null);
    setInfo(null);
    setPreview(null);
    setBusy("preview");
    const from = createdFrom;
    try {
      const runId = await api.start(body({ dry_run: true, limit: PREVIEW_LIMIT }));
      const done = await watch<LeadSyncRun>(api.runUrl(runId));
      if (done) setPreview({ run: done, createdFrom: from });
    } catch (e) {
      setError(e instanceof HttpError && e.status === 409 ? startError(e) : `The preview failed. ${isacErrorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    setConfirming(false);
    setError(null);
    setInfo(null);
    setBusy("send");
    let runId: string;
    try {
      runId = await api.start(body({ limit: size, start_after_id: startAfter }));
    } catch (e) {
      setError(startError(e));
      setBusy(null);
      return;
    }
    setActiveRun(runId);
    try {
      const done = await watch<LeadSyncRun>(api.runUrl(runId));
      if (!done) return;
      if (done.status === "failed") setError(`The batch stopped with an error. ${done.error ?? ""}`);
      else if (done.status === "cancelled") setInfo("Batch stopped. Leads already handed over stay queued; the next batch continues from here.");
      else if (!done.counts?.queued && !done.counts?.failed) setInfo("Nothing left to send in this range. Untick “Continue after the last batch” for a retry pass.");
      else setInfo("Batch handed to CRM Upload. Salesforce results arrive gradually, about 100 leads every 5 minutes; use Refresh results.");
      await loadReport(runId);
    } catch (e) {
      setError(`The batch is running, but its progress couldn't be read. ${isacErrorMessage(e)}`);
    } finally {
      setActiveRun(null);
      setBusy(null);
      api.refreshLists();
    }
  };

  const stop = async () => {
    if (!activeRun) return;
    setInfo("Stopping after the current group of 100…");
    try {
      await api.cancel(activeRun);
    } catch (e) {
      setError(`Couldn't stop the batch. ${isacErrorMessage(e)}`);
    }
  };

  const refreshResults = async () => {
    if (!report) return;
    setError(null);
    setBusy("refresh");
    try {
      const r = await api.report(report.run.run_id, true);
      setReport(r);
      setInfo(r.salesforce.pending ? `${r.salesforce.pending.toLocaleString()} lead(s) still waiting in CRM Upload. Refresh again in a few minutes.` : "All results are in for this batch.");
      api.refreshLists();
    } catch (e) {
      setError(`Couldn't refresh the results. ${isacErrorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const download = async (url: string, fallback: string) => {
    try {
      const r = await api.download(url);
      saveBlob(r.blob, r.filename ?? fallback);
    } catch (e) {
      setError(`The download failed. ${isacErrorMessage(e)}`);
    }
  };

  const loadReport = async (runId: string) => {
    setReportError(null);
    try {
      setReport(await api.report(runId));
    } catch (e) {
      setReport(null);
      setReportError({ runId, message: isacErrorMessage(e) });
    }
  };

  const rows = runs.data?.items ?? [];

  return (
    <AdminCard
      title="Sync enriched leads to Salesforce"
      description={
        <>
          Sends the enriched fields of leads that have a Salesforce Lead Id, in batches, through CRM Upload. It updates existing
          Salesforce leads only, never creates them, and fills empty fields only, never replacing what's already in Salesforce. Leads
          already sent unchanged are skipped; failed ones are retried up to 3 times. CRM Upload writes about 100 leads every 5 minutes,
          so results arrive gradually. Preview first: it sends nothing.
        </>
      }
    >
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} useFlexGap sx={{ mt: 2, flexWrap: "wrap", alignItems: { sm: "flex-start" } }}>
        <TextField
          type="number"
          size="small"
          label="Batch size"
          value={batchSize}
          disabled={locked}
          onChange={(e) => setBatchSize(Number(e.target.value))}
          helperText={`Up to ${MAX_BATCH.toLocaleString()}`}
          slotProps={{ htmlInput: { min: 1, max: MAX_BATCH } }}
          sx={{ width: 140 }}
        />
        <TextField
          type="date"
          size="small"
          label="Created from (optional)"
          value={createdFrom}
          disabled={locked}
          onChange={(e) => setCreatedFrom(e.target.value)}
          helperText="Only leads created on or after"
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ width: 200 }}
        />
        <Button variant="outlined" startIcon={<Search size={16} />} disabled={locked} onClick={() => void runPreview()}>
          {busy === "preview" ? "Previewing…" : "Preview (dry run)"}
        </Button>
        <Button variant="contained" startIcon={<CloudUpload size={16} />} disabled={locked} onClick={() => setConfirming(true)}>
          {busy === "send" ? "Sending…" : `Send next ${size.toLocaleString()}`}
        </Button>
        {activeRun && (
          <Button variant="outlined" color="error" startIcon={<CircleStop size={16} />} onClick={() => void stop()}>
            Stop
          </Button>
        )}
      </Stack>
      <Box sx={{ mt: 1 }}>
        {lastCursor ? (
          <FormControlLabel
            control={<Checkbox size="small" checked={continueOn} disabled={locked} onChange={(e) => setContinueOn(e.target.checked)} />}
            label={
              <Typography variant="body2">
                Continue after the last batch (lead #{lastCursor.toLocaleString()}). Untick for a retry pass from the beginning.
              </Typography>
            }
          />
        ) : (
          <Typography variant="caption" color="text.secondary">
            No batches sent yet; the first starts from the beginning.
          </Typography>
        )}
      </Box>

      {flag.data?.running && busy === null && (
        <Alert severity="info" sx={{ mt: 2 }}>
          A bulk sync started elsewhere is running. This unlocks when it finishes.
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {info && (
        <Alert severity="info" sx={{ mt: 2 }} onClose={() => setInfo(null)}>
          {info}
        </Alert>
      )}
      {preview && (
        <Alert severity={preview.run.status === "done" ? "success" : "warning"} sx={{ mt: 2 }} onClose={() => setPreview(null)}>
          Preview{preview.createdFrom ? ` (created from ${preview.createdFrom})` : ""}: {(preview.run.counts?.would_send ?? 0).toLocaleString()} lead(s) would be
          sent, {(preview.run.counts?.scanned ?? 0).toLocaleString()} checked, skipped: {skippedText(preview.run.skipped_reasons)}. Nothing was sent.
        </Alert>
      )}
      {reportError && (
        <Alert
          severity="warning"
          sx={{ mt: 2 }}
          onClose={() => setReportError(null)}
          action={
            <Button color="inherit" size="small" onClick={() => void loadReport(reportError.runId)}>
              Retry
            </Button>
          }
        >
          Couldn't load the report for batch {reportError.runId.slice(0, 8)}. {reportError.message}
        </Alert>
      )}

      {report && (
        <Box sx={{ mt: 2.5, p: 2, borderRadius: 1, border: 1, borderColor: "divider" }} aria-label="Batch report">
          <Stack direction="row" spacing={1} useFlexGap sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Batch {report.run.run_id.slice(0, 8)} · {formatDateTime(report.run.started_at)}
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button size="small" startIcon={<RefreshCw size={14} />} disabled={busy !== null} onClick={() => void refreshResults()}>
                Refresh results
              </Button>
              {report.failed_total > 0 && (
                <Button
                  size="small"
                  startIcon={<Download size={14} />}
                  onClick={() =>
                    void download(urls.leadSyncBulkReport(report.run.run_id, new URLSearchParams({ format: "csv" })), `lead-sync-${report.run.run_id.slice(0, 8)}-failed.csv`)
                  }
                >
                  Failed (CSV)
                </Button>
              )}
            </Stack>
          </Stack>
          <Stack direction="row" spacing={3} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap" }}>
            <Stat label="sent" value={report.sent} />
            <Stat label="synced" value={report.salesforce.synced} color="success.main" />
            <Stat label="failed in Salesforce" value={report.salesforce.failed} color={report.salesforce.failed ? "error.main" : undefined} />
            <Stat label="pending" value={report.salesforce.pending} color={report.salesforce.pending ? "warning.main" : undefined} />
            <Stat label="not handed over" value={report.submit_failed} color={report.submit_failed ? "error.main" : undefined} />
          </Stack>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            Checked {(report.run.counts.scanned ?? 0).toLocaleString()}, skipped: {skippedText(report.run.skipped_reasons)}
            {report.run.cursor ? `. The next batch continues after lead #${report.run.cursor.toLocaleString()}` : ""}.
          </Typography>
          {report.top_errors.length > 0 && (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                Top errors
              </Typography>
              {report.top_errors.slice(0, 5).map((e) => (
                <Typography key={e.error} variant="body2" color="error.main" sx={{ wordBreak: "break-word" }}>
                  {e.count}× {e.error.length > 160 ? `${e.error.slice(0, 160)}…` : e.error}
                </Typography>
              ))}
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ mt: 2.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>
          Batches sent
        </Typography>
        {runs.isError && !runs.data ? (
          <Typography variant="body2" color="error.main" sx={{ mt: 1 }}>
            Couldn't load the batches. {isacErrorMessage(runs.error)}
          </Typography>
        ) : rows.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {runs.isPending ? "Loading…" : "No batches sent yet."}
          </Typography>
        ) : (
          <>
            <Table size="small" aria-label="Batches sent">
              <TableHead>
                <TableRow>
                  <TableCell>Started</TableCell>
                  <TableCell>By</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Sent</TableCell>
                  <TableCell align="right">Cursor</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.run_id} hover selected={report?.run.run_id === r.run_id}>
                    <TableCell>{formatDateTime(r.started_at)}</TableCell>
                    <TableCell>{r.started_by ?? "—"}</TableCell>
                    <TableCell>{r.status}</TableCell>
                    <TableCell align="right">{(r.counts.queued ?? 0).toLocaleString()}</TableCell>
                    <TableCell align="right">{r.cursor ?? "—"}</TableCell>
                    <TableCell align="right">
                      <Link component="button" variant="body2" onClick={() => void loadReport(r.run_id)}>
                        Report
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={runs.data?.total ?? rows.length}
              page={page}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={RUNS_PER_PAGE}
              rowsPerPageOptions={[RUNS_PER_PAGE]}
            />
          </>
        )}
      </Box>

      {failed.data !== undefined && (
        <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: "center" }}>
          <Typography variant="body2" color={failed.data ? "error.main" : "text.secondary"}>
            {failed.data ? `${failed.data.toLocaleString()} lead(s) currently failed across all batches.` : "No leads currently failed."}
          </Typography>
          {failed.data > 0 && (
            <Button size="small" startIcon={<Download size={14} />} onClick={() => void download(urls.leadSyncFailed(new URLSearchParams({ format: "csv" })), "lead-sync-failed.csv")}>
              All failed (CSV)
            </Button>
          )}
        </Stack>
      )}

      <ConfirmDialog
        open={confirming}
        title={`Send up to ${size.toLocaleString()} leads to Salesforce?`}
        confirmLabel="Send to Salesforce"
        onCancel={() => setConfirming(false)}
        onConfirm={() => void send()}
      >
        Enriched fields go to Salesforce through CRM Upload, filling empty fields on existing leads only.
        {startAfter ? ` It continues after lead #${startAfter.toLocaleString()}.` : " It starts from the beginning."}
        {createdFrom ? ` Only leads created on or after ${createdFrom}.` : ""}
      </ConfirmDialog>
    </AdminCard>
  );
}
