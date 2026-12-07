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

import type { ReactNode } from "react";
import { Link } from "react-router";
import { Box, Button, Card, CardActionArea, Chip, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { ArrowRightIcon } from "@wso2/oxygen-ui-icons-react";
import { FLIGHT, FlightScene, sceneFor } from "../flight/art";
import { Lamp } from "../flight/bold";
import { Eyebrow, SectionTitle } from "../flight/kit";
import { riseIn } from "../flight/motion";
import MiniCover from "./MiniCover";
import ThumbRow from "./ThumbRow";
import { useMustReadsCard, useRecentlyViewed } from "../api/useFlightDeckHome";
import { useRoutes } from "../api/useFlightDeckPages";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { CARD_LABEL, cardLive, type CardSize, type HomeCard } from "../layout/homeLayout";
import { useLocalToday } from "../util/useLocalToday";
import { pagePathFrom, flightDeckPagePath, SALES_FLIGHT_DECK_MUST_READS_PATH } from "../flightDeckPaths";
import { isVideo } from "../util/contentLook";
import { findRoute } from "../util/routeTree";

const tileSx = { height: "100%", borderRadius: "24px", display: "flex", flexDirection: "column", overflow: "hidden" } as const;
const HUD_LINK = "light-dark(#0369A1, #7DD3FC)";

export const SPAN: Record<CardSize, object> = {
  small: { gridColumn: "span 1", gridRow: "span 1" },
  wide: { gridColumn: { xs: "span 1", md: "span 2" }, gridRow: "span 1" },
  tall: { gridColumn: "span 1", gridRow: { xs: "span 1", md: "span 2" } },
};

function Frame({ children }: { children: ReactNode }) {
  return (
    <Card variant="outlined" sx={{ ...tileSx, transition: "transform 200ms ease, box-shadow 200ms ease", "&:hover": { transform: "translateY(-3px)", boxShadow: "0 22px 40px -26px rgba(13,26,51,.5)" } }}>
      <Box sx={{ p: 3, height: "100%", display: "flex", flexDirection: "column", position: "relative" }}>
        <Lamp color="cyan" label="Info" sx={{ position: "absolute", top: 12, right: 28 }} />
        {children}
      </Box>
    </Card>
  );
}

function Placeholder({ label }: { label: string }) {
  return (
    <Frame>
      <Eyebrow>{label}</Eyebrow>
      <Box sx={{ mt: "auto" }}>
        <Typography component="h3" sx={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.2 }}>Coming soon</Typography>
      </Box>
    </Frame>
  );
}

export const recentCover = (i: FlightDeckContent) => <FlightScene scene={isVideo(i) ? "sunset" : i.contentType === "slides" ? "formation" : "hud"} />;

function RecentCard({ onOpen }: { onOpen: (item: FlightDeckContent) => void }) {
  const recent = useRecentlyViewed();
  const items = recent.data ?? [];
  return (
    <Frame>
      <Eyebrow>Pick up where you left off</Eyebrow>
      {recent.isPending ? (
        <Box aria-busy="true" aria-label="Loading recently viewed" sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1.25, mt: 2 }}>
          {[0, 1, 2].map((k) => <Skeleton key={k} variant="rounded" width="100%" height={68} />)}
        </Box>
      ) : recent.isError ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">Couldn&apos;t load your recent views.</Typography>
          <Button size="small" onClick={() => void recent.refetch()} sx={{ mt: 0.5, px: 0 }}>Retry</Button>
        </Box>
      ) : (
        <Box sx={{ mt: 2 }}><ThumbRow items={items} cover={recentCover} onOpen={onOpen} /></Box>
      )}
      <Box sx={{ mt: "auto", minWidth: 0 }}>
        <Typography component="h3" sx={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>Recently viewed</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {items[0] ? `Last: ${items[0].description}` : recent.isPending || recent.isError ? " " : "Open something and it will show up here."}
        </Typography>
      </Box>
    </Frame>
  );
}

