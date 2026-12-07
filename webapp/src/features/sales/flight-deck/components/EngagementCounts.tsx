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

import { useState } from "react";
import { Box, Tooltip } from "@wso2/oxygen-ui";
import { MessageSquareIcon } from "@wso2/oxygen-ui-icons-react";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { CommentsDialog, LikesDialog } from "./EngagementDialogs";

const buttonSx = { display: "inline-flex", alignItems: "center", gap: 0.4, fontSize: "inherit", color: "text.secondary", border: 0, bgcolor: "transparent", p: 0.5, font: "inherit", cursor: "pointer", borderRadius: 1, "&:hover": { color: "primary.main" } } as const;

export function LikeCount({ item, fontSize = 12 }: { item: Pick<FlightDeckContent, "contentId" | "description" | "likesCount">; fontSize?: number }) {
  const [open, setOpen] = useState(false);
  if (item.likesCount <= 0) return <Box component="span" aria-label="0 likes" sx={{ fontSize, color: "text.secondary", px: 0.5 }}>0</Box>;
  return (
    <>
      <Tooltip title="Who liked it">
        <Box component="button" aria-label={`${item.likesCount} likes, see who liked it`} onClick={() => setOpen(true)} sx={{ ...buttonSx, fontSize }}>{item.likesCount}</Box>
      </Tooltip>
      {open && <LikesDialog item={item} open onClose={() => setOpen(false)} />}
    </>
  );
}

export function CommentCount({ item, fontSize = 12 }: { item: Pick<FlightDeckContent, "contentId" | "description" | "commentCount">; fontSize?: number }) {
  const [open, setOpen] = useState(false);
  // The list's own number is behind until it is fetched again, so comments added or removed here count at once.
  // It belongs to one content: another content with the same number starts from nothing.
  const [moved, setMoved] = useState({ id: item.contentId, from: item.commentCount, delta: 0 });
  if (moved.id !== item.contentId || moved.from !== item.commentCount) setMoved({ id: item.contentId, from: item.commentCount, delta: 0 });
  const count = Math.max(0, item.commentCount + moved.delta);
  return (
    <>
      <Tooltip title="Comments">
        <Box component="button" aria-label={`${count} comments, open comments`} onClick={() => setOpen(true)} sx={{ ...buttonSx, fontSize }}>
          <MessageSquareIcon size={15} /> {count}
        </Box>
      </Tooltip>
      {open && <CommentsDialog item={item} open onClose={() => setOpen(false)} onCountChange={(d) => setMoved((m) => ({ ...m, delta: m.delta + d }))} />}
    </>
  );
}
