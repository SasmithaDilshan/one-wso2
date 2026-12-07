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
import { useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { RefreshCw, Repeat, RotateCcw } from "@wso2/oxygen-ui-icons-react";
import { isacErrorMessage } from "../lib/isacError";
import RelinkRow from "./RelinkRow";
import { formatWhen, looksDead, rowsOf, SYNC_SOURCES, syncType, type SyncSource } from "./syncFormat";
import {
  useActiveRuns,
  useResetSync,
  useSourceRun,
  useSourceState,
  useStartSourceSync,
} from "./useIngestion";

const GROUPS = [...new Set(SYNC_SOURCES.map((s) => s.group))];

export default function ManualSync({ isAdmin }: { isAdmin: boolean }) {
  const active = useActiveRuns().data ?? {};
  return (
    <Stack divider={<Divider />} spacing={1}>
      {GROUPS.map((group) => (
        <Box key={group}>
          <Typography variant="overline" color="text.secondary">
            {group}
          </Typography>
          {SYNC_SOURCES.filter((s) => s.group === group).map((s) => (
            <SourceRow key={s.source} source={s} activeRunId={active[syncType(s.source)] ?? null} isAdmin={isAdmin} />
          ))}
        </Box>
      ))}
      <Box>
        <Typography variant="overline" color="text.secondary">
          Tools
        </Typography>
        <RelinkRow activeRunId={active.company_relinker ?? null} isAdmin={isAdmin} />
      </Box>
    </Stack>
  );
}

// A row follows the live run ISAC reports for its source (started here, in another
// tab, by another admin or by the nightly cycle), else the last run started here.
function SourceRow({ source, activeRunId, isAdmin }: { source: SyncSource; activeRunId: string | null; isAdmin: boolean }) {
  const qc = useQueryClient();
  const [startedRunId, setStartedRunId] = useState<string | null>(null);
  const [confirmFull, setConfirmFull] = useState(false);
  const state = useSourceState(source.source);
  const start = useStartSourceSync();
  const reset = useResetSync();
  const runId = activeRunId ?? startedRunId;
  const run = useSourceRun(source.source, runId);

  const status = run.data?.status;
  const live = runId !== null && (run.isPending || status === "running" || status === "interrupted");
  const busy = start.isPending || live;
  const dead = run.data ? looksDead(run.data) : false;

  const begin = (full: boolean) =>
    start.mutate(
      { source: source.source, full },
      {
        onSuccess: (id) => {
          setStartedRunId(id);
          setConfirmFull(false);
        },
        // A 409 means a run is already going; pick it up.
        onError: () => void qc.invalidateQueries({ queryKey: ["isac", "ingestion", "active"] }),
      },
    );

  const last = state.data?.last_sync_at || state.data?.last_sync;
  const rows = run.data ? rowsOf(run.data) : null;

  return (
    <Box sx={{ py: 0.75 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
        <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 120 }}>
          {source.label}
        </Typography>
        <Box sx={{ flex: 1, minWidth: 140 }}>
          {live ? (
            <Chip size="small" variant="outlined" color="warning" label="Syncing…" />
          ) : last ? (
            <Chip size="small" variant="outlined" color="success" label={`Last synced ${formatWhen(last)}`} />
          ) : state.isError ? (
            <Tooltip title={isacErrorMessage(state.error)}>
              <Chip
                size="small"
                variant="outlined"
                color="error"
                label={state.isFetching ? "Retrying…" : "Couldn't load the last sync · Retry"}
                onClick={state.isFetching ? undefined : () => void state.refetch()}
              />
            </Tooltip>
          ) : state.isSuccess ? (
            <Chip size="small" variant="outlined" label="Never synced" />
          ) : null}
        </Box>
        <Button
          size="small"
          variant="outlined"
          startIcon={busy ? <CircularProgress size={12} color="inherit" /> : <RefreshCw size={14} />}
          disabled={busy}
          onClick={() => begin(false)}
          aria-label={`Sync ${source.group} ${source.label}`}
        >
          {start.isPending ? "Starting…" : live ? "Running…" : "Sync"}
        </Button>
        {source.full && isAdmin && (
          <Tooltip title="Re-pull every lead: the one-time backfill. Takes hours and runs in the background.">
            <span>
              <Button size="small" color="warning" startIcon={<Repeat size={14} />} disabled={busy} onClick={() => setConfirmFull(true)}>
                Full re-sync…
              </Button>
            </span>
          </Tooltip>
        )}
      </Stack>

      <Box sx={{ pl: { sm: 2 }, mt: 0.5 }}>
        {dead && isAdmin && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography variant="caption" color="warning.main">
              This run stopped reporting progress and is probably dead.
            </Typography>
            <Button
              size="small"
              color="warning"
              startIcon={<RotateCcw size={12} />}
              disabled={reset.isPending}
              onClick={() => reset.mutate(syncType(source.source))}
            >
              {reset.isPending ? "Clearing…" : "Clear stuck run"}
            </Button>
          </Stack>
        )}
        {(start.error || reset.error) && !confirmFull && (
          <Alert severity="error" sx={{ py: 0 }}>
            {isacErrorMessage(start.error ?? reset.error)}
          </Alert>
        )}
        {live && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <LinearProgress sx={{ flex: 1, height: 2 }} />
            {run.data?.rows_so_far != null && (
              <Typography variant="caption" color="text.secondary">
                {run.data.rows_so_far.toLocaleString()} {source.unit} so far
              </Typography>
            )}
          </Stack>
        )}
        {status === "interrupted" && (
          <Typography variant="caption" color="warning.main">
            {source.autoRetry
              ? "Interrupted by a restart. ISAC is retrying it…"
              : "Interrupted by a restart. ISAC will mark it failed; sync it again."}
          </Typography>
        )}
        {status === "done" && (
          <Typography variant="caption" color="success.main">
            Done
            {rows != null && ` · ${rows.toLocaleString()} ${source.unit}`}
            {!!run.data?.new && ` · ${run.data.new.toLocaleString()} new`}
            {!!run.data?.updated && ` · ${run.data.updated.toLocaleString()} updated`}
          </Typography>
        )}
        {status === "failed" && (
          <Typography variant="caption" color="error.main">
            Failed{run.data?.error && `: ${run.data.error}`}
          </Typography>
        )}
        {run.isError && !run.data && (
          <Typography variant="caption" color="error.main">
            Lost track of this run. {isacErrorMessage(run.error)}
          </Typography>
        )}
      </Box>

      {source.full && (
        <FullResyncDialog
          open={confirmFull}
          starting={start.isPending}
          error={confirmFull && start.error ? isacErrorMessage(start.error) : null}
          onConfirm={() => begin(true)}
          onCancel={() => setConfirmFull(false)}
        />
      )}
    </Box>
  );
}

function FullResyncDialog({
  open,
  starting,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  starting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onClose={starting ? undefined : onCancel} maxWidth="sm" fullWidth>
      <DialogTitle>Re-pull every Salesforce lead?</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography variant="body2">
            This streams <strong>every</strong> Salesforce lead through the current feed and re-resolves each one's
            source, region and company domain. Fields filled by enrichment (Apollo, ZoomInfo) are kept.
          </Typography>
          <Typography variant="body2">
            <strong>It takes hours</strong> and runs in the background. You can leave this page; the row picks the run up
            again when you come back.
          </Typography>
          <Typography variant="body2">
            If a restart interrupts it, ISAC resumes it automatically from the last saved page. Only if it fails after
            repeated restarts do you need to start it again, and it still continues from where it stopped. The nightly
            sync isn't affected.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={starting}>
          Cancel
        </Button>
        <Button variant="contained" color="warning" onClick={onConfirm} disabled={starting}>
          {starting ? "Starting…" : "Start full re-sync"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
