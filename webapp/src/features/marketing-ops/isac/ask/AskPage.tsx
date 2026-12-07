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

import { useEffect, useRef, useState } from "react";
import { Box, Button, Chip, CircularProgress, Drawer, IconButton, Paper, TextField, Typography } from "@wso2/oxygen-ui";
import { ArrowUp, FileText, History, Paperclip, Plus, Search, Sparkles, X } from "@wso2/oxygen-ui-icons-react";
import ConfirmationDialog, { type ConfirmationContent } from "@components/confirmation-dialog/ConfirmationDialog";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { HttpError } from "@api/http";
import { useAsgardeoUser } from "@hooks/useAsgardeoUser";
import { useIsacAskApi, useIsacAskThreads, useRefreshIsacAskThreads } from "../api/useIsac";
import IsacShell from "../components/IsacShell";
import { isacErrorMessage } from "../lib/isacError";
import { EXAMPLES, pickGreeting } from "./askGreeting";
import {
  applyAskEvent,
  describeAskFailure,
  messagesFromTurns,
  nextMessageId,
  withoutFailedTurn,
} from "./askStream";
import type { AskEvent, ChatMessage, QuestionOption, RowsBlock, ThreadSummary, TraceStep } from "./askTypes";
import { contactsAnswer, CREDITS_PER_ROW, csvDataRows, ENRICH_CAP, enrichAnswer, enrichCredits, readFileText } from "./askUpload";
import MessageView from "./MessageView";
import QuestionCard from "./QuestionCard";
import ThreadList from "./ThreadList";

const GATEWAY_DOWN = new Set([502, 503, 504]);

function failureMessage(e: unknown): string {
  if (e instanceof HttpError) {
    return GATEWAY_DOWN.has(e.status)
      ? `ISAC isn't reachable right now (${e.status}). Try again in a moment.`
      : isacErrorMessage(e);
  }
  return describeAskFailure(e);
}

export default function IsacAskPage() {
  return (
    <IsacShell title="Ask AI" hideHeader>
      <Ask />
    </IsacShell>
  );
}

