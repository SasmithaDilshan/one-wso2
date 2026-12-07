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
import { Box, Card, CardActionArea, Chip, IconButton, Stack, Tooltip, Typography } from "@wso2/oxygen-ui";
import { HeartIcon, PlayIcon } from "@wso2/oxygen-ui-icons-react";
import { FLIGHT, FlightScene } from "../flight/art";
import { Reticle } from "../flight/bold";
import { TagStripe, TypeBadge } from "../flight/kit";
import { riseIn } from "../flight/motion";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { CommentCount, LikeCount } from "./EngagementCounts";
import { pictureOf } from "../util/contentPicture";
import { formatFlightDeckDate, isVideo, lookOf, tagOf, typeColorOf, typeLabelOf } from "../util/contentLook";
import { isBlankNote, noteHtmlToPlain } from "../util/richText";
import ContentButtons from "./ContentButtons";
import NoteHtml from "./NoteHtml";

const REDUCED = "@media (prefers-reduced-motion: reduce)";

function PinButton({ title, pinned, onToggle }: { title: string; pinned: boolean; onToggle: () => void }) {
  return (
    <Tooltip title={pinned ? "Unpin from My Board" : "Pin to My Board"}>
      <IconButton
        size="small"
        aria-label={`${pinned ? "Unpin" : "Pin"} ${title}`}
        aria-pressed={pinned}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        sx={{ position: "absolute", right: 10, top: 10, width: 38, height: 38, bgcolor: pinned ? FLIGHT.flare : "rgba(255,255,255,.92)", color: pinned ? "#fff" : "#0D1A33", boxShadow: 2, "&:hover": { bgcolor: pinned ? FLIGHT.burner : "#fff" } }}
      >
        <Reticle on={pinned} />
      </IconButton>
    </Tooltip>
  );
}

function Cover({ item }: { item: FlightDeckContent }) {
  const picture = pictureOf(item);
  const [failed, setFailed] = useState<string | null>(null);
  const { scene, accent } = lookOf(item);
  if (picture.kind === "scene") return <FlightScene scene={picture.scene} pick={String(item.contentId)} />;
  if (picture.kind === "image" && failed !== picture.url) {
    return <Box component="img" src={picture.url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(picture.url)} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
  }
  if (picture.kind === "embed") {
    return (
      <Box aria-hidden sx={{ position: "absolute", inset: 0, bgcolor: "#0B0F19", pointerEvents: "none" }}>
        <Box component="iframe" title="" src={picture.url} loading="lazy" tabIndex={-1} referrerPolicy="no-referrer" sandbox="allow-same-origin allow-scripts allow-presentation" sx={{ width: "100%", height: "100%", border: 0 }} />
      </Box>
    );
  }
  return <FlightScene scene={scene} accent={accent} pick={String(item.contentId)} />;
}

export default function ContentCard({
  item,
  pinned,
  index = 0,
  onOpen,
  onTogglePin,
  onToggleLike,
}: {
  item: FlightDeckContent;
  pinned: boolean;
  index?: number;
  onOpen: (item: FlightDeckContent) => void;
  onTogglePin: (item: FlightDeckContent, pin: boolean) => void;
  onToggleLike: (item: FlightDeckContent, liked: boolean) => void;
}) {
  const liked = Boolean(item.status);
  const title = item.description;
  const added = formatFlightDeckDate(item.createdOn);
  const richNote = isBlankNote(item.customContentTheme?.note?.htmlContent) ? null : (item.customContentTheme?.note?.htmlContent ?? null);
  const noteWords = richNote ? noteHtmlToPlain(richNote) : (item.note?.trim() ?? "");
  const moreTags = (item.tags ?? []).map((t) => t.trim()).filter(Boolean).slice(1);
  return (
    <Card variant="outlined" sx={{ borderRadius: "20px", overflow: "hidden", height: "100%", display: "flex", flexDirection: "column", transition: "transform 200ms ease, box-shadow 200ms ease", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 22px 40px -24px rgba(13,26,51,.55)" }, ...riseIn(index), [REDUCED]: { animation: "none", "&:hover": { transform: "none" } } }}>
      <Box sx={{ position: "relative", height: 170 }}>
        <CardActionArea onClick={() => onOpen(item)} aria-label={`View ${title}`} sx={{ position: "absolute", inset: 0 }}>
          <Cover item={item} />
          {isVideo(item) && pictureOf(item).kind !== "embed" && (
            <Box sx={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 54, height: 54, borderRadius: "50%", bgcolor: "rgba(255,255,255,.95)", color: "#0D1A33", display: "grid", placeItems: "center", boxShadow: 4 }}>
              <PlayIcon size={20} fill="currentColor" />
            </Box>
          )}
        </CardActionArea>
        <TypeBadge label={typeLabelOf(item)} />
        <TagStripe color={typeColorOf(item)} label={tagOf(item)} />
        <PinButton title={title} pinned={pinned} onToggle={() => onTogglePin(item, !pinned)} />
      </Box>
      <ContentButtons contentId={item.contentId} compact />
      <Stack direction="row" spacing={1} sx={{ p: 1.75, pt: 1.5, alignItems: "flex-start" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            component="button"
            onClick={() => onOpen(item)}
            sx={{ display: "-webkit-box", textAlign: "left", border: 0, bgcolor: "transparent", p: 0, cursor: "pointer", color: "text.primary", font: "inherit", fontWeight: 600, fontSize: 15, lineHeight: 1.35, WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere", "&:hover": { textDecoration: "underline" } }}
          >
            {title}
          </Typography>
          {added && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{added}</Typography>}
        </Box>
        <Stack direction="row" spacing={0.25} sx={{ alignItems: "center", flexShrink: 0 }}>
          <Tooltip title={liked ? "Unlike" : "Like"}>
            <IconButton size="small" aria-label={liked ? `Unlike ${title}` : `Like ${title}`} aria-pressed={liked} onClick={() => onToggleLike(item, !liked)} sx={{ color: liked ? "error.main" : "text.secondary", p: 0.5 }}>
              <HeartIcon size={15} fill={liked ? "currentColor" : "none"} />
            </IconButton>
          </Tooltip>
          <LikeCount item={item} />
          <CommentCount item={item} />
        </Stack>
      </Stack>
      {(noteWords !== "" || moreTags.length > 0) && (
        <Box sx={{ px: 1.75, pb: 1.75, mt: -0.5 }}>
          {noteWords !== "" && (
            <>
              <Box data-testid="card-note" sx={{ color: "text.secondary", fontSize: 13, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere", "& > div": { typography: "inherit" }, "& p, & ul, & ol": { m: 0 } }}>
                {richNote ? <NoteHtml html={richNote} /> : noteWords}
              </Box>
              {noteWords.length > 100 && (
                <Typography component="button" onClick={() => onOpen(item)} sx={{ border: 0, bgcolor: "transparent", p: 0, mt: 0.25, cursor: "pointer", font: "inherit", fontSize: 12.5, color: "primary.main", textDecoration: "underline" }}>Read more</Typography>
              )}
            </>
          )}
          {moreTags.length > 0 && (
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: noteWords !== "" ? 1 : 0 }}>
              {moreTags.map((t, i) => <Chip key={`${t}-${i}`} size="small" label={t.length > 12 ? `${t.slice(0, 12)}…` : t} title={t} sx={{ height: 22, fontSize: "0.75rem", borderRadius: 1.5, "& .MuiChip-label": { px: 1 } }} />)}
            </Stack>
          )}
        </Box>
      )}
    </Card>
  );
}
