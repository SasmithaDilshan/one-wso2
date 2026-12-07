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
  Chip,
  CircularProgress,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { Clock, Play, RefreshCw, RotateCcw } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { isacErrorMessage } from "../lib/isacError";
import type { CycleStep, SyncCycle } from "./ingestionTypes";
import { formatElapsed, formatIst, formatWhen, isLeadStep, looksDead, parseUtcMs, rowsOf, stepState } from "./syncFormat";
import { useResetSync, useSaveSyncSchedule, useStartCycle, useSyncCycle, useSyncSchedule } from "./useIngestion";

const pad = (n: number) => String(n).padStart(2, "0");

export default function DailySync({ isAdmin }: { isAdmin: boolean }) {
  const cycle = useSyncCycle("full");
  const running = cycle.data?.status === "running" && !looksDead(cycle.data);

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography component="h2" variant="subtitle1" sx={{ mb: 1.5 }}>
        Daily sync
      </Typography>
      <ScheduleBar isAdmin={isAdmin} cycleRunning={running} />
      {cycle.isPending ? (
        <CircularProgress size={20} />
      ) : cycle.isError && cycle.data === undefined ? (
        <ErrorNotice onRetry={() => void cycle.refetch()} retrying={cycle.isFetching}>
          Couldn't load the last sync. {isacErrorMessage(cycle.error)}
        </ErrorNotice>
      ) : (
        <Stack spacing={2}>
          {cycle.data ? (
            <CycleSummary cycle={cycle.data} isAdmin={isAdmin} refreshing={cycle.isFetching} onRefresh={() => void cycle.refetch()} />
          ) : (
            <Alert severity="info">
              No scheduled sync has run yet. Run one now, or sync a single source under Manual sync.
            </Alert>
          )}
          <LeadSync fullCycle={cycle.data ?? null} isAdmin={isAdmin} />
        </Stack>
      )}
    </Paper>
  );
}

function ScheduleBar({ isAdmin, cycleRunning }: { isAdmin: boolean; cycleRunning: boolean }) {
  const schedule = useSyncSchedule();
  const start = useStartCycle("full");
  const save = useSaveSyncSchedule();
  const [draft, setDraft] = useState<{ time: string; enabled: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const s = schedule.data;
  const time = draft?.time ?? (s ? `${pad(s.hour)}:${pad(s.minute)}` : "");
  const enabled = draft?.enabled ?? s?.enabled ?? false;
  const error = start.error ?? save.error;

  const runNow = () => {
    setNotice(null);
    save.reset();
    start.mutate(undefined, { onSuccess: () => setNotice("Full sync started. Its progress appears below.") });
  };

  const saveSchedule = () => {
    const [hour, minute] = time.split(":").map(Number);
    setNotice(null);
    start.reset();
    save.mutate(
      { enabled, hour, minute },
      {
        onSuccess: (saved) => {
          setDraft(null);
          setNotice(saved.enabled ? `Daily sync set for ${pad(saved.hour)}:${pad(saved.minute)} IST.` : "Daily sync turned off.");
        },
      },
    );
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.5, justifyContent: "space-between" }}>
        {isAdmin && (
          <Tooltip title={cycleRunning ? "A sync cycle is already running." : ""}>
            <span>
              <Button
                variant="contained"
                size="small"
                startIcon={start.isPending ? <CircularProgress size={14} color="inherit" /> : <Play size={16} />}
                disabled={start.isPending || cycleRunning}
                onClick={runNow}
              >
                Run full sync now
              </Button>
            </span>
          </Tooltip>
        )}
        {!s && schedule.isError && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
            <Typography variant="body2" color="error.main">
              Couldn't load the daily schedule. {isacErrorMessage(schedule.error)}
            </Typography>
            <Button size="small" onClick={() => void schedule.refetch()} disabled={schedule.isFetching}>
              {schedule.isFetching ? "Retrying…" : "Retry"}
            </Button>
          </Stack>
        )}
        {s && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
            <Clock size={16} aria-hidden />
            {isAdmin ? (
              <>
                <TextField
                  type="time"
                  size="small"
                  label="Daily at (IST)"
                  value={time}
                  onChange={(e) => setDraft({ time: e.target.value, enabled })}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ width: 140 }}
                />
                <Switch
                  checked={enabled}
                  onChange={(e) => setDraft({ time, enabled: e.target.checked })}
                  slotProps={{ input: { "aria-label": "Run the daily sync" } }}
                />
                <Button size="small" onClick={saveSchedule} disabled={save.isPending || !draft || !time}>
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {s.enabled ? `Runs daily at ${pad(s.hour)}:${pad(s.minute)} IST` : "The daily sync is off"}
              </Typography>
            )}
            {s.enabled && s.next_run && !draft && (
              <Typography variant="body2" color="text.secondary">
                Next: {formatIst(s.next_run)} IST
              </Typography>
            )}
          </Stack>
        )}
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {isacErrorMessage(error)}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mt: 1 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
    </Box>
  );
}

