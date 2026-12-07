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

import type { FormEvent, JSX, KeyboardEvent, Ref } from "react";
import { Box, IconButton, TextField, Typography, useMediaQuery } from "@wso2/oxygen-ui";
import { SendIcon } from "@wso2/oxygen-ui-icons-react";
import { NOVERA_GRADIENT } from "./NoveraMark";

/** The longest question Novera takes. */
export const MAX_QUESTION_LENGTH = 2000;
// The counter shows from this many characters on, so it doesn't clutter short questions.
const COUNTER_FROM = MAX_QUESTION_LENGTH - 200;

interface ComposerProps {
  inputRef: Ref<HTMLTextAreaElement>;
  draft: string;
  onDraftChange: (text: string) => void;
  /** Sends the draft. */
  onSend: () => void;
  /** Novera is configured and up. */
  available: boolean;
  /** A question is on its way; another can't be sent yet. */
  busy: boolean;
  /** Still finding out whether Novera is up: the composer says it is connecting. */
  checking?: boolean;
  /** The chat has no messages yet: the placeholder asks rather than replies. */
  newChat?: boolean;
}

/**
 * Where the user types: Enter sends, Shift+Enter adds a line (on a touch screen
 * Enter adds a line and Send sends). Disabled while Novera isn't available, and
 * says "Connecting…" while that is being checked; nothing is sent while the
 * draft is empty or over MAX_QUESTION_LENGTH, or a question is on its way.
 */
export default function Composer({
  inputRef,
  draft,
  onDraftChange,
  onSend,
  available,
  busy,
  checking = false,
  newChat = false,
}: ComposerProps): JSX.Element {
  // One rule for every way of sending (the Send button, Enter, the form): never
  // while Novera is unavailable, a question is on its way, the text is blank, or
  // it is longer than Novera takes (a question handed in from code is not capped
  // by the field's maxLength).
  const tooLong = draft.length > MAX_QUESTION_LENGTH;
  const canSend = available && !busy && draft.trim() !== "" && !tooLong;
  // Touch keyboards often have no Shift key: there Enter adds a line and the
  // Send button sends.
  const touch = useMediaQuery("(pointer: coarse)");
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (canSend) onSend();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    // Enter while an IME (Japanese, Chinese, Korean…) is composing accepts the
    // conversion, not the message: Chrome marks it isComposing, Safari sends
    // keyCode 229. Sending then would send the half-typed text.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && !e.shiftKey && !touch) {
      e.preventDefault();
      if (canSend) onSend();
    }
  };

  return (
    <Box sx={{ px: 3, pt: 1, pb: 2 }}>
      <Box sx={{ maxWidth: 760, mx: "auto" }}>
        <Box
          component="form"
          onSubmit={onSubmit}
          sx={{
            display: "flex",
            alignItems: "flex-end",
            gap: 1,
            border: 1,
            borderColor: "divider",
            borderRadius: 1.5,
            bgcolor: "background.paper",
            pl: 2,
            pr: 1,
            py: 1,
            boxShadow: "0 2px 12px rgba(0,0,0,.06)",
            transition: "border-color .15s, box-shadow .15s",
            "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 3px rgba(255,115,0,.12)" },
          }}
        >
          <TextField
            inputRef={inputRef}
            fullWidth
            multiline
            maxRows={8}
            variant="standard"
            placeholder={
              available ? (newChat ? "Ask Novera…" : "Reply to Novera…") : checking ? "Connecting to Novera…" : "Novera is not available"
            }
            disabled={!available}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={onKeyDown}
            slotProps={{
              input: {
                disableUnderline: true,
                sx: {
                  fontSize: 15,
                  py: 0.75,
                  color: "text.primary",
                  "& textarea::placeholder": { color: "text.secondary", opacity: 1 },
                  bgcolor: "transparent",
                  "&:hover, &.Mui-focused": { bgcolor: "transparent" },
                },
              },
              htmlInput: { "aria-label": "Message Novera", maxLength: MAX_QUESTION_LENGTH },
            }}
          />
          <IconButton
            type="submit"
            aria-label="Send"
            disabled={!canSend}
            sx={{
              width: 36,
              height: 36,
              color: "common.white",
              background: NOVERA_GRADIENT,
              "&:hover": { background: NOVERA_GRADIENT, filter: "brightness(1.05)" },
              "&.Mui-disabled": { background: "none", bgcolor: "action.disabledBackground", color: "action.disabled" },
            }}
          >
            <SendIcon size={16} />
          </IconButton>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", mt: 0.75 }}>
          Novera can make mistakes, and legal answers are information, not legal advice.
          {touch ? null : " Enter to send · Shift+Enter for a new line"}
        </Typography>
        {draft.length >= COUNTER_FROM ? (
          <Typography
            variant="caption"
            role="status"
            color={tooLong ? "error" : "text.secondary"}
            sx={{ display: "block", textAlign: "right" }}
          >
            {draft.length.toLocaleString()} / {MAX_QUESTION_LENGTH.toLocaleString()}
            {tooLong ? " — too long to send" : ""}
          </Typography>
        ) : null}
      </Box>
    </Box>
  );
}
