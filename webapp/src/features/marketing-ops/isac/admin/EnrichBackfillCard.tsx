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
  FormGroup,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { CircleStop, WandSparkles } from "@wso2/oxygen-ui-icons-react";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { clampCount } from "./adminFormat";
import { AdminCard, ConfirmDialog } from "./AdminParts";
import type { EnrichEntity } from "./adminTypes";
import { MAX_ENRICH_BATCH, useEnrichBackfill, useEnrichProgress, useRunningFlag } from "./useIsacAdmin";

/** Enriches the oldest not-yet-enriched records from Apollo and ZoomInfo, a batch at a time. Spends credits. */
export default function EnrichBackfillCard() {
  const [entity, setEntity] = useState<EnrichEntity>("leads");
  const [apollo, setApollo] = useState(true);
  const [zoominfo, setZoominfo] = useState(true);
  const [count, setCount] = useState(100);
  const [untilDone, setUntilDone] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const flag = useRunningFlag("enrich-backfill", urls.enrichBackfillRunning);
  const loop = useEnrichBackfill(() => void flag.refetch());
  const progress = useEnrichProgress(entity === "leads");

  const sources = [apollo && "apollo", zoominfo && "zoominfo"].filter((s): s is string => !!s);
  const size = clampCount(count, MAX_ENRICH_BATCH);
  const credits = size * sources.length;
  const elsewhere = !loop.running && !!flag.data?.running;
  const locked = loop.running || elsewhere;
  const run = loop.run;
  const overall = entity === "leads" ? progress.data : undefined;

  return (
    <AdminCard
      title="Enrich from Apollo and ZoomInfo"
      description={
        <>
          Enriches the oldest records created since 1 January 2026 that aren't yet enriched, a batch at a time. Records already
          enriched by every source picked are skipped, so each run picks up the next batch. Spends Apollo and ZoomInfo credits.
        </>
      }
    >
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} useFlexGap sx={{ mt: 2, flexWrap: "wrap", alignItems: { sm: "center" } }}>
        <TextField select size="small" label="Type" value={entity} disabled={locked} onChange={(e) => setEntity(e.target.value as EnrichEntity)} sx={{ minWidth: 140 }}>
          <MenuItem value="leads">Leads</MenuItem>
          <MenuItem value="accounts">Accounts</MenuItem>
        </TextField>
        <FormGroup row>
          <FormControlLabel label="Apollo" control={<Checkbox size="small" checked={apollo} disabled={locked} onChange={(e) => setApollo(e.target.checked)} />} />
          <FormControlLabel label="ZoomInfo" control={<Checkbox size="small" checked={zoominfo} disabled={locked} onChange={(e) => setZoominfo(e.target.checked)} />} />
        </FormGroup>
        <TextField
          type="number"
          size="small"
          label={untilDone ? "Batch size" : "How many"}
          value={count}
          disabled={locked}
          onChange={(e) => setCount(Number(e.target.value))}
          helperText={`Up to ${MAX_ENRICH_BATCH} · about ${credits.toLocaleString()} credits${untilDone ? " a batch" : ""}`}
          slotProps={{ htmlInput: { min: 1, max: MAX_ENRICH_BATCH } }}
          sx={{ width: 190 }}
        />
        <FormControlLabel
          label="Run until done"
          control={<Checkbox size="small" checked={untilDone} disabled={locked} onChange={(e) => setUntilDone(e.target.checked)} />}
        />
        <Button variant="contained" startIcon={<WandSparkles size={16} />} disabled={locked || sources.length === 0} onClick={() => setConfirming(true)}>
          {loop.running ? "Enriching…" : "Run enrichment"}
        </Button>
        {loop.running && (
          <Button variant="outlined" color="error" startIcon={<CircleStop size={16} />} onClick={() => void loop.stop()}>
            Stop
          </Button>
        )}
      </Stack>
      {sources.length === 0 && (
        <Typography variant="caption" color="error.main">
          Pick Apollo, ZoomInfo or both.
        </Typography>
      )}

      {overall && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
          Overall: {overall.enriched.toLocaleString()} enriched, {overall.pending.toLocaleString()} waiting
          {overall.enriched + overall.pending > 0 ? ` (${Math.round((overall.enriched / (overall.enriched + overall.pending)) * 100)}% done)` : ""}
        </Typography>
      )}
      {(loop.running || elsewhere) && (
        <Box sx={{ mt: 2 }} role="status">
          <LinearProgress
            aria-label="Enrichment progress"
            variant={run && (run.total ?? 0) > 0 ? "determinate" : "indeterminate"}
            value={run && run.total ? ((run.done ?? 0) / run.total) * 100 : 0}
          />
          <Typography variant="caption" color="text.secondary">
            {elsewhere
              ? "An enrichment run started elsewhere is in progress."
              : run && (run.total ?? 0) > 0
                ? `${untilDone ? `Batch ${loop.batches} · ` : ""}${run.done ?? 0} of ${run.total} (${run.ok ?? 0} enriched${run.ineligible ? `, ${run.ineligible} not eligible` : ""}${run.failed ? `, ${run.failed} failed` : ""})${untilDone ? ` · ${loop.tally.ok.toLocaleString()} enriched so far` : ""}`
                : "Starting…"}
          </Typography>
        </Box>
      )}
      {loop.info && (
        <Alert severity="info" sx={{ mt: 2 }} onClose={loop.dismiss}>
          {loop.info}
        </Alert>
      )}
      {loop.cancelError && (
        <Alert
          severity="warning"
          sx={{ mt: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => void loop.stop()}>
              Retry
            </Button>
          }
        >
          Couldn't cancel the batch in progress, so it may keep running and spending credits. No further batch will start. {loop.cancelError}
        </Alert>
      )}
      {loop.error && (
        <Alert severity="error" sx={{ mt: 2 }} onClose={loop.dismiss}>
          The enrichment stopped. {loop.error}
        </Alert>
      )}
      {!loop.running && loop.batches > 0 && !loop.error && (
        <Alert severity={run?.status === "failed" ? "error" : "success"} sx={{ mt: 2 }}>
          {run?.status === "failed"
            ? `Enrichment failed. ${run.error ?? ""}`
            : `Enriched ${loop.tally.ok.toLocaleString()} ${loop.entity ?? entity} in ${loop.batches} batch${loop.batches === 1 ? "" : "es"}${loop.tally.ineligible ? `, ${loop.tally.ineligible} not eligible (skipped from now on)` : ""}${loop.tally.failed ? `, ${loop.tally.failed} failed` : ""}.`}
        </Alert>
      )}

      <ConfirmDialog
        open={confirming}
        title={`Enrich ${untilDone ? "until done" : `${size.toLocaleString()} ${entity}`}?`}
        confirmLabel="Run enrichment"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void loop.start({ entity, sources, count: size, untilDone });
        }}
      >
        This uses up to about <strong>{credits.toLocaleString()} credits</strong>
        {untilDone ? " a batch, and keeps starting batches until nothing is left or you stop it" : ""}, from{" "}
        {sources.map((s) => (s === "apollo" ? "Apollo" : "ZoomInfo")).join(" and ")}.
      </ConfirmDialog>
    </AdminCard>
  );
}
