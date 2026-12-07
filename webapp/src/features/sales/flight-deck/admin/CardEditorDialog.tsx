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
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { FlightScene, SCENE_NAME, SCENES, type Scene } from "../flight/art";
import { useRoutes } from "../api/useFlightDeckPages";
import { CARD_LABEL, isCalendarDay, type CardMaterial, type CardSize, type HomeCard } from "../layout/homeLayout";
import { typeName } from "./contentForm";
import PagePicker from "./PagePicker";
import { useAdminContentPicker } from "./useAdminContent";

const LIMITS = { eyebrow: 40, title: 120, text: 300, linkLabel: 40 } as const;
const SIZES: { value: CardSize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "wide", label: "Wide (2 columns)" },
  { value: "tall", label: "Tall (2 rows)" },
];

function MaterialPicker({ value, onChange, error, warning }: { value: CardMaterial | undefined; onChange: (material: CardMaterial | undefined) => void; error?: string; warning?: string }) {
  const [term, setTerm] = useState("");
  const search = useDebouncedValue(term.trim(), 300);
  const list = useAdminContentPicker(search, true);
  const seen = new Set<number>();
  const items = (list.data?.pages ?? []).flatMap((p) => p.items).filter((row) => !seen.has(row.contentId) && seen.add(row.contentId));
  const total = list.data?.pages[list.data.pages.length - 1]?.total ?? 0;

  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 600 }}>Material</Typography>
      {value && (
        <Chip sx={{ mb: 1, maxWidth: "100%" }} color="primary" variant="outlined" label={value.title} onDelete={() => onChange(undefined)} />
      )}
      {warning && <Alert severity="warning" sx={{ mb: 1 }}>{warning}</Alert>}
      <TextField size="small" fullWidth placeholder="Search for the material" value={term} onChange={(e) => setTerm(e.target.value.slice(0, 100))} error={Boolean(error)} helperText={error} slotProps={{ htmlInput: { "aria-label": "Search for the material" } }} />
      <Box sx={{ mt: 1, border: 1, borderColor: "divider", borderRadius: 1, maxHeight: 220, overflowY: "auto" }}>
        {list.isError && !list.data ? (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void list.refetch()}>Retry</Button>}>Couldn&apos;t load the contents.</Alert>
        ) : !list.data ? (
          <Box aria-busy="true" aria-label="Loading the contents" sx={{ p: 1 }}>{[0, 1, 2].map((k) => <Skeleton key={k} height={36} />)}</Box>
        ) : items.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>Nothing found.</Typography>
        ) : (
          <List dense disablePadding>
            {items.map((row) => {
              const link = row.contentLink ?? "";
              const usable = /^https:\/\//i.test(link) && link.length <= 300 && Boolean(row.description?.trim());
              return (
                <ListItemButton
                  key={row.contentId}
                  disabled={!usable}
                  selected={value?.contentId === row.contentId}
                  onClick={() => onChange({ contentId: row.contentId, title: (row.description ?? "").trim().slice(0, 300), link, type: (row.contentType ?? "").slice(0, 30) })}
                >
                  <ListItemText primary={row.description?.trim() || "(No title)"} secondary={`${typeName(row.contentType, row.contentSubtype)}${usable ? "" : " · its link isn't https"}`} />
                </ListItemButton>
              );
            })}
          </List>
        )}
        {list.isError && items.length > 0 && (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void list.fetchNextPage()}>Retry</Button>}>Couldn&apos;t load more.</Alert>
        )}
        {list.hasNextPage && (
          <Button fullWidth size="small" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>{list.isFetchingNextPage ? "Loading…" : "Show more"}</Button>
        )}
      </Box>
      {items.length > 0 && <Typography variant="caption" color="text.secondary">{`Showing ${items.length} of ${total}`}</Typography>}
    </Box>
  );
}

