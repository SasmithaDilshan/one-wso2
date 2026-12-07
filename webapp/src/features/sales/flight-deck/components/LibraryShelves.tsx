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
import { Alert, Box, Button, Skeleton, Typography } from "@wso2/oxygen-ui";
import { PillTabs } from "../flight/kit";
import { useContentActions } from "../api/useContentActions";
import { useBoardSection, useFeed, usePinnedIds } from "../api/useFlightDeckHome";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import ContentCard from "./ContentCard";

const SHELF_MAX = 8;

type Shelf = "used" | "added" | "pinned";
const NAME: Record<Shelf, string> = { used: "Most used", added: "Recently added", pinned: "Pinned by me" };
const EMPTY: Record<Shelf, string> = {
  used: "Nothing has been used much yet.",
  added: "Nothing new yet.",
  pinned: "Nothing pinned yet. Use the pin on any card.",
};

export default function LibraryShelves({ onOpen, onProblem }: { onOpen: (item: FlightDeckContent) => void; onProblem: (message: string) => void }) {
  const [shelf, setShelf] = useState<Shelf>("used");
  const used = useFeed("trending", shelf === "used");
  const added = useFeed("new", shelf === "added");
  const pinnedItems = useBoardSection("pinned", shelf === "pinned");
  const pinned = usePinnedIds();
  const { togglePin, toggleLike } = useContentActions(onProblem);

  const current = shelf === "used" ? used : shelf === "added" ? added : pinnedItems;
  const items = (shelf === "pinned" ? (pinnedItems.data?.pages ?? []).flatMap((p) => p.items) : shelf === "used" ? used.data : added.data) ?? [];
  const shown = items.slice(0, SHELF_MAX);
  const pinnedIds = new Set(pinned.data ?? []);

  return (
    <Box component="section" aria-label="Shelves">
      <Box sx={{ mb: 2 }}>
        <PillTabs label="Shelves" value={shelf} onChange={setShelf} options={(Object.keys(NAME) as Shelf[]).map((id) => ({ id, label: NAME[id] }))} />
      </Box>
      {current.isError && shown.length === 0 ? (
        <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void current.refetch()}>Retry</Button>}>
          Couldn&apos;t load {NAME[shelf]}.
        </Alert>
      ) : current.isPending ? (
        <Box aria-busy="true" aria-label={`Loading ${NAME[shelf]}`} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2.5 }}>
          {[0, 1, 2, 3].map((k) => <Skeleton key={k} variant="rectangular" height={250} sx={{ borderRadius: "20px" }} />)}
        </Box>
      ) : shown.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{EMPTY[shelf]}</Typography>
      ) : (
        <Box role="list" aria-label={NAME[shelf]} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2.5 }}>
          {shown.map((item, k) => (
            <Box key={`${shelf}-${item.contentId}`} role="listitem">
              <ContentCard item={item} index={k} pinned={shelf === "pinned" || pinnedIds.has(item.contentId)} onOpen={onOpen} onTogglePin={togglePin} onToggleLike={toggleLike} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
