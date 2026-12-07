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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { creditEstimate, EXPORT_CAP } from "./searchFilters";
import type { SearchTab } from "./searchTypes";
import type { ApolloBulk } from "./useSearch";

const noun = (tab: SearchTab, n: number) => (tab === "companies" ? (n === 1 ? "company" : "companies") : n === 1 ? "person" : "people");

/** Adding from Apollo spends credits, so it is confirmed first, with the cost. */
export function ConfirmAddDialog({
  open,
  tab,
  count,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  tab: SearchTab;
  count: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>
        Add {count === 1 ? `this ${noun(tab, 1)}` : `${count.toLocaleString()} ${noun(tab, count)}`} to ISAC?
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          {tab === "companies" ? "ISAC imports and enriches" : "ISAC reveals, enriches and adds"} {count === 1 ? "it" : "them"} through Apollo and
          ZoomInfo, using up to about <strong>{creditEstimate(tab, count).toLocaleString()} credits</strong>.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Records enriched in the last 30 days are skipped and not charged again.
          {count > 1 ? " Keep this page open until it finishes." : ""}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="contained" onClick={onConfirm} disabled={busy}>
          {busy ? "Adding…" : count === 1 ? "Add to ISAC" : `Add ${count.toLocaleString()}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ApolloBulkProgress({ tab, run, onDismiss }: { tab: SearchTab; run: ApolloBulk; onDismiss: () => void }) {
  const tally = `${run.ok.toLocaleString()} added${run.failed ? `, ${run.failed.toLocaleString()} failed` : ""}`;
  if (!run.running) {
    return (
      <Alert severity={run.failed ? "warning" : "success"} onClose={onDismiss} sx={{ mb: 2 }}>
        Finished adding {noun(tab, 2)} to ISAC: {tally}. Enrichment continues in the background.
      </Alert>
    );
  }
  return (
    <Alert severity="info" sx={{ mb: 2 }} role="status">
      Adding {noun(tab, 2)} to ISAC… {run.done.toLocaleString()} of {run.total.toLocaleString()} ({tally})
      <LinearProgress variant="determinate" value={(run.done / run.total) * 100} sx={{ mt: 1 }} aria-label="Adding to ISAC" />
    </Alert>
  );
}

/** Names the Apollo account list. Free, but it writes to Apollo, so it runs only on Save. */
export function ApolloListDialog({
  open,
  saving,
  progress,
  onCancel,
  onSave,
}: {
  open: boolean;
  saving: boolean;
  progress: string | null;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const save = () => {
    if (name.trim() && !saving) onSave(name.trim());
  };
  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onCancel}
      maxWidth="xs"
      fullWidth
      slotProps={{ transition: { onExited: () => setName("") } }}
    >
      <DialogTitle>Save to an Apollo list</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Saves every company matching these filters, up to {EXPORT_CAP.toLocaleString()}, to a named Apollo account list. It uses no credits.
        </Typography>
        <TextField
          autoFocus
          fullWidth
          size="small"
          label="List name"
          placeholder="e.g. APAC integration prospects"
          value={name}
          disabled={saving}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          slotProps={{ htmlInput: { maxLength: 120 } }}
        />
        {saving && progress && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary" role="status">
              {progress}
            </Typography>
            <LinearProgress sx={{ mt: 1 }} />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={save} disabled={!name.trim() || saving}>
          {saving ? "Saving…" : "Save list"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
