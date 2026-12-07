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

import { useRef, useState, type KeyboardEvent } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { XIcon } from "@wso2/oxygen-ui-icons-react";
import { HttpError } from "@api/http";
import { useAsgardeoUser } from "@hooks/useAsgardeoUser";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { useFlightDeckAdminGate } from "../admin/useFlightDeckAdminGate";
import { COMMENT_EDIT_WINDOW_MS, COMMENT_MAX_LENGTH, useAddComment, useComments, useDeleteComment, useEditComment, useEmployeeSearch, useLikers } from "../api/useEngagement";
import type { FlightDeckComment, FlightDeckPerson } from "../api/flightDeckTypes";
import { parseFlightDeckTime, timeAgo } from "../util/contentLook";
import { retainedMentions } from "../util/mentions";
import { initialsOf } from "../util/spotlight";

type ItemRef = { contentId: number; description: string };

function PersonAvatar({ name, src, size = 32 }: { name: string; src?: string | null; size?: number }) {
  return (
    <Avatar src={src || undefined} alt="" sx={{ width: size, height: size, fontSize: size * 0.4 }}>
      {initialsOf(name, 2)}
    </Avatar>
  );
}

const fullName = (p: { firstName: string | null; lastName: string | null }, fallback: string) => [p.firstName, p.lastName].filter(Boolean).join(" ") || fallback;

