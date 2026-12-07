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
import { Alert, Avatar, Box, Button, CircularProgress, IconButton, Typography } from "@wso2/oxygen-ui";
import { Search, Sparkles, ThumbsDown, ThumbsUp } from "@wso2/oxygen-ui-icons-react";
import { isacErrorMessage } from "../lib/isacError";
import { ContactSourceCard, DiscoveredContacts } from "./AccountContacts";
import type { ChatMessage, RowsBlock, TraceStep } from "./askTypes";
import { TOOL_LABELS, stepFilters, stepOutcome } from "./askLabels";
import Markdown from "./Markdown";
import ProposalCards from "./ProposalCards";
import ResultsTable from "./ResultsTable";

export default function MessageView({
  msg,
  onRate,
  onRetry,
  onShowResults,
  onAddRows,
}: {
  msg: ChatMessage;
  onRate: (msg: ChatMessage, value: 1 | -1) => void;
  /** Absent while another answer is on its way. */
  onRetry?: (msg: ChatMessage) => void;
  onShowResults: (msgId: number, step: TraceStep) => Promise<void>;
  /** Adds a table to this answer, as the contact-source choice does. */
  onAddRows: (msgId: number, block: RowsBlock) => void;
}) {
  if (msg.role === "user") {
    return (
      <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2.5 }}>
        <Box sx={{ maxWidth: "78%", bgcolor: "primary.main", color: "primary.contrastText", px: 2, py: 1.25, borderRadius: 3 }}>
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
            {msg.text}
          </Typography>
        </Box>
      </Box>
    );
  }

  const steps = msg.steps.filter((s) => s.tool !== "ask_user");
  return (
    <Box sx={{ display: "flex", gap: 1.5, mb: 2.5 }}>
      <Avatar sx={{ width: 30, height: 30, bgcolor: "action.selected", color: "primary.main" }}>
        <Sparkles size={16} />
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {steps.length > 0 && <Trace steps={steps} />}
        {msg.reasoning && <Reasoning text={msg.reasoning} />}
        {msg.text &&
          (msg.streaming ? (
            <Box sx={{ color: "text.secondary", "& p, & li": { color: "text.secondary" } }}>
              <Markdown text={msg.text} />
            </Box>
          ) : (
            <Answer text={msg.text} />
          ))}
        {msg.streaming && !msg.text && (
          <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
            Thinking…
          </Typography>
        )}
        {msg.restored && <RestoredResults msg={msg} onShow={onShowResults} />}
        {msg.contactChoice && <ContactSourceCard choice={msg.contactChoice} onAddRows={(b) => onAddRows(msg.id, b)} />}
        {msg.rows.map((r, i) => (r.kind === "discovered_contacts" ? <DiscoveredContacts key={i} block={r} /> : <ResultsTable key={i} block={r} />))}
        {!!msg.actions?.length && !msg.streaming && <ProposalCards actions={msg.actions} />}
        {msg.error && (
          <Alert
            severity="error"
            sx={{ mt: 1 }}
            action={
              onRetry && msg.prompt && !msg.streaming ? (
                <Button color="inherit" size="small" onClick={() => onRetry(msg)}>
                  Retry
                </Button>
              ) : undefined
            }
          >
            {msg.error}
          </Alert>
        )}
        {!msg.streaming && msg.turnId && (
          <Box sx={{ display: "flex", gap: 0.5, mt: 0.75 }}>
            <IconButton
              size="small"
              aria-label="Good answer"
              aria-pressed={msg.rating === 1}
              color={msg.rating === 1 ? "primary" : "default"}
              onClick={() => onRate(msg, 1)}
            >
              <ThumbsUp size={14} />
            </IconButton>
            <IconButton
              size="small"
              aria-label="Bad answer"
              aria-pressed={msg.rating === -1}
              color={msg.rating === -1 ? "primary" : "default"}
              onClick={() => onRate(msg, -1)}
            >
              <ThumbsDown size={14} />
            </IconButton>
          </Box>
        )}
      </Box>
    </Box>
  );
}

