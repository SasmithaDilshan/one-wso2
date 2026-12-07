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

import { useState, type ReactNode } from "react";
import { Alert, Box, Button, Chip, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { ArchiveIcon, ArchiveRestoreIcon, CheckIcon, ChartColumnIcon, PencilIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { useAdminContentRow, useDeleteContent, useUpdateContent } from "../admin/useAdminContent";
import ContentEditorDialog from "../admin/ContentEditorDialog";
import { serverReason } from "../admin/serverReason";
import { verificationOf } from "../admin/verification";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { formatCount } from "../insights/insightsMath";
import { useContentPerformance } from "../insights/useInsights";
import { formatFlightDeckDay } from "../util/contentLook";
import ContentPerformanceDialog from "./ContentPerformanceDialog";

function Figure({ value, label }: { value: ReactNode; label: string }) {
  return (
    <Box>
      <Typography component="div" sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.1 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
    </Box>
  );
}

export default function ItemAdminBox({ item, onDeleted }: { item: FlightDeckContent; /** Called once it is deleted, so the screen showing it can stop offering it. */ onDeleted?: () => void }) {
  const row = useAdminContentRow(item.contentId, true);
  const perf = useContentPerformance(item.contentId, true);
  const update = useUpdateContent();
  const remove = useDeleteContent();
  const [now] = useState(() => Date.now());
  const [dialog, setDialog] = useState<"edit" | "performance" | null>(null);
  const [confirm, setConfirm] = useState<"retire" | "delete" | null>(null);
  const [notice, setNotice] = useState<{ text: string; severity: "success" | "error" } | null>(null);
  const [gone, setGone] = useState(false);

  const retired = row.data ? !row.data.isVisible : item.isVisible === false;
  const verification = verificationOf(row.data ? row.data.lastVerifiedOn : item.lastVerifiedOn, now);
  const busy = update.isPending || remove.isPending;
  const title = item.description?.trim() || "(No title)";

  const change = async (payload: Record<string, unknown>, success: string, failure: string) => {
    try {
      await update.mutateAsync({ contentId: item.contentId, payload });
      setNotice({ text: success, severity: "success" });
    } catch (error) {
      setNotice({ text: serverReason(error, failure), severity: "error" });
    } finally {
      setConfirm(null);
    }
  };

  const del = async () => {
    try {
      await remove.mutateAsync({ contentId: item.contentId });
      setGone(true);
      onDeleted?.();
      setNotice({ text: "Deleted. It is gone for good, and no longer in any list.", severity: "success" });
    } catch (error) {
      setNotice({ text: serverReason(error, "Couldn't delete it. Try again."), severity: "error" });
    } finally {
      setConfirm(null);
    }
  };

  return (
    <Box sx={{ p: 1.75, mb: 2.5, borderRadius: "12px", border: 1, borderColor: "divider", bgcolor: "action.hover" }} data-testid="item-admin-box">
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.6 }}>For admins</Typography>
      {notice && <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ my: 1 }}>{notice.text}</Alert>}
      {gone ? null : (
        <>
          <Stack direction="row" spacing={2.5} useFlexGap sx={{ my: 1, flexWrap: "wrap" }}>
            {retired ? (
              <Figure value="—" label="views, 30 days (not counted while retired)" />
            ) : perf.isPending ? (
              <Box aria-label="Loading its views" role="status"><Skeleton variant="text" width={48} height={26} /><Typography variant="caption" color="text.secondary">views, 30 days</Typography></Box>
            ) : perf.isError ? (
              <Box>
                <Typography component="div" sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.1 }}>—</Typography>
                <Typography variant="caption" color="text.secondary">Couldn&apos;t load its views. </Typography>
                <Button size="small" onClick={() => void perf.refetch()} sx={{ minWidth: 0, p: 0, textTransform: "none", verticalAlign: "baseline" }}>Try again</Button>
              </Box>
            ) : (
              <Figure value={formatCount(perf.data?.totalViews ?? 0)} label="views, 30 days" />
            )}
          </Stack>
          {verification.kind === "never" ? (
            <Chip size="small" color="error" variant="outlined" label="Never verified" sx={{ mt: 0.25 }} />
          ) : (
            <>
              <Typography variant="body2">Verified {formatFlightDeckDay(verification.verifiedOn)}{row.data?.lastVerifiedBy ? <> by <strong>{row.data.lastVerifiedBy}</strong></> : null}</Typography>
              <Chip size="small" sx={{ mt: 0.75 }} variant="outlined" color={verification.kind === "fresh" ? "success" : "error"} label={verification.kind === "fresh" ? `Next verification due ${formatFlightDeckDay(verification.dueOn)}` : `Verification overdue since ${formatFlightDeckDay(verification.dueOn)}`} />
            </>
          )}
          {row.isError && <Typography variant="caption" color="error" component="div" sx={{ mt: 0.75 }}>Couldn&apos;t load its admin details, so Edit isn&apos;t available. <Button size="small" onClick={() => void row.refetch()} sx={{ minWidth: 0, p: 0, textTransform: "none", verticalAlign: "baseline" }}>Try again</Button></Typography>}
          <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap" }}>
            <Button size="small" variant="outlined" startIcon={<PencilIcon size={14} aria-hidden />} disabled={!row.data || busy} onClick={() => setDialog("edit")} aria-label={`Edit ${title}`}>Edit</Button>
            {verification.kind !== "fresh" && !retired && (
              <Button size="small" variant="outlined" startIcon={<CheckIcon size={14} aria-hidden />} disabled={busy} onClick={() => void change({ verifyContent: true }, "Marked as verified.", "Couldn't mark it as verified. Try again.")} aria-label={`Mark ${title} as verified`}>Verify</Button>
            )}
            <Button size="small" startIcon={<ChartColumnIcon size={14} aria-hidden />} onClick={() => { setDialog("performance"); void perf.refetch(); }} title="Content performance" aria-label={`Performance of ${title}`}>Performance</Button>
            {confirm === "retire" ? (
              <Button size="small" color="error" variant="contained" disabled={busy} onClick={() => void change({ isVisible: false }, "Retired. People no longer see it, but it stays in the Flight Deck Editor.", "Couldn't retire it. Try again.")}>Retire it</Button>
            ) : retired ? (
              <Button size="small" startIcon={<ArchiveRestoreIcon size={14} aria-hidden />} disabled={busy} onClick={() => void change({ isVisible: true }, "Restored. People see it again.", "Couldn't restore it. Try again.")} aria-label={`Restore ${title}`}>Restore</Button>
            ) : (
              <Button size="small" color="error" startIcon={<ArchiveIcon size={14} aria-hidden />} disabled={busy} onClick={() => setConfirm("retire")} aria-label={`Retire ${title}`}>Retire</Button>
            )}
            {confirm === "delete" ? (
              <Button size="small" color="error" variant="contained" disabled={busy} onClick={() => void del()}>{remove.isPending ? "Deleting…" : "Delete it"}</Button>
            ) : (
              <Button size="small" color="error" startIcon={<Trash2Icon size={14} aria-hidden />} disabled={busy} onClick={() => setConfirm("delete")} aria-label={`Delete ${title}`}>Delete</Button>
            )}
          </Stack>
          {confirm === "retire" && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>It leaves the Library, search and every list. Its past numbers stay in Insights, and you can restore it from here or the Flight Deck Editor.</Typography>}
          {confirm === "delete" && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
              This can&apos;t be undone. Retiring it instead keeps it, ready to restore. <Button size="small" onClick={() => setConfirm(null)} sx={{ minWidth: 0, p: 0, textTransform: "none", verticalAlign: "baseline" }}>Keep it</Button>
            </Typography>
          )}
        </>
      )}
      {dialog === "edit" && row.data && <ContentEditorDialog key={row.data.contentId} row={row.data} open onClose={() => setDialog(null)} onDone={(text) => { setNotice({ text, severity: "success" }); }} />}
      {dialog === "performance" && <ContentPerformanceDialog title={title} perf={perf} retired={retired} onClose={() => setDialog(null)} />}
    </Box>
  );
}