function DialogHeader({ title, sub, onClose }: { title: string; sub: string; onClose: () => void }) {
  return (
    <DialogTitle sx={{ display: "flex", alignItems: "flex-start", gap: 1, pr: 1.5 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h6" component="div">{title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{sub}</Typography>
      </Box>
      <IconButton aria-label="Close" onClick={onClose} size="small"><XIcon size={18} /></IconButton>
    </DialogTitle>
  );
}

export function LikesDialog({ item, open, onClose }: { item: ItemRef; open: boolean; onClose: () => void }) {
  const likers = useLikers(item.contentId, open);
  const list = likers.data ?? [];
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogHeader title={likers.data ? `Liked by ${list.length}` : "Likes"} sub={item.description} onClose={onClose} />
      <DialogContent dividers sx={{ p: 0, maxHeight: 420 }}>
        {likers.isPending ? (
          <Stack sx={{ alignItems: "center", py: 4 }} aria-busy="true" aria-label="Loading likes"><CircularProgress size={24} /></Stack>
        ) : likers.isError ? (
          <Alert severity="warning" sx={{ m: 2 }} action={<Button color="inherit" size="small" onClick={() => void likers.refetch()}>Retry</Button>}>Couldn&apos;t load who liked this.</Alert>
        ) : list.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: "center" }}>No likes yet.</Typography>
        ) : (
          <List dense>
            {list.map((l) => {
              const name = fullName(l, l.email);
              return (
                <ListItem key={l.email}>
                  <ListItemAvatar sx={{ minWidth: 44 }}><PersonAvatar name={name} src={l.thumbnail} /></ListItemAvatar>
                  <ListItemText primary={name} secondary={name === l.email ? undefined : l.email} />
                </ListItem>
              );
            })}
          </List>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Composer({
  initial = "",
  excludeEmail,
  submitLabel,
  mentions: mentionsOn,
  autoFocus,
  onSubmit,
  onCancel,
}: {
  initial?: string;
  excludeEmail?: string;
  submitLabel: string;
  mentions: boolean;
  autoFocus?: boolean;
  onSubmit: (text: string, mentionedEmails: string[], names: string[]) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initial);
  const [mentions, setMentions] = useState<{ name: string; email: string }[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);

  const search = useEmployeeSearch(useDebouncedValue(query ?? "", 250));
  const suggestions: FlightDeckPerson[] = mentionsOn && query ? (search.data ?? []).filter((p) => p.workEmail.toLowerCase() !== excludeEmail?.toLowerCase()).slice(0, 6) : [];
  const trimmed = text.trim();

  const onChange = (value: string, caret: number) => {
    setText(value.slice(0, COMMENT_MAX_LENGTH));
    // An "@" followed by 2+ letters (any alphabet) right before the caret opens suggestions.
    const m = mentionsOn ? /(^|\s)@(\p{L}{2,})$/u.exec(value.slice(0, caret)) : null;
    setQuery(m ? m[2] : null);
    setActive(0);
  };

  const pick = (p: FlightDeckPerson) => {
    const el = input.current;
    const caret = el?.selectionStart ?? text.length;
    const name = `${p.firstName} ${p.lastName}`.trim();
    const before = text.slice(0, caret).replace(/@(\p{L}{2,})$/u, `@${name} `);
    setText((before + text.slice(caret)).slice(0, COMMENT_MAX_LENGTH));
    setMentions((m) => [...m, { name, email: p.workEmail }]);
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const submit = async () => {
    if (!trimmed || sending) return;
    const named = retainedMentions(trimmed, mentions);
    setSending(true);
    const taken = await onSubmit(trimmed, [...new Set(named.map((m) => m.email))], [...new Set(named.map((m) => m.name))]);
    setSending(false);
    if (taken && !onCancel) {
      setText("");
      setMentions([]);
    }
  };

  // The list can get shorter while the old one is still shown: the highlight never points past its end.
  const current = Math.min(active, Math.max(0, suggestions.length - 1));

  const onKeyDown = (e: KeyboardEvent) => {
    if (suggestions.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive((current + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        if (suggestions[current]) pick(suggestions[current]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setQuery(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <Box sx={{ position: "relative" }}>
      {suggestions.length > 0 && (
        <Paper elevation={6} sx={{ position: "absolute", bottom: "100%", left: 0, right: 0, mb: 0.5, zIndex: 2, maxHeight: 260, overflow: "auto" }}>
          <List dense role="listbox" aria-label="People to mention">
            {suggestions.map((p, i) => {
              const name = `${p.firstName} ${p.lastName}`.trim();
              return (
                // Keep focus in the text box while picking.
                <ListItemButton key={p.workEmail} role="option" selected={i === current} aria-selected={i === current} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}>
                  <ListItemAvatar sx={{ minWidth: 40 }}><PersonAvatar name={name} src={p.employeeThumbnail} size={28} /></ListItemAvatar>
                  <ListItemText primary={name} secondary={p.team || p.workEmail} />
                </ListItemButton>
              );
            })}
          </List>
        </Paper>
      )}
      <TextField
        inputRef={input}
        fullWidth
        multiline
        maxRows={4}
        size="small"
        autoFocus={autoFocus}
        disabled={sending}
        placeholder={mentionsOn ? "Add a comment. Type @ to mention someone." : "Edit your comment."}
        value={text}
        onChange={(e) => onChange(e.target.value, (e.target as HTMLTextAreaElement).selectionStart ?? e.target.value.length)}
        onKeyDown={onKeyDown}
        slotProps={{ htmlInput: { "aria-label": "Comment" } }}
      />
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mt: 1, gap: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {text.length > COMMENT_MAX_LENGTH - 100 ? `${COMMENT_MAX_LENGTH - text.length} characters left` : mentionsOn ? "People you mention get an email. You can edit or delete for an hour." : "You can edit for an hour after posting."}
        </Typography>
        <Stack direction="row" spacing={1}>
          {onCancel && <Button size="small" onClick={onCancel} disabled={sending}>Cancel</Button>}
          <Button size="small" variant="contained" disabled={!trimmed || sending} onClick={() => void submit()}>{submitLabel}</Button>
        </Stack>
      </Stack>
    </Box>
  );
}

function reasonFor(error: unknown, what: string): string {
  if (error instanceof HttpError && error.status === 403) return "A comment can only be changed for an hour after it is posted.";
  return `Couldn't ${what}. Try again.`;
}

function CommentRow({ comment: c, mine, admin, contentId, onProblem, onRemoved }: { comment: FlightDeckComment; mine: boolean; admin: boolean; contentId: number; onProblem: (message: string) => void; onRemoved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const edit = useEditComment(contentId);
  const remove = useDeleteComment(contentId);
  // Read once, when the row appears: "5 min ago" and the edit window are as of opening the comments.
  const [now] = useState(() => Date.now());
  const posted = parseFlightDeckTime(c.createdOn);
  // Authors can change their comment for an hour; admins can delete any comment but edit only their own.
  // The backend decides; this only hides what it would refuse.
  const inWindow = posted !== null && now - posted < COMMENT_EDIT_WINDOW_MS;
  const canEdit = mine && (admin || inWindow);
  const canDelete = admin || (mine && inWindow);
  const when = timeAgo(c.createdOn, now);

  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
      <PersonAvatar name={c.userName || c.userEmail} src={c.userThumbnail} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" component="div">
          <Box component="span" sx={{ fontWeight: 600 }}>{mine ? `${c.userName || c.userEmail} (you)` : c.userName || c.userEmail}</Box>
          {when && <Box component="span" sx={{ color: "text.secondary", fontSize: 12, ml: 1 }}>{when}</Box>}
        </Typography>
        {editing ? (
          <Box sx={{ mt: 0.75 }}>
            <Composer
              initial={c.comment}
              submitLabel="Save"
              mentions={false}
              autoFocus
              onCancel={() => setEditing(false)}
              onSubmit={async (text) => {
                try {
                  await edit.mutateAsync({ commentId: c.commentId, comment: text });
                  setEditing(false);
                  return true;
                } catch (error) {
                  onProblem(reasonFor(error, "save the change"));
                  return false;
                }
              }}
            />
          </Box>
        ) : (
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", mt: 0.25 }}>{c.comment}</Typography>
        )}
        {!editing && confirming && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 0.5 }}>
            <Typography variant="caption" color="text.secondary">{mine ? "Delete this comment?" : `Delete ${c.userName || c.userEmail}'s comment?`} This can&apos;t be undone.</Typography>
            <Button
              size="small"
              color="error"
              disabled={remove.isPending}
              onClick={async () => {
                try {
                  await remove.mutateAsync({ commentId: c.commentId, comment: c.comment });
                  onRemoved();
                } catch (error) {
                  setConfirming(false);
                  onProblem(reasonFor(error, "delete the comment"));
                }
              }}
            >
              Delete
            </Button>
            <Button size="small" onClick={() => setConfirming(false)}>Cancel</Button>
          </Stack>
        )}
        {!editing && !confirming && (canEdit || canDelete) && (
          <Stack direction="row" spacing={0.5} sx={{ mt: 0.25, ml: -1 }}>
            {canEdit && <Button size="small" onClick={() => setEditing(true)}>Edit</Button>}
            {canDelete && <Button size="small" onClick={() => setConfirming(true)}>Delete</Button>}
          </Stack>
        )}
      </Box>
    </Stack>
  );
}

export function CommentsDialog({ item, open, onClose, onCountChange }: { item: ItemRef; open: boolean; onClose: () => void; onCountChange: (delta: number) => void }) {
  const me = useAsgardeoUser().email?.trim().toLowerCase();
  const admin = useFlightDeckAdminGate(open).isAdmin;
  const comments = useComments(item.contentId, open);
  const add = useAddComment(item.contentId);
  const [emailed, setEmailed] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const list = comments.data ?? [];

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogHeader title={comments.data ? `Comments (${list.length})` : "Comments"} sub={item.description} onClose={onClose} />
      <DialogContent dividers sx={{ maxHeight: 440 }}>
        {comments.isPending ? (
          <Stack sx={{ alignItems: "center", py: 4 }} aria-busy="true" aria-label="Loading comments"><CircularProgress size={24} /></Stack>
        ) : comments.isError ? (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void comments.refetch()}>Retry</Button>}>Couldn&apos;t load the comments.</Alert>
        ) : list.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: "center" }}>No comments yet. Be the first to share how you used it.</Typography>
        ) : (
          <Stack spacing={2}>
            {list.map((c) => (
              <CommentRow key={c.commentId} comment={c} admin={admin} contentId={item.contentId} mine={Boolean(me) && c.userEmail?.trim().toLowerCase() === me} onProblem={setProblem} onRemoved={() => onCountChange(-1)} />
            ))}
          </Stack>
        )}
      </DialogContent>
      <Box sx={{ p: 2 }}>
        {problem && <Alert severity="error" onClose={() => setProblem(null)} sx={{ mb: 1.5 }}>{problem}</Alert>}
        {emailed.length > 0 && <Alert severity="info" onClose={() => setEmailed([])} sx={{ mb: 1.5 }}>{emailed.join(", ")} will get an email with a link to this comment.</Alert>}
        <Composer
          excludeEmail={me}
          submitLabel="Post"
          mentions
          onSubmit={async (text, mentionedEmails, names) => {
            try {
              await add.mutateAsync({ comment: text, mentionedEmails });
              setProblem(null);
              setEmailed(names);
              onCountChange(1);
              return true;
            } catch {
              setProblem("Couldn't post your comment. Try again.");
              return false;
            }
          }}
        />
      </Box>
    </Dialog>
  );
}
