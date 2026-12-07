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

import { useRef, useState, type DragEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { FileUp } from "@wso2/oxygen-ui-icons-react";
import { isacErrorMessage } from "../lib/isacError";
import type { CsvStateHandle } from "./csvUploadState";
import { CSV_SOURCES, formatBytes, G2_PRODUCTS, type CsvSource } from "./syncFormat";
import { useDataImport, useUploadCsv } from "./useIngestion";

// ISAC refuses anything larger.
const MAX_BYTES = 50 * 1024 * 1024;

function useCsvImport({ value, update }: CsvStateHandle) {
  const upload = useUploadCsv();
  const imp = useDataImport(value.importId);
  const status = imp.data?.status;
  // In progress until a final status is read, even if a progress read fails.
  const finished = status !== undefined && ["done", "partial", "failed"].includes(status);
  const processing = value.importId !== null && !finished;
  const clear = () => update({ importId: null, uploadError: null });
  // Resolves even if the section is collapsed mid-upload.
  const start = (args: { endpoint: string; file: File; product?: string }) => {
    update({ uploading: true, uploadError: null, importId: null });
    upload.mutateAsync(args).then(
      (importId) => update({ uploading: false, importId }),
      (uploadError: unknown) => update({ uploading: false, uploadError }),
    );
  };
  return {
    imp,
    processing,
    uploading: value.uploading,
    uploadError: value.uploadError,
    busy: value.uploading || processing,
    clear,
    start,
  };
}

type CsvImport = ReturnType<typeof useCsvImport>;

export default function CsvUpload({ state }: { state: CsvStateHandle }) {
  const { key, product } = state.value;
  const job = useCsvImport(state);
  const source = CSV_SOURCES.find((s) => s.key === key)!;
  const isG2 = key === "g2-intent";
  const lockedHint = job.busy ? "Wait for the current import to finish." : undefined;

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
        <TextField select size="small" label="Data source" value={key}
          disabled={job.busy}
          helperText={lockedHint}
          onChange={(e) => {
            job.clear();
            state.update({ key: e.target.value });
          }}
          sx={{ minWidth: 240 }}
        >
          {CSV_SOURCES.map((s) => (
            <MenuItem key={s.key} value={s.key}>
              {s.label}
            </MenuItem>
          ))}
        </TextField>
        {isG2 && (
          <TextField select size="small" label="G2 product" value={product}
            disabled={job.busy}
            onChange={(e) => {
              job.clear();
              state.update({ product: e.target.value });
            }}
            sx={{ minWidth: 220 }}
          >
            {G2_PRODUCTS.map((p) => (
              <MenuItem key={p} value={p}>
                {p.replace("WSO2 ", "")}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Stack>
      {/* A new source starts with a clean panel. */}
      <UploadPanel key={isG2 ? `${key}:${product}` : key} source={source} product={isG2 ? product : undefined} job={job} />
    </Stack>
  );
}

function UploadPanel({ source, product, job }: { source: CsvSource; product?: string; job: CsvImport }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const { imp, processing, busy } = job;
  const status = imp.data?.status;

  const pick = (f: File | null | undefined) => {
    if (!f) return;
    job.clear();
    setShowErrors(false);
    if (!f.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setFileError("Only .csv files are accepted.");
    } else if (f.size > MAX_BYTES) {
      setFile(null);
      setFileError(`${f.name} is ${formatBytes(f.size)}; the limit is 50 MB.`);
    } else {
      setFile(f);
      setFileError(null);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!busy) pick(e.dataTransfer.files?.[0]);
  };

  const send = () => {
    if (!file) return;
    job.start({ endpoint: source.endpoint, file, product });
  };

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="overline" color="text.secondary">
          Expected columns
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
          {source.columns.map((c) => (
            <Chip key={c} label={c} size="small" variant="outlined" sx={{ fontFamily: "monospace" }} />
          ))}
        </Box>
      </Box>

      <Box
        role="button"
        tabIndex={busy ? -1 : 0}
        aria-label="Choose a CSV file"
        aria-disabled={busy}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!busy && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        sx={{
          border: 2,
          borderStyle: "dashed",
          borderColor: dragging ? "primary.main" : file ? "success.main" : "divider",
          borderRadius: 1,
          py: 2,
          px: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 0.5,
          cursor: busy ? "default" : "pointer",
          bgcolor: dragging ? "action.hover" : undefined,
          "&:hover, &:focus-visible": busy ? undefined : { borderColor: "primary.main", bgcolor: "action.hover" },
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          data-testid="csv-input"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <FileUp size={24} aria-hidden />
        {file ? (
          <>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {file.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatBytes(file.size)} · click or drop to replace
            </Typography>
          </>
        ) : (
          <>
            <Typography variant="body2">Drop a CSV file here, or click to choose one</Typography>
            <Typography variant="caption" color="text.secondary">
              .csv only, up to 50 MB
            </Typography>
          </>
        )}
      </Box>

      <Box>
        <Button
          variant="contained"
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <FileUp size={16} />}
          disabled={!file || busy}
          onClick={send}
        >
          {job.uploading ? "Uploading…" : processing ? "Processing…" : "Upload CSV"}
        </Button>
      </Box>

      {processing && (
        <Box>
          <Typography variant="body2" sx={{ mb: 0.5 }}>
            {imp.data?.rows_imported ? `Processing… ${imp.data.rows_imported.toLocaleString()} rows so far` : "Processing…"}
          </Typography>
          <LinearProgress />
        </Box>
      )}

      {fileError && <Alert severity="error">{fileError}</Alert>}
      {job.uploadError != null && <Alert severity="error">Upload failed. {isacErrorMessage(job.uploadError)}</Alert>}
      {imp.isError && !imp.data && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={job.clear}>
              Stop tracking
            </Button>
          }
        >
          The file was accepted, but its progress couldn't be read. {isacErrorMessage(imp.error)} ISAC keeps importing
          it; check its data before uploading the file again.
        </Alert>
      )}

      {imp.data && (status === "done" || status === "partial" || status === "failed") && (
        <Alert severity={status === "done" ? "success" : status === "failed" ? "error" : "warning"}>
          {status === "failed" ? (
            <>Import failed: {imp.data.error_msg || "ISAC gave no reason."}</>
          ) : (
            <>
              <strong>{imp.data.rows_imported.toLocaleString()}</strong> rows imported
              {status === "partial" && " (some rows had errors)"}
              {status === "partial" && imp.data.error_msg && (
                <Button size="small" sx={{ ml: 1, py: 0 }} onClick={() => setShowErrors((v) => !v)}>
                  {showErrors ? "Hide errors" : "Show errors"}
                </Button>
              )}
              <Collapse in={showErrors}>
                <Box component="pre" sx={{ whiteSpace: "pre-wrap", maxHeight: 160, overflow: "auto", m: 0, mt: 1, fontSize: 12 }}>
                  {imp.data.error_msg}
                </Box>
              </Collapse>
            </>
          )}
        </Alert>
      )}
    </Stack>
  );
}
