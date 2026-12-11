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

import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Avatar, Box, Chip, InputBase, Paper, Typography } from "@wso2/oxygen-ui";
import { useDebounced, useMentionSuggestions } from "../api/useMentions";
import type { MentionSuggestion } from "../api/amplifyTypes";
import {
  MENTION_EMPTY,
  MENTION_MAX,
  MENTION_NOTICE,
  activeMentionQuery,
  applyVisibleEdit,
  initials,
  insertMention,
  mentionRanges,
  mentionsIn,
  untagAt,
  visibleText,
  type MentionQuery,
} from "../util/mentions";
import { AMPLIFY_RADIUS } from "../util/radius";

interface Props {
  /** The stored text, with tag tokens */
  value: string;
  onChange: (raw: string) => void;
  /** The editor's accessible name */
  label: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  minRows?: number;
  maxRows?: number;
  /** Ids of help text under the editor */
  describedBy?: string;
  /** "bare" for the composer's borderless box, "outlined" for a form field */
  variant?: "bare" | "outlined";
  fontSize?: number;
  /** Most characters, counted on the text as shown (a tag counts as its name) */
  maxLength?: number;
  onBlur?: () => void;
}

/**
 * A text box that takes tags: typing `@` and a name lists the colleagues who allow tagging (and the company page);
 * picking one puts their name in the text, highlighted, stored as a tag token. Keyboard: ↑/↓ to move, Enter or Tab to
 * pick, Escape to close. Backspace at the end of a tag removes the whole tag. At most `MENTION_MAX` tags.
 */