function MustReadsCard({ onOpen }: { onOpen: (item: FlightDeckContent) => void }) {
  const reads = useMustReadsCard();
  const items = reads.data ?? [];
  return (
    <Frame>
      <Eyebrow>Read these first</Eyebrow>
      {reads.isPending ? (
        <Stack aria-busy="true" aria-label="Loading must-reads" spacing={1} sx={{ mt: 2 }}>
          {[0, 1, 2].map((k) => <Skeleton key={k} variant="rounded" height={28} />)}
        </Stack>
      ) : reads.isError ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">Couldn&apos;t load the must-reads.</Typography>
          <Button size="small" onClick={() => void reads.refetch()} sx={{ mt: 0.5, px: 0 }}>Retry</Button>
        </Box>
      ) : items.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>Nothing is marked as a must-read yet.</Typography>
      ) : (
        <Box sx={{ mt: 2 }}><ThumbRow items={items} cover={(i) => <MiniCover item={i} />} onOpen={onOpen} /></Box>
      )}
      <Box sx={{ mt: "auto", minWidth: 0 }}>
        <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
          <Typography component="h3" sx={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>Must-reads</Typography>
          {items.length > 0 && <Button component={Link} to={SALES_FLIGHT_DECK_MUST_READS_PATH} size="small" sx={{ color: HUD_LINK, px: 0, flexShrink: 0 }}>View all</Button>}
        </Stack>
        {items[0] && <Typography variant="body2" color="text.secondary" noWrap>{`Latest: ${items[0].description}`}</Typography>}
      </Box>
    </Frame>
  );
}

interface Chosen {
  eyebrow: string;
  title: string;
  text?: string;
  linkLabel: string;
  scene: ReturnType<typeof sceneFor>;
  size: CardSize;
}

function Chosen({ chosen: c, to, onClick }: { chosen: Chosen; to?: string; onClick?: () => void }) {
  if (c.size === "tall") {
    return (
      <Card variant="outlined" sx={tileSx}>
        <Box sx={{ position: "relative", flex: 1, minHeight: 150 }}>
          <FlightScene scene={c.scene} motion />
        </Box>
        <Box sx={{ p: 3 }}>
          <Chip size="small" label={c.eyebrow} sx={{ bgcolor: FLIGHT.flare, color: "#fff", fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", fontSize: 10.5, height: 22 }} />
          <Typography component="h3" sx={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.15, mt: 1.25, overflowWrap: "anywhere" }}>{c.title}</Typography>
          {c.text && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, overflowWrap: "anywhere" }}>{c.text}</Typography>}
          {to ? (
            <Button component={Link} to={to} endIcon={<ArrowRightIcon size={14} />} sx={{ mt: 1, px: 0, color: HUD_LINK }}>{c.linkLabel}</Button>
          ) : (
            <Button onClick={onClick} endIcon={<ArrowRightIcon size={14} />} sx={{ mt: 1, px: 0, color: HUD_LINK }}>{c.linkLabel}</Button>
          )}
        </Box>
      </Card>
    );
  }
  const wide = c.size === "wide";
  const body = (
    <Box sx={{ position: "relative", height: "100%", minHeight: 200, color: "#fff" }}>
      <FlightScene scene={c.scene} motion />
      <Box sx={{ position: "absolute", inset: 0, background: wide ? "linear-gradient(90deg, rgba(7,13,28,.92) 0%, rgba(7,13,28,.7) 55%, rgba(7,13,28,.15) 100%)" : "linear-gradient(0deg, rgba(7,13,28,.88) 0%, rgba(7,13,28,.3) 55%, rgba(7,13,28,0) 100%)" }} />
      <Box sx={{ position: "absolute", left: 24, right: 24, bottom: 22 }}>
        <Typography sx={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", opacity: 0.85 }}>{c.eyebrow}</Typography>
        <Typography component="h3" sx={{ fontSize: wide ? 26 : 24, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.12, mt: 0.25, overflowWrap: "anywhere" }}>{c.title}</Typography>
        {c.text && wide && <Typography sx={{ fontSize: 14, opacity: 0.85, mt: 0.5, maxWidth: 560, overflowWrap: "anywhere" }}>{c.text}</Typography>}
        <Typography sx={{ fontSize: 13.5, fontWeight: 700, mt: 0.75, display: "flex", alignItems: "center", gap: 0.5, color: FLIGHT.sun }}>{c.linkLabel} <ArrowRightIcon size={14} /></Typography>
      </Box>
    </Box>
  );
  return (
    <Card sx={{ ...tileSx, border: 0, transition: "transform 200ms ease", "&:hover": { transform: "translateY(-3px)" } }}>
      {to ? <CardActionArea component={Link} to={to} aria-label={`${c.eyebrow}: ${c.title}`} sx={{ height: "100%" }}>{body}</CardActionArea> : <CardActionArea onClick={onClick} aria-label={`${c.eyebrow}: ${c.title}`} sx={{ height: "100%" }}>{body}</CardActionArea>}
    </Card>
  );
}

