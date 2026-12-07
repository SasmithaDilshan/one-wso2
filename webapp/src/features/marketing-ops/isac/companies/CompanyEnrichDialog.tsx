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

import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from "@wso2/oxygen-ui";
import { CircleAlert, CircleCheck, CircleMinus } from "@wso2/oxygen-ui-icons-react";
import { SOURCE_LABEL } from "../leads/historyEvents";
import { type ProviderStatus, providerStatuses } from "../lib/enrichPreview";
import { isacErrorMessage } from "../lib/isacError";
import type { CompanyEnrichLookup } from "./useCompanyActions";
import { useApplyCompanyEnrichment, useLookUpCompanyEnrichment } from "./useCompanyActions";

function StatusIcon({ kind }: { kind: ProviderStatus["kind"] }) {
  if (kind === "ok") return <Box component={CircleCheck} size={14} sx={{ color: "success.main" }} />;
  if (kind === "warn") return <Box component={CircleAlert} size={14} sx={{ color: "warning.main" }} />;
  return <Box component={CircleMinus} size={14} sx={{ color: "text.disabled" }} />;
}

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

function discoveryNote(r: CompanyEnrichLookup): { severity: "success" | "info" | "warning"; text: string } | null {
  switch (r.discovery) {
    case "saved":
      return { severity: "success", text: `Found and saved ${r.savedContacts} contact${r.savedContacts === 1 ? "" : "s"}. Reveal them on the Contacts tab.` };
    case "cached":
      return { severity: "info", text: "Contacts were discovered recently, so no new discovery ran." };
    case "none":
      return { severity: "info", text: "Contact discovery found no new contacts." };
    case "failed":
      return { severity: "warning", text: `Contact discovery failed. ${r.discoveryError ?? ""}` };
    default:
      return null;
  }
}

// Opening the dialog looks the company up at Apollo, ZoomInfo and AI and discovers
// its contacts (both reach paid providers, so once per opening, never retried).
// Found contacts are saved straight away; fields wait for a choice. New values start
// ticked, values that would replace existing data start unticked.
export default function CompanyEnrichDialog({
  companyId,
  companyName,
  hasDomain,
  onClose,
}: {
  /** The company to enrich; null keeps the dialog closed. */
  companyId: number | null;
  companyName: string;
  hasDomain: boolean;
  onClose: () => void;
}) {
  const id = companyId ?? 0;
  const lookup = useLookUpCompanyEnrichment(id);
  const apply = useApplyCompanyEnrichment(id);
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const { mutate: runLookup, reset: resetLookup } = lookup;
  const { reset: resetApply } = apply;
  useEffect(() => {
    if (companyId === null) return;
    resetApply();
    runLookup(
      { hasDomain },
      { onSuccess: (r) => setSelected(Object.fromEntries(r.preview.fields.filter((f) => f.has_new).map((f) => [f.field, f.is_new_only]))) },
    );
    return () => resetLookup();
  }, [companyId, hasDomain, runLookup, resetLookup, resetApply]);

  // Only values that change something: new where there was none, or a different value.
  const fields = lookup.data?.preview.fields.filter((f) => f.has_new && (f.is_new_only || f.is_conflict)) ?? [];
  const chosen = fields.filter((f) => selected[f.field]);
  const overwrites = chosen.filter((f) => f.is_conflict).length;
  const note = lookup.data ? discoveryNote(lookup.data) : null;

  const confirm = () =>
    apply.mutate(
      chosen.map((f) => ({ field: f.field, value: f.new_value, source: f.source || "unknown" })),
      { onSuccess: onClose },
    );

  return (
    <Dialog open={companyId !== null} onClose={apply.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Enrich {companyName}</DialogTitle>
      <DialogContent dividers>
        {lookup.isPending ? (
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", py: 2 }}>
            <CircularProgress size={16} />
            <Typography variant="body2" color="text.secondary">
              Looking this company up at Apollo, ZoomInfo and AI{hasDomain ? ", and discovering its contacts" : ""}…
            </Typography>
          </Stack>
        ) : lookup.isError ? (
          <Alert severity="error">Couldn't look this company up. {isacErrorMessage(lookup.error)}</Alert>
        ) : lookup.data ? (
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={2} sx={{ flexWrap: "wrap" }} useFlexGap>
              {providerStatuses(lookup.data.preview).map((p) => (
                <Box key={p.source} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  <StatusIcon kind={p.kind} />
                  <Typography variant="body2">
                    <strong>{SOURCE_LABEL[p.source] ?? p.source}</strong> · {p.text}
                  </Typography>
                </Box>
              ))}
            </Stack>
            {note && <Alert severity={note.severity}>{note.text}</Alert>}
            {fields.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No new company data found.
              </Typography>
            ) : (
              <Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                    {chosen.length} of {fields.length} selected. Values that would replace existing data start unticked.
                  </Typography>
                  <Button size="small" onClick={() => setSelected(Object.fromEntries(fields.map((f) => [f.field, true])))}>
                    All
                  </Button>
                  <Button size="small" onClick={() => setSelected({})}>
                    None
                  </Button>
                </Box>
                {fields.map((f) => (
                  <FormControlLabel
                    key={f.field}
                    sx={{ alignItems: "flex-start", mr: 0, display: "flex" }}
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(selected[f.field])}
                        onChange={(e) => setSelected((s) => ({ ...s, [f.field]: e.target.checked }))}
                      />
                    }
                    label={
                      <Box sx={{ pt: 0.75, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {f.label}{" "}
                          <Chip size="small" variant="outlined" label={SOURCE_LABEL[f.source ?? ""] ?? f.source ?? "?"} />{" "}
                          {f.is_conflict ? (
                            <Chip size="small" color="warning" variant="outlined" label="Replaces existing" />
                          ) : (
                            <Chip size="small" color="success" variant="outlined" label="New" />
                          )}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-word" }}>
                          {f.is_conflict ? `${show(f.current_value)} → ` : ""}
                          {show(f.new_display ?? f.new_value)}
                        </Typography>
                      </Box>
                    }
                  />
                ))}
              </Box>
            )}
          </Stack>
        ) : null}
        {apply.isError && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            Couldn't save the values. {isacErrorMessage(apply.error)}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        {overwrites > 0 && (
          <Typography variant="caption" color="warning.main" sx={{ flex: 1, pl: 1 }}>
            {overwrites} field{overwrites === 1 ? "" : "s"} will overwrite existing data
          </Typography>
        )}
        <Button onClick={onClose} disabled={apply.isPending}>
          {fields.length === 0 ? "Close" : "Cancel"}
        </Button>
        {fields.length > 0 && (
          <Button variant="contained" onClick={confirm} disabled={apply.isPending || chosen.length === 0}>
            {apply.isPending ? "Saving…" : `Apply ${chosen.length} field${chosen.length === 1 ? "" : "s"}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