function CycleSummary({
  cycle,
  isAdmin,
  refreshing,
  onRefresh,
}: {
  cycle: SyncCycle;
  isAdmin: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const reset = useResetSync();
  const stuck = looksDead(cycle);
  const running = cycle.status === "running" && !stuck;
  const failed = cycle.status === "failed" || cycle.status === "interrupted";
  const died = failed || stuck;
  const diedAt = died ? cycle.syncs.find((s) => s.outcome === "running")?.name : undefined;
  const elapsed = formatElapsed(cycle.elapsed_seconds);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {running && <CircularProgress size={14} />}
          <Typography variant="body2" color="text.secondary">
            {running ? "Started " : "Last run "}
            {formatWhen(cycle.started_at)}
          </Typography>
          <Chip size="small" variant="outlined" color={running ? "info" : "default"} label={running ? `${elapsed} so far` : elapsed} />
        </Stack>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Chip
            size="small"
            variant="outlined"
            color={died ? "error" : running ? "info" : cycle.failed > 0 ? "warning" : "success"}
            label={
              died
                ? `Didn't finish · ${cycle.ok}/${cycle.total} done`
                : running
                  ? `${cycle.ok}/${cycle.total} syncing…`
                  : `${cycle.ok}/${cycle.total} synced`
            }
          />
          {cycle.failed > 0 && <Chip size="small" variant="outlined" color="error" label={`${cycle.failed} failed`} />}
          <Tooltip title="Refresh">
            <IconButton size="small" onClick={onRefresh} disabled={refreshing} aria-label="Refresh the last sync">
              <RefreshCw size={16} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {died && (
        <Alert
          severity={failed ? "error" : "warning"}
          action={
            isAdmin && stuck ? (
              <Button
                color="inherit"
                size="small"
                startIcon={<RotateCcw size={14} />}
                disabled={reset.isPending}
                onClick={() => reset.mutate("scheduled_cycle")}
              >
                {reset.isPending ? "Clearing…" : "Clear stuck cycle"}
              </Button>
            ) : undefined
          }
        >
          {failed ? (
            <>
              This cycle didn't finish{diedAt && <>: it stopped during <strong>{diedAt}</strong></>}.
              {cycle.error && ` ${cycle.error}`} The steps after it didn't run; sync them under Manual sync.
            </>
          ) : (
            <>
              This cycle stopped reporting progress{diedAt && <> during <strong>{diedAt}</strong></>}, probably after a
              restart. ISAC marks it failed within a few minutes{isAdmin ? ", or you can clear it now" : ""}.
            </>
          )}
          {reset.error && ` ${isacErrorMessage(reset.error)}`}
        </Alert>
      )}

      <StepGrid steps={cycle.syncs.filter((s) => !isLeadStep(s.name))} cycleDied={died} />
    </Stack>
  );
}

