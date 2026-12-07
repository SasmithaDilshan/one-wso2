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

import { useEffect, useRef, useState, type JSX } from "react";
import { Box, Dialog, IconButton, Tooltip, Typography, useMediaQuery, useTheme } from "@wso2/oxygen-ui";
import { PanelLeftIcon, PlusIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import { useNavigate } from "react-router";
import { humanizeHttpError } from "@api/http";
import { useNoveraAvailability, useNoveraChat } from "./api/useNovera";
import ChatHistory from "./components/ChatHistory";
import ChatMessages from "./components/ChatMessages";
import Composer, { MAX_QUESTION_LENGTH } from "./components/Composer";
import { newId, titleFrom, useNoveraHistory, type Chat, type ChatMessage } from "./noveraHistory";

interface NoveraChatWindowProps {
  open: boolean;
  onClose: () => void;
  /**
   * A question from the search, asked in a new chat as the window opens. Paired
   * with a nonce so asking the same question twice still starts a new chat.
   */
  initial?: { question: string; nonce: number };
  /**
   * The open chat, when the page keeps it (in the URL, so Back and bookmarks
   * return to it), with the way to change it. Without these the window keeps
   * the open chat itself.
   */
  chatId?: string | null;
  onChatChange?: (id: string | null) => void;
}

// Read by screen readers, not shown.
const VISUALLY_HIDDEN = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

// How long the chat points out its close button when it opens.
const CLOSE_HINT_MS = 4000;

/**
 * Novera's chat, full screen (the /novera page, NoveraPage): the history of
 * chats on the left, the conversation in the middle, the composer at the
 * bottom. Closing it (✕ or Esc) is up to the page, which goes back to where
 * the user came from. Chats are kept in this browser (noveraHistory.ts).
 *
 * Questions go straight to the Novera agent (the agent orchestrator) with the
 * user's token, on One WSO2's channel (useNovera.ts). The agent routes each
 * question itself; nothing here depends on another One WSO2 app's backend.
 * When Novera is not configured or not up, the chat says so and the composer
 * is disabled.
 */
export default function NoveraChatWindow({ open, onClose, initial, chatId, onChatChange }: NoveraChatWindowProps): JSX.Element {
  const navigate = useNavigate();
  const { available, checking } = useNoveraAvailability(open);
  const ask = useNoveraChat();
  const { chats, addChat, updateChat, removeChat } = useNoveraHistory();

  // The open chat: the page's (from the URL) when it keeps it, else our own.
  // An id that isn't in this account's history simply opens New chat.
  const [ownChatId, setOwnChatId] = useState<string | null>(null);
  const currentId = onChatChange ? (chatId ?? null) : ownChatId;
  const setCurrentId = onChatChange ?? setOwnChatId;
  const [pendingChatId, setPendingChatId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  // Chat history. Wide screens (md and up) show it beside the chat, open to begin
  // with; the header's New chat and Show history buttons appear when it is
  // hidden. Small screens have no room beside the chat: there history starts
  // closed, opens over the chat at full width, and closes again once a chat is
  // picked or a new one started.
  // Full screen hides the rest of One WSO2, so the close button points itself
  // out: its tooltip (with an arrow) shows on its own for a few seconds when
  // the chat opens, then on hover as usual.
  const [closeHint, setCloseHint] = useState(open);
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up("md"));
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [historyOpenNarrow, setHistoryOpenNarrow] = useState(false);
  const historyShown = wide ? sidebarOpen : historyOpenNarrow;
  // Where keyboard focus goes once history has been shown or hidden: the button
  // that was pressed is gone with it (see the effect below).
  const focusAfterHistory = useRef<"history" | "header" | null>(null);
  const showHistory = () => {
    focusAfterHistory.current = "history";
    // The close hint points at the header, which history covers on small screens.
    setCloseHint(false);
    if (wide) setSidebarOpen(true);
    else setHistoryOpenNarrow(true);
  };
  const hideHistory = () => {
    focusAfterHistory.current = "header";
    if (wide) setSidebarOpen(false);
    else setHistoryOpenNarrow(false);
  };
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const handledNonce = useRef<number | null>(null);

  const current = chats.find((c) => c.id === currentId) ?? null;
  const busy = pendingChatId !== null;

  // To the newest message: as messages arrive, and when another chat is opened
  // (two chats can have the same number of messages).
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [currentId, current?.messages.length, pendingChatId]);

  // Keyboard focus after history is shown or hidden: into history (the open
  // chat, else the first chat, else New chat), or back to the header's Show
  // history button (else the composer).
  useEffect(() => {
    const target = focusAfterHistory.current;
    focusAfterHistory.current = null;
    if (target === "history") {
      const nav = document.querySelector<HTMLElement>('nav[aria-label="Chat history"]');
      (
        nav?.querySelector<HTMLElement>('[data-chat-id][aria-current="true"]') ??
        nav?.querySelector<HTMLElement>("[data-chat-id]") ??
        nav?.querySelector<HTMLElement>(".MuiButton-root")
      )?.focus();
    } else if (target === "header") {
      (document.querySelector<HTMLElement>('[aria-label="Show chat history"]') ?? inputRef.current)?.focus();
    }
  }, [historyShown]);

  // Screen readers hear a new answer (or error) as it arrives in the open chat,
  // not the whole conversation each time another chat is opened.
  const last = current?.messages.at(-1);
  const [announced, setAnnounced] = useState({ chatId: currentId, lastId: last?.id, text: "" });
  if (announced.chatId !== currentId) {
    setAnnounced({ chatId: currentId, lastId: last?.id, text: "" });
  } else if (announced.lastId !== last?.id) {
    const text = last?.role === "novera" ? (last.error ? "Novera couldn't answer." : "Novera answered.") : "";
    setAnnounced({ chatId: currentId, lastId: last?.id, text });
  }

  const message = (m: Omit<ChatMessage, "id" | "at">): ChatMessage => ({
    ...m,
    id: newId(),
    at: new Date().toISOString(),
  });

  const send = (text: string, chatId: string | null = currentId) => {
    const question = text.trim();
    if (!question || question.length > MAX_QUESTION_LENGTH || busy || !available) return;
    setDraft("");

    let id = chatId;
    let sessionId: string | undefined;
    if (!id || !chats.some((c) => c.id === id)) {
      id = newId();
      const chat: Chat = {
        id,
        title: titleFrom(question),
        messages: [message({ role: "user", text: question })],
        updatedAt: new Date().toISOString(),
      };
      addChat(chat);
      setCurrentId(id);
    } else {
      sessionId = chats.find((c) => c.id === id)?.sessionId;
      updateChat(id, (c) => ({ ...c, messages: [...c.messages, message({ role: "user", text: question })] }));
    }

    const target = id;
    setPendingChatId(target);
    // The answer is taken from the request's own promise (mutateAsync), not from
    // callbacks passed to mutate(). TanStack Query calls mutate()'s callbacks only
    // while this component is subscribed to the request. A question handed in
    // from the search is sent while the window first mounts, and in StrictMode
    // (development) React unsubscribes and resubscribes right then: TanStack
    // detaches the request from this component and never re-attaches it, so the
    // answer arrived but onSuccess/onSettled never ran and "Thinking…" stayed
    // forever. The promise always settles.
    ask
      .mutateAsync({ question, sessionId })
      .then((res) =>
        updateChat(target, (c) => ({
          ...c,
          sessionId: res.sessionId ?? c.sessionId,
          messages: [...c.messages, message({ role: "novera", text: res.answer, outOfScope: res.outOfScope })],
        })),
      )
      .catch((err: unknown) =>
        updateChat(target, (c) => ({
          ...c,
          messages: [...c.messages, message({ role: "novera", text: humanizeHttpError(err), error: true })],
        })),
      )
      .finally(() => setPendingChatId(null));
  };

  // A question from the search starts a new chat, once the backend says Novera
  // is on. Until then it waits in the composer.
  useEffect(() => {
    if (!open || !initial || handledNonce.current === initial.nonce) return;
    if (checking) return;
    handledNonce.current = initial.nonce;
    setCurrentId(null);
    // A question over the limit waits in the composer, where its counter says why.
    if (available && !busy && initial.question.trim().length <= MAX_QUESTION_LENGTH) {
      send(initial.question, null);
    } else {
      setDraft(initial.question);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per new question
  }, [open, initial, checking, available]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open, currentId]);

  const newChat = () => {
    setHistoryOpenNarrow(false);
    setCurrentId(null);
    setDraft("");
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setCloseHint(false), CLOSE_HINT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <Dialog
      open={open}
      onClose={(_event, reason) => {
        // On a small screen, Esc first closes the history over the chat.
        if (reason === "escapeKeyDown" && !wide && historyOpenNarrow) hideHistory();
        else onClose();
      }}
      // Always named "Novera" (the hidden label below); the open chat's title describes it.
      aria-labelledby="novera-dialog-label"
      aria-describedby="novera-chat-title"
      maxWidth={false}
      fullScreen
      slotProps={{
        paper: { sx: { m: 0, borderRadius: 0, overflow: "hidden", display: "flex", flexDirection: "row" } },
      }}
    >
      <Box component="span" id="novera-dialog-label" sx={VISUALLY_HIDDEN}>
        Novera
      </Box>
      {historyShown && (
        <ChatHistory
          chats={chats}
          currentId={currentId}
          pendingChatId={pendingChatId}
          onSelect={(id) => {
            setCurrentId(id);
            setHistoryOpenNarrow(false);
          }}
          onNewChat={newChat}
          onDelete={(id) => {
            removeChat(id);
            if (id === currentId) setCurrentId(null);
          }}
          onRestore={addChat}
          onHide={hideHistory}
        />
      )}

      {/* The conversation. On a small screen, open history covers it. */}
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: !wide && historyShown ? "none" : "flex",
          flexDirection: "column",
          bgcolor: "background.paper",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
          {!historyShown && (
            <Tooltip title="Show history">
              <IconButton size="small" aria-label="Show chat history" onClick={showHistory}>
                <PanelLeftIcon size={17} />
              </IconButton>
            </Tooltip>
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography id="novera-chat-title" noWrap sx={{ fontWeight: 600, fontSize: 15 }}>
              {current?.title ?? "New chat"}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
              Novera — WSO2&apos;s digital assistant
            </Typography>
          </Box>
          {!historyShown && (
            <Tooltip title="New chat">
              <IconButton size="small" aria-label="New chat" onClick={newChat}>
                <PlusIcon size={17} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip
            arrow
            open={closeHint}
            onOpen={() => setCloseHint(true)}
            onClose={() => setCloseHint(false)}
            placement="bottom-end"
            title={
              <Box sx={{ py: 0.25 }}>
                <Box component="span" sx={{ display: "block", fontWeight: 700 }}>
                  Close Novera
                </Box>
                <Box component="span" sx={{ display: "block", opacity: 0.85 }}>
                  Go back to One WSO2 (Esc)
                </Box>
              </Box>
            }
          >
            <IconButton size="small" aria-label="Close Novera and go back to One WSO2" onClick={onClose}>
              <XIcon size={18} />
            </IconButton>
          </Tooltip>
        </Box>

        <Box ref={listRef} data-testid="novera-messages" sx={{ flex: 1, overflowY: "auto" }}>
          <ChatMessages
            messages={current?.messages ?? []}
            available={available}
            checking={checking}
            busy={busy}
            pending={busy && pendingChatId === current?.id}
            onAsk={(text) => send(text, null)}
            // A link in an answer ("Open the Leave app") opens that One WSO2 page,
            // which replaces the chat; the chat keeps its place for next time.
            onOpenLink={(path) => navigate(path)}
          />
        </Box>

        <Box role="status" sx={VISUALLY_HIDDEN}>
          {announced.text}
        </Box>

        <Composer
          inputRef={inputRef}
          draft={draft}
          onDraftChange={setDraft}
          onSend={() => send(draft)}
          available={available}
          busy={busy}
          checking={checking}
          newChat={!current || current.messages.length === 0}
        />
      </Box>
    </Dialog>
  );
}
