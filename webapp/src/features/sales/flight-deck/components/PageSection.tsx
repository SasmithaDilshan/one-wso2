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

import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardActionArea, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { ExternalLinkIcon } from "@wso2/oxygen-ui-icons-react";
import { SectionTitle } from "../flight/kit";
import { useContentActions } from "../api/useContentActions";
import { usePinnedIds } from "../api/useFlightDeckHome";
import { useSectionContents } from "../api/useFlightDeckPages";
import type { FlightDeckContent, FlightDeckSection } from "../api/flightDeckTypes";
import { croppedImageUrl } from "../util/cropImage";
import { cssOf } from "../util/pageStyle";
import ContentCard from "./ContentCard";

const httpsOrNull = (value: string | undefined): string | null => {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

function ImageSection({ section }: { section: FlightDeckSection }) {
  // The picture that failed to load, so a replacement picture is tried instead of staying hidden.
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const original = httpsOrNull(section.imageUrl);
  const link = httpsOrNull(section.redirectUrl);
  const crop = section.customSectionTheme?.cropSizing;
  const [cut, setCut] = useState<{ src: string; crop: string; url: string } | null>(null);
  useEffect(() => {
    if (!original || !crop) return;
    let current = true;
    const key = `${crop.x},${crop.y},${crop.width},${crop.height}`;
    croppedImageUrl(original, crop).then((url) => { if (current && url) setCut({ src: original, crop: key, url }); }, () => undefined);
    return () => { current = false; };
  }, [original, crop?.x, crop?.y, crop?.width, crop?.height]); // eslint-disable-line react-hooks/exhaustive-deps
  // The cut picture is used only for the picture and crop it was made from: with no crop, or another one, the original shows.
  const cropKey = crop ? `${crop.x},${crop.y},${crop.width},${crop.height}` : null;
  const image = cut && cut.src === original && cut.crop === cropKey ? cut.url : original;
  const body = (
    <Box sx={{ position: "relative", minHeight: 160, display: "flex", alignItems: "flex-end", bgcolor: "action.hover" }}>
      {image && failedImage !== image && <Box component="img" src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedImage(image)} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
      <Box sx={{ position: "relative", width: "100%", p: 2, background: "linear-gradient(0deg, rgba(7,13,28,.85), rgba(7,13,28,0))", color: "#fff" }}>
        <Typography component="h2" sx={{ fontSize: 22, fontWeight: 800, overflowWrap: "anywhere" }} style={cssOf(section.customSectionTheme?.title)}>{section.title}</Typography>
        {section.description && <Typography variant="body2" sx={{ opacity: 0.85, overflowWrap: "anywhere" }} style={cssOf(section.customSectionTheme?.description)}>{section.description}</Typography>}
      </Box>
    </Box>
  );
  return (
    <Box component="section" aria-label={section.title} sx={{ mb: 5 }}>
      <Card variant="outlined">
        {link ? <CardActionArea component="a" href={link} target="_blank" rel="noopener noreferrer" aria-label={`${section.title} (opens in a new tab)`}>{body}</CardActionArea> : body}
      </Card>
    </Box>
  );
}

function ContentSection({ section, onOpen, onProblem }: { section: FlightDeckSection; onOpen: (item: FlightDeckContent) => void; onProblem: (message: string) => void }) {
  const contents = useSectionContents(section.sectionId);
  const pinned = usePinnedIds();
  const { togglePin, toggleLike } = useContentActions(onProblem);
  const pinnedIds = new Set(pinned.data ?? []);
  const seen = new Set<number>();
  const items = (contents.data?.pages ?? []).flatMap((p) => p.items).filter((c) => !seen.has(c.contentId) && seen.add(c.contentId));
  const id = `page-section-${section.sectionId}`;
  const related = httpsOrNull(section.redirectUrl);

  return (
    <Box component="section" aria-labelledby={id} sx={{ mb: 5 }}>
      <SectionTitle
        id={id}
        title={section.title}
        sub={section.description}
        titleStyle={cssOf(section.customSectionTheme?.title)}
        subStyle={cssOf(section.customSectionTheme?.description)}
        action={related ? <Button component="a" href={related} target="_blank" rel="noopener noreferrer" size="small" endIcon={<ExternalLinkIcon size={14} />} aria-label={`View related contents of ${section.title} (opens in a new tab)`} sx={{ flexShrink: 0 }}>View related contents</Button> : undefined}
      />
      {contents.isError && items.length === 0 ? (
        <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void contents.refetch()}>Retry</Button>}>Couldn&apos;t load {section.title}.</Alert>
      ) : contents.isPending ? (
        <Box aria-busy="true" aria-label={`Loading ${section.title}`} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2.5 }}>
          {[0, 1, 2, 3].map((k) => <Skeleton key={k} variant="rectangular" height={250} sx={{ borderRadius: "20px" }} />)}
        </Box>
      ) : items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">Nothing here yet.</Typography>
      ) : (
        <>
          <Box role="list" aria-label={section.title} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2.5 }}>
            {items.map((item, k) => (
              <Box key={item.contentId} role="listitem">
                <ContentCard item={item} index={k % 12} pinned={pinnedIds.has(item.contentId)} onOpen={onOpen} onTogglePin={togglePin} onToggleLike={toggleLike} />
              </Box>
            ))}
          </Box>
          {contents.isError && (
            <Alert severity="warning" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={() => void (contents.isFetchNextPageError ? contents.fetchNextPage() : contents.refetch())}>Retry</Button>}>{contents.isFetchNextPageError ? "Couldn't load more." : "Couldn't refresh this list."}</Alert>
          )}
          {contents.hasNextPage && (
            <Stack sx={{ alignItems: "center", mt: 3 }}>
              <Button variant="outlined" disabled={contents.isFetchingNextPage} onClick={() => void contents.fetchNextPage()}>{contents.isFetchingNextPage ? "Loading…" : "See more"}</Button>
            </Stack>
          )}
        </>
      )}
    </Box>
  );
}

export default function PageSection(props: { section: FlightDeckSection; onOpen: (item: FlightDeckContent) => void; onProblem: (message: string) => void }) {
  return props.section.sectionType === "image" ? <ImageSection section={props.section} /> : <ContentSection {...props} />;
}