/** The first paragraph is the summary, set apart; the rest follows. */
function Answer({ text }: { text: string }) {
  const trimmed = text.trim();
  const cut = trimmed.indexOf("\n\n");
  const summary = cut === -1 ? trimmed : trimmed.slice(0, cut);
  const rest = cut === -1 ? "" : trimmed.slice(cut + 2).trim();
  return (
    <>
      <Box
        sx={{
          px: 1.75,
          py: 1.25,
          mb: rest ? 1.25 : 0,
          borderRadius: 1.5,
          bgcolor: "action.hover",
          borderLeft: 3,
          borderLeftColor: "primary.main",
          "& p": { m: 0, fontWeight: 500 },
        }}
      >
        <Markdown text={summary} />
      </Box>
      {rest && <Markdown text={rest} />}
    </>
  );
}

function Reasoning({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Box sx={{ mb: 1.25 }}>
      <Button size="small" variant="text" onClick={() => setOpen((o) => !o)} aria-expanded={open} sx={{ p: 0, minWidth: 0 }}>
        {open ? "Hide reasoning" : "Show reasoning"}
      </Button>
      {open && (
        <Box sx={{ mt: 0.75, pl: 1.5, borderLeft: 2, borderColor: "divider", "& p, & li": { color: "text.secondary", fontStyle: "italic" } }}>
          <Markdown text={text} />
        </Box>
      )}
    </Box>
  );
}

/** What the agent ran, step by step, as the backend recorded it. */
function Trace({ steps }: { steps: TraceStep[] }) {
  const [open, setOpen] = useState(false);
  const anyFilters = steps.some((s) => stepFilters(s.input).length > 0);
  return (
    <Box sx={{ mb: 1, pl: 1, borderLeft: 2, borderColor: "divider" }}>
      {steps.map((s, i) => {
        const filters = stepFilters(s.input);
        return (
          <Box key={i} sx={{ display: "flex", alignItems: "baseline", gap: 0.75, flexWrap: "wrap", py: 0.25 }}>
            <Box component="span" sx={{ color: "text.secondary", position: "relative", top: 2 }}>
              <Search size={12} />
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {TOOL_LABELS[s.tool] ?? s.tool}
            </Typography>
            {filters.length > 0 && (
              <Typography variant="caption" color="text.secondary">
                {open ? filters.join(" · ") : `${filters.length} filter${filters.length === 1 ? "" : "s"}`}
              </Typography>
            )}
            <Typography variant="caption" color={s.error ? "error" : "text.secondary"} sx={{ fontStyle: s.done || s.error ? "normal" : "italic" }}>
              — {stepOutcome(s)}
            </Typography>
          </Box>
        );
      })}
      {anyFilters && (
        <Button size="small" variant="text" onClick={() => setOpen((v) => !v)} sx={{ p: 0, minWidth: 0, fontSize: 11 }}>
          {open ? "Hide filters" : "Show filters"}
        </Button>
      )}
    </Box>
  );
}

/** A reopened answer: its tables weren't kept, so each search can be run again. */
function RestoredResults({ msg, onShow }: { msg: ChatMessage; onShow: (msgId: number, step: TraceStep) => Promise<void> }) {
  const [loading, setLoading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Set<number>>(new Set());
  const searches = msg.steps
    .map((st, i) => ({ st, i }))
    .filter(({ st, i }) => !shown.has(i) && !st.error && (st.tool === "search_accounts" || st.tool === "search_people"));
  if (!searches.length) return null;

  return (
    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1, alignItems: "center" }}>
      {searches.map(({ st, i }) => (
        <Button
          key={i}
          size="small"
          variant="outlined"
          disabled={loading !== null}
          startIcon={loading === i ? <CircularProgress size={12} /> : <Search size={14} />}
          onClick={async () => {
            setLoading(i);
            setError(null);
            try {
              await onShow(msg.id, st);
              setShown((prev) => new Set(prev).add(i));
            } catch (e) {
              setError(`Couldn't load the results. ${isacErrorMessage(e)}`);
            } finally {
              setLoading(null);
            }
          }}
        >
          Show {st.tool === "search_people" ? "people" : "accounts"}
          {st.total != null ? ` (${st.total.toLocaleString()})` : ""}
        </Button>
      ))}
      {error && (
        <Typography variant="caption" color="error">
          {error}
        </Typography>
      )}
    </Box>
  );
}
