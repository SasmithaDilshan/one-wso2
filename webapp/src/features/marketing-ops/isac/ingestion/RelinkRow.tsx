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
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { Eye, Link2, RotateCcw } from "@wso2/oxygen-ui-icons-react";
import { isacErrorMessage } from "../lib/isacError";
import type { RelinkRun } from "./ingestionTypes";
import { looksDead } from "./syncFormat";
import { useResetSync, useSourceRun, useStartRelink } from "./useIngestion";

const MAX_CONTESTED_SHOWN = 10;

// Merges duplicate companies, re-links orphan records, and gives domainless
// companies the domain their people's emails share. A domain claim is permanent,
// so applying the claims is admin-only and confirmed; the preview runs the rest
// and only reports what it would claim.
export default function RelinkRow({ activeRunId, isAdmin }: { activeRunId: string | null; isAdmin: boolean }) {
  const qc = useQueryClient();
  const [startedRunId, setStartedRunId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [showGroups, setShowGroups] = useState(false);
  const start = useStartRelink();
  const reset = useResetSync();
  const runId = activeRunId ?? startedRunId;
  const run = useSourceRun<RelinkRun>("relink-companies", runId);

  const r = run.data;
  const live = runId !== null && (run.isPending || r?.status === "running" || r?.status === "interrupted");
  const busy = start.isPending || live;
  const heal = r?.domain_heal ?? null;
  const groups = heal?.contested_groups ? Object.entries(heal.contested_groups) : [];

  const begin = (dryRun: boolean) => {
    setShowGroups(false);
    start.mutate(dryRun, {
      onSuccess: (id) => {
        setStartedRunId(id);
        setConfirm(false);
      },
      onError: () => void qc.invalidateQueries({ queryKey: ["isac", "ingestion", "active"] }),
    });
  };

  const counts =
    r?.status === "done"
      ? [
          r.merge?.companies_merged ? `${r.merge.companies_merged.toLocaleString()} merged` : null,
          r.domain_merge?.companies_merged ? `${r.domain_merge.companies_merged.toLocaleString()} merged by domain` : null,
          r.total_linked != null ? `${r.total_linked.toLocaleString()} linked` : null,
          r.total_orphan ? `${r.total_orphan.toLocaleString()} still orphan` : null,
          heal && !heal.dry_run && heal.filled != null ? `${heal.filled.toLocaleString()} domains healed` : null,
          heal && !heal.dry_run && heal.contested ? `${heal.contested} contested, skipped` : null,
        ].filter((c): c is string => c !== null)
      : [];

  return (
    <Box sx={{ py: 0.75 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
        <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 120 }}>
          Re-link companies
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1, minWidth: 200 }}>
          Merge duplicates, re-match orphan records, and give domainless companies the domain their people's emails use.
        </Typography>
        <Tooltip title="Runs the re-link, but only reports what the domain heal would claim. No domain is claimed.">
          <span>
            <Button
              size="small"
              variant="outlined"
              startIcon={busy ? <CircularProgress size={12} color="inherit" /> : <Eye size={14} />}
              disabled={busy}
              onClick={() => begin(true)}
            >
              {start.isPending ? "Starting…" : live ? "Running…" : "Preview heal"}
            </Button>
          </span>
        </Tooltip>
        {isAdmin && (
          <Tooltip title="Makes the domain claims, permanently. Read the preview's contested count first.">
            <span>
              <Button size="small" variant="contained" color="secondary" startIcon={<Link2 size={14} />} disabled={busy} onClick={() => setConfirm(true)}>
                Re-link & heal domains
              </Button>
            </span>
          </Tooltip>
        )}
      </Stack>

      <Box sx={{ pl: { sm: 2 }, mt: 0.5 }}>
        {r && looksDead(r) && isAdmin && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography variant="caption" color="warning.main">
              This run stopped reporting progress and is probably dead.
            </Typography>
            <Button size="small" color="warning" startIcon={<RotateCcw size={12} />} disabled={reset.isPending} onClick={() => reset.mutate("company_relinker")}>
              {reset.isPending ? "Clearing…" : "Clear stuck run"}
            </Button>
          </Stack>
        )}
        {(start.error || reset.error) && !confirm && (
          <Alert severity="error" sx={{ py: 0 }}>
            {isacErrorMessage(start.error ?? reset.error)}
          </Alert>
        )}
        {live && <LinearProgress sx={{ height: 2 }} />}
        {r?.status === "interrupted" && (
          <Typography variant="caption" color="warning.main">
            Interrupted by a restart. ISAC will mark it failed; run it again.
          </Typography>
        )}
        {counts.length > 0 && (
          <Typography variant="caption" color="success.main">
            Done · {counts.join(" · ")}
          </Typography>
        )}
        {r?.status === "failed" && (
          <Typography variant="caption" color="error.main">
            Failed{r.error && `: ${r.error}`}
          </Typography>
        )}
        {r?.status === "done" && heal?.dry_run && (
          <Alert severity="info" sx={{ mt: 0.5 }}>
            <strong>Domain heal preview:</strong> {heal.fillable ?? 0} domainless{" "}
            {heal.fillable === 1 ? "company" : "companies"} would get a domain from their people's work emails
            {!!heal.contested && (
              <>
                {" "}
                · <strong>{heal.contested}</strong> contested (wanted by more than one company, skipped)
              </>
            )}
            {!!heal.ambiguous && ` · ${heal.ambiguous} ambiguous (no clear winner, skipped)`}.
            {groups.length > 0 && (
              <Button size="small" sx={{ ml: 1, py: 0 }} onClick={() => setShowGroups((v) => !v)}>
                {showGroups ? "Hide" : "Show"} contested groups
              </Button>
            )}
            <Collapse in={showGroups}>
              <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2 }}>
                {groups.slice(0, MAX_CONTESTED_SHOWN).map(([domain, ids]) => (
                  <li key={domain}>
                    <code>{domain}</code>: companies {ids.join(", ")}
                  </li>
                ))}
                {groups.length > MAX_CONTESTED_SHOWN && <li>…and {groups.length - MAX_CONTESTED_SHOWN} more</li>}
              </Box>
            </Collapse>
          </Alert>
        )}
        {heal?.error && (
          <Typography variant="caption" color="error.main">
            Domain heal: {heal.error}
          </Typography>
        )}
      </Box>

      <Dialog open={confirm} onClose={start.isPending ? undefined : () => setConfirm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Re-link companies and heal their domains?</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Typography variant="body2">
              Every domainless company gets the work email domain its linked people share. A domain claim is{" "}
              <strong>permanent</strong>: it becomes the company's identity, and all later matching uses it.
            </Typography>
            <Typography variant="body2">
              Domains wanted by more than one company are <strong>skipped</strong> and listed in the result. Run{" "}
              <em>Preview heal</em> first if you haven't, and read that count.
            </Typography>
            <Typography variant="body2">
              It also merges duplicates and re-links orphan records, as the nightly cycle does. It takes 10–20 minutes.
            </Typography>
            {confirm && start.error && <Alert severity="error">{isacErrorMessage(start.error)}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)} disabled={start.isPending}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={() => begin(false)} disabled={start.isPending}>
            {start.isPending ? "Starting…" : "Re-link & heal domains"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