function FeaturedCard({ card }: { card: HomeCard }) {
  const routes = useRoutes();
  const path = pagePathFrom(card.pagePath ?? null);
  const route = path && routes.data ? findRoute(routes.data, path) : undefined;
  const eyebrow = card.eyebrow ?? "Featured";
  // While the navigation loads the card is assumed fine; once it is known, a missing or hidden page is not offered. When it can't
  // be loaded at all, the page can't be checked, so the card doesn't point at it.
  if (!path || (routes.isError && !routes.data) || (routes.data && (!route || route.isRouteVisible !== true))) return <Placeholder label={eyebrow} />;
  return <Chosen chosen={{ eyebrow, title: card.title ?? route?.menuItem ?? path, text: card.text, linkLabel: card.linkLabel ?? "Open", scene: card.scene ?? sceneFor(path), size: card.size }} to={flightDeckPagePath(path)} />;
}

function MaterialCard({ card, onOpen }: { card: HomeCard; onOpen: (item: FlightDeckContent) => void }) {
  const eyebrow = card.eyebrow ?? "Material";
  const m = card.material;
  if (!m) return <Placeholder label={eyebrow} />;
  const item: FlightDeckContent = { contentId: m.contentId, contentLink: m.link, contentType: m.type, contentSubtype: null, description: m.title, likesCount: 0, commentCount: 0, createdOn: "", countsUnknown: true };
  return <Chosen chosen={{ eyebrow, title: card.title ?? m.title, text: card.text, linkLabel: card.linkLabel ?? "Open", scene: card.scene ?? sceneFor(String(m.contentId)), size: card.size }} onClick={() => onOpen(item)} />;
}

function CardView({ card, onOpen }: { card: HomeCard; onOpen: (item: FlightDeckContent) => void }) {
  switch (card.type) {
    case "featured":
      return <FeaturedCard card={card} />;
    case "material":
      return <MaterialCard card={card} onOpen={onOpen} />;
    case "recent":
      return <RecentCard onOpen={onOpen} />;
    case "mustReads":
      return <MustReadsCard onOpen={onOpen} />;
    default:
      return <Placeholder label={CARD_LABEL[card.type].label} />;
  }
}

export default function TodayBriefing({ cards, onOpen, today }: { cards: readonly HomeCard[]; onOpen: (item: FlightDeckContent) => void; today?: string }) {
  const now = useLocalToday();
  const day = today ?? now;
  const shown = cards.filter((c) => cardLive(c, day));
  if (shown.length === 0) return null;
  return (
    <Box component="section" aria-labelledby="home-today" sx={{ mb: 5 }}>
      <SectionTitle id="home-today" title="Today's briefing" sub="What's on this week" />
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" }, gridAutoRows: { xs: "auto", md: "236px" }, gridAutoFlow: "dense", gap: 3, pt: 1 }}>
        {shown.map((c, i) => (
          <Box key={c.id} className="mission" sx={{ ...SPAN[CARD_LABEL[c.type].once ? "small" : c.size], minHeight: { xs: 200, md: 0 }, ...riseIn(i) }}>
            <CardView card={c} onOpen={onOpen} />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