export default function CardEditorDialog({ card, isNew, taken, open, onClose, onSave }: { card: HomeCard; isNew: boolean; /** What the other cards already open, to warn about a repeat. */ taken: { pagePaths: readonly string[]; materialIds: readonly number[] }; open: boolean; onClose: () => void; onSave: (card: HomeCard) => void }) {
  const routes = useRoutes();
  const [eyebrow, setEyebrow] = useState(card.eyebrow ?? "");
  const [title, setTitle] = useState(card.title ?? "");
  const [text, setText] = useState(card.text ?? "");
  const [linkLabel, setLinkLabel] = useState(card.linkLabel ?? "");
  const [size, setSize] = useState<CardSize>(card.size);
  const [pagePath, setPagePath] = useState(card.pagePath ?? "");
  const [material, setMaterial] = useState<CardMaterial | undefined>(card.material);
  const [scene, setScene] = useState<Scene | undefined>(card.scene);
  const [showFrom, setShowFrom] = useState(card.showFrom ?? "");
  const [showUntil, setShowUntil] = useState(card.showUntil ?? "");
  const [showErrors, setShowErrors] = useState(false);

  const featured = card.type === "featured";
  // Choosing something another card already opens is allowed, but the admin is told.
  const pageRepeat = featured && pagePath && taken.pagePaths.includes(pagePath) ? "Another card already opens this page." : undefined;
  const materialRepeat = !featured && material && taken.materialIds.includes(material.contentId) ? "Another card already opens this material." : undefined;
  const pageError = showErrors && featured && !pagePath ? "Choose the page or folder this card opens." : undefined;
  const materialError = showErrors && !featured && !material ? "Choose the material this card opens." : undefined;
  // A date box left empty means "no limit"; one that is filled in must be a real day, and the end can't come first.
  const fromError = showFrom && !isCalendarDay(showFrom) ? "That isn't a real date." : undefined;
  const untilError = showUntil && !isCalendarDay(showUntil) ? "That isn't a real date." : !fromError && showFrom && showUntil && showUntil < showFrom ? "Can't be before the day it starts." : undefined;

  const save = () => {
    setShowErrors(true);
    if ((featured && !pagePath) || (!featured && !material) || fromError || untilError) return;
    const next: HomeCard = { id: card.id, type: card.type, visible: card.visible, size };
    if (eyebrow.trim()) next.eyebrow = eyebrow.trim();
    if (title.trim()) next.title = title.trim();
    if (text.trim()) next.text = text.trim();
    if (linkLabel.trim()) next.linkLabel = linkLabel.trim();
    if (scene) next.scene = scene;
    if (showFrom) next.showFrom = showFrom;
    if (showUntil) next.showUntil = showUntil;
    if (featured) next.pagePath = pagePath;
    else if (material) next.material = material;
    onSave(next);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isNew ? `Add a ${CARD_LABEL[card.type].label.toLowerCase()}` : `Edit ${CARD_LABEL[card.type].label.toLowerCase()}`}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          {featured ? (
            <PagePicker tree={routes.data} value={pagePath} onChange={setPagePath} loading={routes.isPending} failed={routes.isError && !routes.data} onRetry={() => void routes.refetch()} error={pageError} repeat={pageRepeat} help="People who click the card go to this page, and see its sub-folders and contents." />
          ) : (
            <MaterialPicker value={material} onChange={setMaterial} error={materialError} warning={materialRepeat} />
          )}
          <TextField size="small" label="Small heading" value={eyebrow} onChange={(e) => setEyebrow(e.target.value.slice(0, LIMITS.eyebrow))} placeholder={featured ? "Launch, Event hub…" : "Deal win…"} helperText={`${eyebrow.length}/${LIMITS.eyebrow}`} />
          <TextField size="small" label="Title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, LIMITS.title))} helperText={`Leave empty to use the ${featured ? "page's" : "material's"} own name.`} />
          <TextField size="small" label="Text" value={text} onChange={(e) => setText(e.target.value.slice(0, LIMITS.text))} multiline minRows={2} maxRows={5} helperText={`${text.length}/${LIMITS.text} · shown on wide and tall cards`} />
          <Box role="radiogroup" aria-label="Picture">
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 0.75 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Picture</Typography>
              <Button size="small" disabled={scene === undefined} onClick={() => setScene(undefined)}>{scene === undefined ? "Chosen for you" : "Choose for me"}</Button>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 1 }}>
              {SCENES.map((name) => (
                <Box
                  key={name}
                  component="button"
                  type="button"
                  role="radio"
                  aria-checked={scene === name}
                  aria-label={SCENE_NAME[name]}
                  onClick={() => setScene(name)}
                  sx={{ position: "relative", height: 64, p: 0, overflow: "hidden", cursor: "pointer", bgcolor: "transparent", borderRadius: 1.5, border: "3px solid", borderColor: scene === name ? "primary.main" : "divider", "&:hover": { borderColor: scene === name ? "primary.main" : "text.secondary" } }}
                >
                  <FlightScene scene={name} />
                </Box>
              ))}
            </Box>
          </Box>
          <Stack direction="row" spacing={2}>
            <TextField size="small" fullWidth label="Link words" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value.slice(0, LIMITS.linkLabel))} placeholder="Open" />
            <TextField select size="small" fullWidth label="Size" value={size} onChange={(e) => setSize(e.target.value as CardSize)}>
              {SIZES.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
            </TextField>
          </Stack>
          <Stack direction="row" spacing={2}>
            <TextField type="date" size="small" fullWidth label="Show from" value={showFrom} onChange={(e) => setShowFrom(e.target.value)} error={Boolean(fromError)} helperText={fromError ?? "Leave empty to show it straight away."} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="date" size="small" fullWidth label="Show until" value={showUntil} onChange={(e) => setShowUntil(e.target.value)} error={Boolean(untilError)} helperText={untilError ?? "The last day it shows. Leave empty for no end."} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>{isNew ? "Add card" : "Done"}</Button>
      </DialogActions>
    </Dialog>
  );
}