function Ask() {
  const api = useIsacAskApi();
  const threads = useIsacAskThreads();
  const refreshThreads = useRefreshIsacAskThreads();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [answeringOther, setAnsweringOther] = useState(false);
  const [threadsOpen, setThreadsOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmationContent | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  // An attached CSV: a list to enrich, or accounts to find people at.
  const [file, setFile] = useState<File | null>(null);
  const [uploadMode, setUploadMode] = useState<"enrich" | "contacts">("enrich");
  const fileInput = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Bumped by every change of what's on screen (open, new chat, send), so a slow
  // conversation load that finishes after the reader moved on is dropped.
  const view = useRef(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages]);

  const patchLast = (fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((prev) => (prev.length ? [...prev.slice(0, -1), fn(prev[prev.length - 1])] : prev));

  const send = async (prompt: string, retryOf?: number) => {
    const text = prompt.trim();
    if (!text || busy) return;
    view.current += 1;
    setBusy(true);
    setInput("");
    setAnsweringOther(false);
    setMessages((prev) => [
      ...withoutFailedTurn(prev, retryOf).map((m) => (m.question ? { ...m, question: undefined } : m)),
      { id: nextMessageId(), role: "user", text, rows: [], steps: [] },
      { id: nextMessageId(), role: "assistant", text: "", rows: [], steps: [], streaming: true, prompt: text },
    ]);

    const onEvent = (evt: AskEvent) => {
      if ((evt.type === "session" || evt.type === "done") && typeof evt.session_id === "number") {
        setSessionId(evt.session_id);
      }
      patchLast((m) => applyAskEvent(m, evt));
    };
    try {
      await api.stream({ prompt: text, session_id: sessionId }, onEvent);
    } catch (e) {
      patchLast((m) => ({ ...m, error: failureMessage(e) }));
    } finally {
      patchLast((m) => ({ ...m, streaming: false }));
      setBusy(false);
      refreshThreads();
    }
  };

  const addRows = (msgId: number, block: RowsBlock) =>
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, rows: [...m.rows, block] } : m)));

  const upload = async (csv: File, note: string, mode: "enrich" | "contacts") => {
    if (busy) return;
    view.current += 1;
    setBusy(true);
    setInput("");
    setFile(null);
    const label = note.trim() || (mode === "contacts" ? `Find contacts at the accounts in ${csv.name}` : `Enrich ${csv.name}`);
    setMessages((prev) => [
      ...prev.map((m) => (m.question ? { ...m, question: undefined } : m)),
      { id: nextMessageId(), role: "user", text: label, rows: [], steps: [] },
      {
        id: nextMessageId(),
        role: "assistant",
        text: "",
        rows: [],
        steps: [{ tool: mode === "contacts" ? "account_contacts" : "enrich_csv", input: {}, done: true }],
        streaming: true,
      },
    ]);
    try {
      const data = await api.upload(mode, csv);
      if (data.error) {
        patchLast((m) => ({ ...m, error: data.error }));
      } else if (mode === "contacts") {
        const { text, choice } = contactsAnswer(csv.name, data);
        patchLast((m) => ({ ...m, text, contactChoice: choice }));
      } else {
        const { text, block } = enrichAnswer(csv.name, data);
        patchLast((m) => ({ ...m, text, rows: [block] }));
      }
    } catch (e) {
      patchLast((m) => ({ ...m, error: failureMessage(e) }));
    } finally {
      patchLast((m) => ({ ...m, streaming: false }));
      setBusy(false);
    }
  };

  // Enriching a list spends credits, so it is confirmed first with the most it could cost.
  const submit = async () => {
    if (busy) return;
    if (!file) return void send(input);
    if (uploadMode === "contacts") return void upload(file, input, "contacts");
    const csv = file;
    const note = input;
    let rows: number;
    try {
      rows = csvDataRows(await readFileText(csv));
    } catch (e) {
      setOpenError(`Couldn't read ${csv.name}. ${describeAskFailure(e)}`);
      return;
    }
    const runs = Math.min(rows, ENRICH_CAP);
    setConfirm({
      title: `Enrich ${runs.toLocaleString()} row${runs === 1 ? "" : "s"} from ${csv.name}?`,
      text: `ISAC looks each row up in Apollo, then ZoomInfo, using up to about ${enrichCredits(rows).toLocaleString()} credits (about ${CREDITS_PER_ROW} a row).${
        rows > ENRICH_CAP ? ` Only the first ${ENRICH_CAP} of the ${rows.toLocaleString()} rows are enriched.` : ""
      } Nothing is saved to ISAC.`,
      confirmLabel: "Enrich",
      confirmAction: () => {
        setConfirm(null);
        void upload(csv, note, "enrich");
      },
    });
  };

  const newChat = () => {
    if (busy) return;
    view.current += 1;
    setMessages([]);
    setSessionId(null);
    setOpenError(null);
    setThreadsOpen(false);
  };

  const openThread = async (id: number) => {
    if (busy) return;
    const token = ++view.current;
    setOpenError(null);
    try {
      const thread = await api.openThread(id);
      if (token !== view.current) return;
      setMessages(messagesFromTurns(thread.turns));
      setSessionId(thread.id);
      setThreadsOpen(false);
    } catch (e) {
      if (token !== view.current) return;
      setOpenError(`Couldn't open that conversation. ${isacErrorMessage(e)}`);
      refreshThreads();
    }
  };

  const deleteThread = (t: ThreadSummary) =>
    setConfirm({
      title: "Delete this conversation?",
      text: `"${t.title}" will be deleted. This can't be undone.`,
      confirmLabel: "Delete",
      confirmColor: "error",
      confirmAction: async () => {
        setConfirm(null);
        try {
          await api.deleteThread(t.id);
        } catch (e) {
          setOpenError(`Couldn't delete the conversation. ${isacErrorMessage(e)}`);
          refreshThreads();
          return;
        }
        if (t.id === sessionId) newChat();
        refreshThreads();
      },
    });

  const rate = async (msg: ChatMessage, value: 1 | -1) => {
    if (sessionId === null || !msg.turnId) return;
    const current = msg.rating ?? null;
    const next = current === value ? null : value;
    const setRating = (r: number | null) =>
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, rating: r } : m)));
    setRating(next);
    try {
      await api.rate(sessionId, msg.turnId, next);
    } catch {
      setRating(current);
    }
  };

  const showResults = async (msgId: number, step: TraceStep) => {
    const r = await api.resolve(step.tool, step.input, 100);
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId
          ? m
          : {
              ...m,
              rows: [
                ...m.rows,
                {
                  tool: step.tool,
                  input: step.input,
                  total: r.total,
                  items: r.items,
                  kind: step.tool === "search_people" ? "people" : "accounts",
                },
              ],
            },
      ),
    );
  };

  const dismissQuestion = (msgId: number) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, question: undefined } : m)));
    setAnsweringOther(false);
  };

  const answer = (msgId: number, o: QuestionOption) => {
    dismissQuestion(msgId);
    if (o.prompt !== null) void send(o.prompt ?? o.label);
  };

  const last = messages[messages.length - 1];
  const openQuestion =
    !busy && last?.role === "assistant" && !last.streaming && last.question?.options.length ? last : null;

  const list = (
    <ThreadList
      threads={threads.data?.sessions ?? []}
      retentionDays={threads.data?.retention_days ?? null}
      activeId={sessionId}
      busy={busy}
      onNew={newChat}
      onOpen={(id) => void openThread(id)}
      onDelete={deleteThread}
    />
  );

  const composer = (
    <Paper variant="outlined" sx={{ px: 1.5, py: 1 }}>
      {file && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
          <Chip size="small" icon={<FileText size={14} />} label={file.name} onDelete={() => setFile(null)} deleteIcon={<X size={14} />} />
          {(
            [
              ["enrich", "Enrich this list"],
              ["contacts", "Find contacts at these accounts"],
            ] as const
          ).map(([mode, label]) => (
            <Chip
              key={mode}
              size="small"
              label={label}
              color={uploadMode === mode ? "primary" : "default"}
              variant={uploadMode === mode ? "filled" : "outlined"}
              onClick={() => setUploadMode(mode)}
              aria-pressed={uploadMode === mode}
            />
          ))}
        </Box>
      )}
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1 }}>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          hidden
          aria-label="Attach a CSV"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
        <IconButton
          aria-label="Attach a CSV: enrich it, or find contacts at its accounts"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          <Paperclip size={18} />
        </IconButton>
        <TextField
          inputRef={inputRef}
          fullWidth
          multiline
          maxRows={6}
          minRows={messages.length ? 1 : 2}
          variant="standard"
          placeholder={
            file
              ? uploadMode === "contacts"
                ? "Press send to find the people at these accounts; add a note (optional)"
                : "Press send to enrich the file; add a note (optional)"
              : answeringOther
                ? "Type your answer…"
                : "Ask for accounts or people, or attach a CSV"
          }
          value={input}
          disabled={busy}
          autoFocus
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          slotProps={{ input: { disableUnderline: true }, htmlInput: { "aria-label": "Ask ISAC" } }}
        />
        <IconButton
          color="primary"
          aria-label="Send"
          disabled={busy || (!input.trim() && !file)}
          onClick={() => void submit()}
        >
          {busy ? <CircularProgress size={18} /> : <ArrowUp size={18} />}
        </IconButton>
      </Box>
      {!messages.length && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
          Attach a CSV to enrich up to {ENRICH_CAP} rows, or an account list (company_name, domain) to find the people ISAC holds at up to 25 accounts.
        </Typography>
      )}
    </Paper>
  );

  return (
    <Box sx={{ display: "flex", height: "calc(100vh - 160px)", minHeight: 480, border: 1, borderColor: "divider", borderRadius: 1.5, overflow: "hidden" }}>
      <Box sx={{ width: 260, flexShrink: 0, borderRight: 1, borderColor: "divider", display: { xs: "none", md: "block" } }}>
        {threads.isError ? (
          <Box sx={{ p: 1.5 }}>
            <ErrorNotice onRetry={() => void threads.refetch()}>
              Couldn't load your conversations. {isacErrorMessage(threads.error)}
            </ErrorNotice>
          </Box>
        ) : (
          list
        )}
      </Box>
      <Drawer open={threadsOpen} onClose={() => setThreadsOpen(false)} slotProps={{ paper: { sx: { width: 280 } } }}>
        {list}
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ display: { xs: "flex", md: "none" }, gap: 1, px: 2, pt: 1 }}>
          <Button size="small" startIcon={<History size={16} />} onClick={() => setThreadsOpen(true)}>
            Conversations
          </Button>
          <Button size="small" startIcon={<Plus size={16} />} onClick={newChat} disabled={busy}>
            New chat
          </Button>
        </Box>
        {openError && (
          <Box sx={{ px: 2, pt: 1.5 }}>
            <ErrorNotice severity="warning">{openError}</ErrorNotice>
          </Box>
        )}

        {messages.length === 0 ? (
          <Box sx={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column", justifyContent: "center", px: { xs: 2, md: 6 } }}>
            <Box sx={{ width: "100%", maxWidth: 720, mx: "auto" }}>
              <Greeting />
              {composer}
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "center", mt: 2 }}>
                {EXAMPLES.map((ex) => (
                  <Chip key={ex} label={ex} icon={<Search size={14} />} variant="outlined" onClick={() => void send(ex)} />
                ))}
              </Box>
            </Box>
          </Box>
        ) : (
          <>
            <Box sx={{ flex: 1, overflow: "auto", px: { xs: 2, md: 4 }, py: 3 }} aria-live="polite">
              <Box sx={{ maxWidth: 900, mx: "auto" }}>
                {messages.map((m) => (
                  <MessageView
                    key={m.id}
                    msg={m}
                    onRate={(msg, v) => void rate(msg, v)}
                    onRetry={busy ? undefined : (msg) => void send(msg.prompt ?? "", msg.id)}
                    onShowResults={showResults}
                    onAddRows={addRows}
                  />
                ))}
                <div ref={bottomRef} />
              </Box>
            </Box>
            <Box sx={{ borderTop: 1, borderColor: "divider", px: { xs: 2, md: 4 }, py: 1.5 }}>
              <Box sx={{ maxWidth: 900, mx: "auto" }}>
                {openQuestion?.question && (
                  <QuestionCard
                    key={openQuestion.id}
                    question={openQuestion.question}
                    onPick={(o) => answer(openQuestion.id, o)}
                    onOther={
                      openQuestion.question.allow_other
                        ? () => {
                            setAnsweringOther(true);
                            inputRef.current?.focus();
                          }
                        : undefined
                    }
                    otherActive={answeringOther}
                    onDismiss={() => dismissQuestion(openQuestion.id)}
                  />
                )}
                {composer}
              </Box>
            </Box>
          </>
        )}
      </Box>
      <ConfirmationDialog content={confirm} onClose={() => setConfirm(null)} />
    </Box>
  );
}

function Greeting() {
  const user = useAsgardeoUser();
  const [line] = useState(() => pickGreeting());
  const name = user.givenName ? user.givenName[0].toUpperCase() + user.givenName.slice(1) : "";
  return (
    <Box sx={{ textAlign: "center", mb: 2.5, opacity: user.ready ? 1 : 0, transition: "opacity .25s" }}>
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1.25 }}>
        <Box component="span" sx={{ color: "primary.main", display: "flex" }}>
          <Sparkles size={24} />
        </Box>
        <Typography component="h2" variant="h5">
          {line(name)}
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Ask about accounts, people or intent. I search ISAC (and Apollo) and show the results.
      </Typography>
    </Box>
  );
}
