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

import { useEffect, type ReactNode } from "react";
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
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@wso2/oxygen-ui";
import { SOURCE_LABEL } from "../leads/historyEvents";
import { isacErrorMessage } from "../lib/isacError";
import type { IsacRevealEstimate, IsacRevealResult } from "./companyTypes";
import { useRevealContacts, useRevealEstimate } from "./useCompanyActions";

type ChipColor = "success" | "warning" | "error" | "default";

const ESTIMATE_STATUS: Record<string, [string, ChipColor]> = {
  ready: ["Ready", "success"],
  already_revealed: ["Already revealed", "default"],
  opted_out: ["Opted out", "error"],
  no_provider: ["No provider", "warning"],
  over_limit: ["Over limit", "warning"],
};
const RESULT_STATUS: Record<string, [string, ChipColor]> = {
  revealed: ["Revealed", "success"],
  no_match: ["No match", "warning"],
  no_data: ["No data", "warning"],
  opted_out: ["Opted out", "error"],
  already_revealed: ["Already revealed", "default"],
  failed: ["Failed", "error"],
  skipped: ["Skipped", "default"],
};
const statusChip = (map: Record<string, [string, ChipColor]>, status: string) => {
  const [label, color] = map[status] ?? [status.replace(/_/g, " "), "default"];
  return <Chip size="small" variant="outlined" color={color} label={label} />;
};
const provider = (p: string | null) => (p ? (SOURCE_LABEL[p] ?? p) : "—");
const expects = (e: IsacRevealEstimate["items"][number]["expect"]) =>
  [e.email && "Email", e.direct_phone && "Direct", e.mobile_phone && "Mobile"].filter(Boolean).join(" · ") || "—";

// Estimate on open, so the exact credit cost is shown before anything is spent; only
// the contacts the estimate marks ready are revealed, and only on confirmation.
export default function RevealContactsDialog({
  open,
  companyId,
  contactIds,
  onEstimate,
  onRevealed,
  onClose,
}: {
  open: boolean;
  /** The contacts' company, or companies when they span several. */
  companyId: number | number[];
  contactIds: number[];
  /** Lets the panel adopt ISAC's per-run cap. */
  onEstimate: (estimate: IsacRevealEstimate) => void;
  onRevealed?: (result: IsacRevealResult) => void;
  onClose: (revealed: boolean) => void;
}) {
  const estimate = useRevealEstimate();
  const reveal = useRevealContacts(companyId);
  const { mutate: runEstimate, reset: resetEstimate } = estimate;
  const { reset: resetReveal } = reveal;

  // The ids are read once, when the dialog opens.
  useEffect(() => {
    if (!open) return;
    resetReveal();
    runEstimate(contactIds, { onSuccess: onEstimate });
    return () => resetEstimate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const est = estimate.data;
  const ready = est?.items.filter((i) => i.status === "ready") ?? [];
  const names = new Map(est?.items.map((i) => [i.contact_id, i.name]) ?? []);
  const result = reveal.data;
  const zoomInfoLeft = (result ? result.credits.zoominfo_remaining : est?.credits.zoominfo_remaining) ?? null;
  const close = () => onClose(Boolean(result));

  return (
    <Dialog open={open} onClose={reveal.isPending ? undefined : close} maxWidth="md" fullWidth>
      <DialogTitle>{result ? "Reveal complete" : `Reveal ${contactIds.length} contact${contactIds.length === 1 ? "" : "s"}`}</DialogTitle>
      <DialogContent dividers>
        {estimate.isPending ? (
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", py: 2 }}>
            <CircularProgress size={16} />
            <Typography variant="body2" color="text.secondary">
              Working out what this would cost…
            </Typography>
          </Stack>
        ) : estimate.isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => runEstimate(contactIds, { onSuccess: onEstimate })}>
                Retry
              </Button>
            }
          >
            Couldn't estimate the cost. {isacErrorMessage(estimate.error)}
          </Alert>
        ) : result ? (
          <Stack spacing={1.5}>
            <Typography variant="body2">
              <strong>{result.revealed}</strong> of {ready.length} revealed · credits used: <strong>{result.total_credits_used}</strong>
              {zoomInfoLeft != null && ` · ZoomInfo credits left: ${zoomInfoLeft.toLocaleString()}`}
            </Typography>
            <SimpleTable
              label="Reveal results"
              headers={["Contact", "Provider", "Outcome", "Credits", "Details"]}
              rows={result.results.map((r) => [
                names.get(r.contact_id) ?? `Contact #${r.contact_id}`,
                provider(r.provider),
                statusChip(RESULT_STATUS, r.status),
                r.credits_used,
                r.message || [r.contact?.email, r.contact?.phone, r.contact?.mobile_phone].filter(Boolean).join(" · ") || "—",
              ])}
            />
          </Stack>
        ) : est ? (
          <Stack spacing={1.5}>
            <SimpleTable
              label="Reveal estimate"
              headers={["Contact", "Provider", "Expect", "Credits", "Status"]}
              rows={est.items.map((i) => [
                <Box key="n" sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
                  {i.name}
                  {i.do_not_call && <Chip size="small" color="error" variant="outlined" label="Do not call" />}
                </Box>,
                provider(i.provider),
                expects(i.expect),
                i.credits,
                statusChip(ESTIMATE_STATUS, i.status),
              ])}
            />
            <Typography variant="body2">
              Total: <strong>{est.total_credits}</strong> credit{est.total_credits === 1 ? "" : "s"}
              {Object.keys(est.by_provider).length > 0 &&
                ` (${Object.entries(est.by_provider)
                  .filter(([, n]) => n > 0)
                  .map(([p, n]) => `${provider(p)} ${n}`)
                  .join(" · ")})`}
              {zoomInfoLeft != null && ` · ZoomInfo credits left: ${zoomInfoLeft.toLocaleString()}`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Apollo returns an email and sometimes a phone; mobile numbers come from ZoomInfo.
            </Typography>
            {est.warnings.map((w) => (
              <Alert key={w} severity="warning">
                {w}
              </Alert>
            ))}
            {reveal.isError && (
              <Alert severity="error">
                Couldn't confirm the reveal result. Check the refreshed contacts before retrying. {isacErrorMessage(reveal.error)}
              </Alert>
            )}
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions>
        {result ? (
          <Button variant="contained" onClick={close}>
            Close
          </Button>
        ) : (
          <>
            <Button onClick={close} disabled={reveal.isPending}>
              Cancel
            </Button>
            <Button
              variant="contained"
              disabled={!est || ready.length === 0 || reveal.isPending}
              onClick={() => {
                const ids = ready.map((i) => i.contact_id);
                if (onRevealed) reveal.mutate(ids, { onSuccess: onRevealed });
                else reveal.mutate(ids);
              }}
            >
              {reveal.isPending
                ? "Revealing…"
                : `Reveal ${ready.length} contact${ready.length === 1 ? "" : "s"} (${est?.total_credits ?? 0} credit${est?.total_credits === 1 ? "" : "s"})`}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

function SimpleTable({ label, headers, rows }: { label: string; headers: string[]; rows: ReactNode[][] }) {
  return (
    <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
      <Table size="small" aria-label={label}>
        <TableHead>
          <TableRow>
            {headers.map((h) => (
              <TableCell key={h} sx={{ fontWeight: 600 }}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>
              {r.map((cell, j) => (
                <TableCell key={j}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