export default function MentionTextField({
  value,
  onChange,
  label,
  placeholder,
  disabled,
  error,
  minRows = 3,
  maxRows = 12,
  describedBy,
  variant = "outlined",
  fontSize = 16,
  maxLength,
  onBlur,
}: Props) {
  const listId = useId();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [caret, setCaret] = useState(0);
  const pendingCaret = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);

  const visible = visibleText(value);
  const tags = mentionsIn(value);
  const ranges = mentionRanges(value);
  const query: MentionQuery | null = disabled ? null : activeMentionQuery(value, caret);
  const queryKey = query ? `${query.at}:${query.query}` : null;
  const atLimit = tags.length >= MENTION_MAX;
  const open = query !== null && queryKey !== dismissed;
  const debounced = useDebounced(open && !atLimit && query.query.length > 0 ? query.query : null);
  const suggestions = useMentionSuggestions(debounced);
  const options: MentionSuggestion[] = useMemo(() => {
    const taken = new Set(tags.map((t) => t.ref));
    return (suggestions.data ?? []).filter((s) => !taken.has(s.ref));
  }, [suggestions.data, tags]);
  const showList = open && (atLimit || (query.query.length > 0 && debounced !== null));

  useLayoutEffect(() => {
    const at = pendingCaret.current;
    const el = inputRef.current;
    if (at !== null && el) {
      el.setSelectionRange(at, at);
      pendingCaret.current = null;
    }
  });

  const commit = (raw: string, at: number) => {
    pendingCaret.current = at;
    setCaret(at);
    onChange(raw);
  };

  const pick = (s: MentionSuggestion) => {
    if (!query) return;
    const next = insertMention(value, query, caret, { label: s.displayName, ref: s.ref });
    setActive(0);
    commit(next.raw, next.caret);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showList) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setDismissed(queryKey);
      return;
    }
    if (atLimit || options.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      pick(options[Math.min(active, options.length - 1)]);
    }
  };

  // The highlight layer under the text: the same text, transparent, with each tag marked.
  const layer: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach((r, i) => {
    layer.push(visible.slice(at, r.start));
    layer.push(
      <Box component="mark" key={i} sx={{ bgcolor: "primary.light", color: "transparent", borderRadius: 0.5, opacity: 0.35 }}>
        {visible.slice(r.start, r.end)}
      </Box>,
    );
    at = r.end;
  });
  layer.push(visible.slice(at) + "​");

  const text = { fontSize, lineHeight: 1.5, fontFamily: "inherit", letterSpacing: "inherit" };
  const activeId = showList && !atLimit && options.length > 0 ? `${listId}-opt-${Math.min(active, options.length - 1)}` : undefined;

  return (
    <Box>
      <Box
        sx={{
          position: "relative",
          ...(variant === "outlined"
            ? { border: 1, borderColor: error ? "error.main" : "divider", borderRadius: AMPLIFY_RADIUS, px: 1.5, py: 1 }
            : {}),
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            ...text,
            position: "absolute",
            inset: variant === "outlined" ? "8px 12px" : 0,
            whiteSpace: "pre-wrap",
            overflowWrap: "break-word",
            color: "transparent",
            pointerEvents: "none",
            overflow: "hidden",
          }}
        >
          {layer}
        </Box>
        <InputBase
          inputRef={inputRef}
          value={visible}
          onChange={(e) => {
            const el = e.target as HTMLTextAreaElement;
            const next = applyVisibleEdit(value, el.value);
            setDismissed(null);
            commit(next.raw, next.caret);
          }}
          onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          placeholder={placeholder}
          multiline
          minRows={minRows}
          maxRows={maxRows}
          fullWidth
          disabled={disabled}
          error={error}
          inputProps={{
            role: "combobox",
            maxLength,
            "aria-label": label,
            "aria-autocomplete": "list",
            "aria-expanded": showList,
            "aria-controls": showList ? listId : undefined,
            "aria-activedescendant": activeId,
            "aria-describedby": [describedBy, `${listId}-notice`].filter(Boolean).join(" "),
          }}
          sx={{ p: 0, alignItems: "flex-start", "& textarea": { ...text, p: 0, position: "relative", zIndex: 1, bgcolor: "transparent" } }}
        />
        {showList && (
          <Paper
            elevation={4}
            sx={{ position: "absolute", left: 0, right: 0, top: "100%", mt: 0.5, zIndex: 10, borderRadius: AMPLIFY_RADIUS, overflow: "hidden" }}
          >
            {atLimit ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }} role="status">
                You can tag up to {MENTION_MAX} people or pages in one post.
              </Typography>
            ) : options.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }} role="status">
                {suggestions.isFetching ? "Searching…" : MENTION_EMPTY}
              </Typography>
            ) : (
              <Box component="ul" role="listbox" id={listId} aria-label="People you can tag" sx={{ listStyle: "none", m: 0, p: 0.5 }}>
                {options.map((s, i) => (
                  <Box
                    component="li"
                    key={s.ref}
                    id={`${listId}-opt-${i}`}
                    role="option"
                    aria-selected={i === Math.min(active, options.length - 1)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(s)}
                    onMouseEnter={() => setActive(i)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      px: 1,
                      py: 0.75,
                      borderRadius: 1,
                      cursor: "pointer",
                      bgcolor: i === Math.min(active, options.length - 1) ? "action.selected" : "transparent",
                    }}
                  >
                    <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>{initials(s.displayName)}</Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                        {s.displayName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap component="div">
                        {s.kind === "ORGANIZATION" ? "Company page" : (s.team ?? "Colleague")}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Paper>
        )}
      </Box>
      {tags.length > 0 && (
        <Box component="ul" aria-label="Tagged" sx={{ listStyle: "none", p: 0, m: 0, mt: 1, display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center" }}>
          <Typography component="li" variant="caption" color="text.secondary">
            Tagged {tags.length}/{MENTION_MAX}
          </Typography>
          {tags.map((t, i) => (
            <Box component="li" key={`${t.ref}-${i}`}>
              <Chip
                size="small"
                label={t.label}
                color="primary"
                variant="outlined"
                disabled={disabled}
                onDelete={() => onChange(untagAt(value, i))}
                slotProps={{ deleteIcon: { "aria-label": `Untag ${t.label}` } } as never}
              />
            </Box>
          ))}
        </Box>
      )}
      <Typography id={`${listId}-notice`} variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
        Type @ to tag a colleague. {MENTION_NOTICE}
      </Typography>
    </Box>
  );
}