// The lead steps, which can also run on their own. Shows whichever ran last: the
// full cycle's lead steps or the last lead-only run.
function LeadSync({ fullCycle, isAdmin }: { fullCycle: SyncCycle | null; isAdmin: boolean }) {
  const leadCycle = useSyncCycle("lead");
  const start = useStartCycle("lead");
  const lead = leadCycle.data ?? null;

  const leadStuck = lead ? looksDead(lead) : false;
  const leadRunning = lead?.status === "running" && !leadStuck;
  const leadDied = lead ? lead.status === "failed" || lead.status === "interrupted" || leadStuck : false;
  const fullRunning = fullCycle?.status === "running" && !looksDead(fullCycle);
  const fullDied = fullCycle ? fullCycle.status === "failed" || fullCycle.status === "interrupted" || looksDead(fullCycle) : false;

  const leadIsNewer = !!lead && (!fullCycle || (parseUtcMs(lead.started_at) ?? 0) > (parseUtcMs(fullCycle.started_at) ?? 0));
  const steps = leadIsNewer ? lead!.syncs : (fullCycle?.syncs.filter((s) => isLeadStep(s.name)) ?? []);
  const blocked = fullRunning
    ? "The full sync is running, and it includes the lead steps."
    : leadRunning
      ? "A lead sync is already running."
      : "";

  return (
    <Box component="section" aria-label="Lead sync" sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.75 }}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 1.25 }}>
        <Box>
          <Typography variant="subtitle2">Leads</Typography>
          <Typography variant="caption" color="text.secondary">
            SF leads → enrich new leads → push to Salesforce
          </Typography>
        </Box>
        {isAdmin && (
          <Tooltip title={blocked}>
            <span>
              <Button
                variant="outlined"
                size="small"
                startIcon={start.isPending || leadRunning ? <CircularProgress size={14} color="inherit" /> : <Play size={16} />}
                disabled={start.isPending || !!blocked}
                onClick={() => start.mutate()}
              >
                {leadRunning ? "Lead sync running…" : "Run lead sync now"}
              </Button>
            </span>
          </Tooltip>
        )}
      </Stack>

      {lead && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
          {leadRunning
            ? `Lead sync started ${formatWhen(lead.started_at)} · ${lead.ok}/${lead.total} done…`
            : `Last lead-only sync ${formatWhen(lead.started_at)} · ${lead.ok}/${lead.total} synced` +
              (lead.failed > 0 ? ` · ${lead.failed} failed` : "") +
              (leadDied ? " · didn't finish" : "")}
          {!leadIsNewer && fullCycle && " (the full sync ran since; its results are below)"}
        </Typography>
      )}

      {start.error && (
        <Alert severity="error" sx={{ mb: 1.25 }}>
          {isacErrorMessage(start.error)}
        </Alert>
      )}

      {leadCycle.isError && leadCycle.data === undefined && (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mb: 1.25 }} useFlexGap>
          <Typography variant="body2" color="error.main">
            Couldn't load the last lead-only sync. {isacErrorMessage(leadCycle.error)}
          </Typography>
          <Button size="small" onClick={() => void leadCycle.refetch()} disabled={leadCycle.isFetching}>
            {leadCycle.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </Stack>
      )}

      {steps.length > 0 ? (
        <StepGrid steps={steps} cycleDied={leadIsNewer ? leadDied : fullDied} />
      ) : (
        leadCycle.isSuccess && (
          <Typography variant="body2" color="text.secondary">
            No lead sync has run yet.
          </Typography>
        )
      )}
    </Box>
  );
}

function StepGrid({ steps, cycleDied }: { steps: CycleStep[]; cycleDied: boolean }) {
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1.5 }}>
      {steps.map((s) => (
        <StepCard key={s.name} step={s} cycleDied={cycleDied} />
      ))}
    </Box>
  );
}

function StepCard({ step, cycleDied }: { step: CycleStep; cycleDied: boolean }) {
  const { label, tone, muted } = stepState(step.outcome, cycleDied);
  const rows = rowsOf(step);
  const counts = [
    rows ? `${rows.toLocaleString()} rows` : null,
    step.new ? `${step.new.toLocaleString()} new` : null,
    step.updated ? `${step.updated.toLocaleString()} updated` : null,
    step.linked != null ? `${step.linked.toLocaleString()} linked` : null,
    step.still_orphan ? `${step.still_orphan.toLocaleString()} orphan` : null,
  ].filter((c): c is string => c !== null);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        opacity: muted ? 0.6 : 1,
        borderColor: tone === "default" || tone === "success" ? undefined : `${tone}.main`,
      }}
    >
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {step.name}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 600, color: tone === "default" ? "text.secondary" : `${tone}.main` }}>
        {label}
      </Typography>
      {tone === "info" && <LinearProgress sx={{ height: 2 }} />}
      {step.outcome === "skipped" && step.reason && (
        <Typography variant="caption" color="text.secondary">
          {step.reason}
        </Typography>
      )}
      {counts.length > 0 && (
        <Typography variant="caption" color="text.secondary">
          {counts.join(" · ")}
        </Typography>
      )}
      {step.elapsed_seconds != null && (
        <Typography variant="caption" color="text.secondary">
          {formatElapsed(step.elapsed_seconds)}
        </Typography>
      )}
      {step.error && (
        <Tooltip title={step.error}>
          <Typography variant="caption" color="error.main" noWrap>
            {step.error}
          </Typography>
        </Tooltip>
      )}
    </Paper>
  );
}
