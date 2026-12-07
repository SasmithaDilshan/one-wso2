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

import { Box, Button, IconButton, List, ListItemButton, ListItemText, ListSubheader, Typography } from "@wso2/oxygen-ui";
import { Plus, Trash2 } from "@wso2/oxygen-ui-icons-react";
import type { ThreadSummary } from "./askTypes";
import { dayBucket } from "./askLabels";

/** Saved conversations, newest first, grouped by day. */
export default function ThreadList({
  threads,
  retentionDays,
  activeId,
  busy,
  onNew,
  onOpen,
  onDelete,
}: {
  threads: ThreadSummary[];
  retentionDays: number | null;
  activeId: number | null;
  busy: boolean;
  onNew: () => void;
  onOpen: (id: number) => void;
  onDelete: (t: ThreadSummary) => void;
}) {
  const groups: [string, ThreadSummary[]][] = [];
  for (const t of threads) {
    const name = dayBucket(t.updated_at);
    const group = groups.find(([g]) => g === name);
    if (group) group[1].push(t);
    else groups.push([name, [t]]);
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box sx={{ p: 1.5 }}>
        <Button fullWidth variant="outlined" startIcon={<Plus size={16} />} onClick={onNew} disabled={busy}>
          New chat
        </Button>
      </Box>
      <Box sx={{ flex: 1, overflow: "auto", px: 1 }}>
        {threads.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 2 }}>
            Your conversations will appear here.
          </Typography>
        ) : (
          groups.map(([name, items]) => (
            <List key={name} dense subheader={<ListSubheader disableSticky>{name}</ListSubheader>}>
              {items.map((t) => (
                <ListItemButton
                  key={t.id}
                  selected={t.id === activeId}
                  disabled={busy}
                  onClick={() => onOpen(t.id)}
                  sx={{ borderRadius: 1, pr: 0.5, "&:hover .thread-delete, &.Mui-focusVisible .thread-delete": { opacity: 1 } }}
                >
                  <ListItemText primary={t.title} slotProps={{ primary: { noWrap: true, title: t.title } }} />
                  <IconButton
                    className="thread-delete"
                    size="small"
                    aria-label={`Delete ${t.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(t);
                    }}
                    sx={{ opacity: { xs: 1, md: 0 }, "&:focus-visible": { opacity: 1 } }}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </ListItemButton>
              ))}
            </List>
          ))
        )}
      </Box>
      {retentionDays != null && (
        <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
          Conversations are kept for {retentionDays} days after you last use them.
        </Typography>
      )}
    </Box>
  );
}
