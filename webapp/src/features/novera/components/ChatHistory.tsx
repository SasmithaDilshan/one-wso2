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

import { useId, useRef, useState, type JSX } from "react";
import { Box, Button, IconButton, Snackbar, Tooltip, Typography } from "@wso2/oxygen-ui";
import { MessageSquareIcon, PanelLeftIcon, PlusIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { groupByDay, type Chat } from "../noveraHistory";
import NoveraMark from "./NoveraMark";

const SIDEBAR_WIDTH = 272;

interface ChatHistoryProps {
  chats: readonly Chat[];
  currentId: string | null;
  /** The chat waiting for an answer; it can't be deleted until it arrives. */
  pendingChatId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  /** Puts back a chat deleted a moment ago ("Undo"). */
  onRestore: (chat: Chat) => void;
  onHide: () => void;
}

/**
 * The saved chats, grouped by day (Today, Yesterday…), with New chat. Beside
 * the conversation on wide screens; over it, at full width, on small ones.
 */
export default function ChatHistory({
  chats,
  currentId,
  pendingChatId,
  onSelect,
  onNewChat,
  onDelete,
  onRestore,
  onHide,
}: ChatHistoryProps): JSX.Element {
  const navRef = useRef<HTMLElement>(null);
  const groupIdPrefix = useId();
  const newChatRef = useRef<HTMLButtonElement>(null);
  // The chat deleted last, offered back by "Undo" for a few seconds.
  const [deleted, setDeleted] = useState<Chat | null>(null);

  // Deleting removes the row, and the focused delete button with it. Focus moves
  // first to the next chat, else the previous one, else New chat, so keyboard and
  // screen-reader users keep their place.
  const deleteChat = (chat: Chat) => {
    const rows = [...(navRef.current?.querySelectorAll<HTMLButtonElement>("[data-chat-id]") ?? [])];
    const at = rows.findIndex((row) => row.dataset.chatId === chat.id);
    (rows[at + 1] ?? rows[at - 1] ?? newChatRef.current)?.focus();
    setDeleted(chat);
    onDelete(chat.id);
  };

  return (
    <Box
      ref={navRef}
      component="nav"
      aria-label="Chat history"
      sx={{
        width: { xs: "100%", md: SIDEBAR_WIDTH },
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        borderRight: { xs: 0, md: 1 },
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 2, py: 1.75 }}>
        <NoveraMark size={24} />
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 16 }}>Novera</Typography>
        <Tooltip title="Hide history">
          <IconButton size="small" aria-label="Hide chat history" onClick={onHide}>
            <PanelLeftIcon size={17} />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ px: 1.5, pb: 1.5 }}>
        <Button
          ref={newChatRef}
          fullWidth
          variant="outlined"
          startIcon={<PlusIcon size={16} />}
          onClick={onNewChat}
          sx={{ justifyContent: "flex-start", textTransform: "none", borderRadius: 1, bgcolor: "background.paper" }}
        >
          New chat
        </Button>
      </Box>
      <Box sx={{ flex: 1, overflowY: "auto", px: 1, pb: 2 }}>
        {chats.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 1.25, py: 1 }}>
            Your chats will appear here.
          </Typography>
        ) : (
          // Newest first within each day, whatever order the list was stored in.
          groupByDay([...chats].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))).map((group) => (
            // Each day is a list labelled by its caption, so screen readers hear
            // "Today, list, 3 items" rather than a flat run of buttons.
            <Box key={group.label} sx={{ mb: 1.5 }}>
              <Typography
                id={`${groupIdPrefix}-${group.label.replace(/\s+/g, "-")}`}
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", px: 1.25, py: 0.5, fontWeight: 600 }}
              >
                {group.label}
              </Typography>
              <Box role="list" aria-labelledby={`${groupIdPrefix}-${group.label.replace(/\s+/g, "-")}`}>
                {group.chats.map((c) => {
                  const selected = c.id === currentId;
                  // A stored chat can have an empty title: it still needs a name.
                  const title = c.title.trim() || "Untitled chat";
                  return (
                    <Box
                      key={c.id}
                      role="listitem"
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        borderRadius: 1,
                        bgcolor: selected ? "action.selected" : "transparent",
                        "&:hover": { bgcolor: selected ? "action.selected" : "action.hover" },
                        "&:hover .chat-delete, &:focus-within .chat-delete": { opacity: 1 },
                      }}
                    >
                      <Box
                        component="button"
                        type="button"
                        aria-current={selected ? "true" : undefined}
                        data-chat-id={c.id}
                        onClick={() => onSelect(c.id)}
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          px: 1.25,
                          py: 0.875,
                          border: 0,
                          bgcolor: "transparent",
                          color: "text.primary",
                          font: "inherit",
                          fontSize: 13.5,
                          textAlign: "left",
                          cursor: "pointer",
                          borderRadius: 1,
                          "&:focus-visible": { outline: 2, outlineStyle: "solid", outlineColor: "primary.main" },
                        }}
                      >
                        <MessageSquareIcon size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {title}
                        </Box>
                      </Box>
                      {/* The span gives the tooltip something to listen to while the
                          button is disabled (a disabled button fires no events). */}
                      <Tooltip title={pendingChatId === c.id ? "Waiting for the answer…" : "Delete chat"}>
                        <span>
                          <IconButton
                            className="chat-delete"
                            size="small"
                            aria-label={`Delete chat: ${title}`}
                            disabled={pendingChatId === c.id}
                            onClick={() => deleteChat(c)}
                            sx={{
                              opacity: 0,
                              mr: 0.5,
                              transition: "opacity .15s",
                              // Touch screens have no hover: shown, not an invisible tap target.
                              "@media (hover: none)": { opacity: 1 },
                            }}
                          >
                            <Trash2Icon size={14} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          ))
        )}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
        Chats are kept in this browser only.
      </Typography>
      <Snackbar
        // A new key per deleted chat restarts the timer: a second delete gets its
        // own 6 seconds of Undo, not what was left of the first one's.
        key={deleted?.id}
        open={deleted !== null}
        autoHideDuration={6000}
        onClose={(_event, reason) => {
          if (reason !== "clickaway") setDeleted(null);
        }}
        message="Chat deleted"
        action={
          <Button
            size="small"
            onClick={() => {
              if (deleted) onRestore(deleted);
              setDeleted(null);
            }}
          >
            Undo
          </Button>
        }
      />
    </Box>
  );
}
