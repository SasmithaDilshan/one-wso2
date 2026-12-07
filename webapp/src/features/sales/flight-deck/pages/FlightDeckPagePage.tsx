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
import { Link, useSearchParams } from "react-router";
import { Alert, Box, Button, Skeleton, Snackbar, Typography } from "@wso2/oxygen-ui";
import { ArrowLeftIcon, FolderIcon, LinkIcon } from "@wso2/oxygen-ui-icons-react";
import { useFlightDeckAdminGate } from "../admin/useFlightDeckAdminGate";
import { useOpenContent } from "../api/useContentActions";
import { useFlightDeckBasis } from "../api/useFlightDeckHome";
import { usePageTimeTracker } from "../api/usePageTimeTracker";
import { useLinkedContent, usePageDetails, usePageSections, useRoutes } from "../api/useFlightDeckPages";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import ItemPanel from "../components/ItemPanel";
import PageSection from "../components/PageSection";
import { sceneFor } from "../flight/art";
import ScrollToTop from "../components/ScrollToTop";
import { HudBoot, NIGHT_CANVAS_SX } from "../flight/bold";
import { FlightHero, QuickTile, SectionTitle } from "../flight/kit";
import { pagePathFrom, flightDeckPagePath, SALES_FLIGHT_DECK_LIBRARY_PATH } from "../flightDeckPaths";
import { openTargetOf } from "../util/contentLook";
import { deepLinkFrom } from "../util/deepLink";
import { cssOf, hasStyle } from "../util/pageStyle";
import { findRoute, visibleChildren } from "../util/routeTree";

function Unavailable({ text }: { text: string }) {
  return (
    <Box sx={{ maxWidth: 560, mx: "auto", mt: 8, textAlign: "center" }}>
      <Typography component="h1" sx={{ fontSize: { xs: 30, md: 44 } }}>Page not available</Typography>
      <Typography color="text.secondary" sx={{ mt: 2 }}>{text}</Typography>
      <Button component={Link} to={SALES_FLIGHT_DECK_LIBRARY_PATH} startIcon={<ArrowLeftIcon size={16} />} sx={{ mt: 3 }}>Back to the Library</Button>
    </Box>
  );
}

/** One address, one screen: the page, the item a link names and what was closed are all forgotten when the address changes. */
export default function FlightDeckPagePage() {
  const [params] = useSearchParams();
  return <PageScreen key={params.toString()} />;
}

function PageScreen() {
  const [params] = useSearchParams();
  const path = pagePathFrom(params.get("path"));
  const { configured, subState, retryIdentity } = useFlightDeckBasis();
  const routes = useRoutes();
  const gate = useFlightDeckAdminGate(true);
  const details = usePageDetails(path);
  const sections = usePageSections(path);
  const openLink = useOpenContent("page");
  const [chosen, setSelected] = useState<FlightDeckContent | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const route = path ? findRoute(routes.data, path) : undefined;
  // Whether a page is hidden is read from the page tree, so nothing of a page is shown until the tree has loaded.
  const routesFailed = routes.isError && !routes.data;
  const routesLoading = !routes.data && !routesFailed;
  // A hidden page is open to admins only: they see it with a note, everyone else is told it is hidden.
  const hidden = Boolean(route && route.isRouteVisible !== true);
  // Whether this person may be shown the page's content at all, which the hero, the item panel and a linked item all follow.
  const mayShow = !routesLoading && !routesFailed && route !== undefined && (!hidden || (!gate.isResolving && gate.isAdmin));

  // An address that names an item (?sectionId=12&contentId=345, as the notification emails carry it) opens that item once. A tile
  // on the page itself is found among the page's own links; anything else in its section.
  const linked = deepLinkFrom(params);
  const linkedTile = linked && mayShow ? (details.data?.routeContents ?? []).find((c) => c && c.contentId === linked.contentId) ?? null : null;
  const lookup = useLinkedContent(linked?.sectionId ?? null, linked?.contentId ?? null, Boolean(linked) && mayShow && !details.isPending && !linkedTile);
  const linkedItem = mayShow ? (linkedTile ?? lookup.data ?? null) : null;
  // The linked item is open until the panel is closed, once: closing it doesn't bring it back, and choosing another item replaces it.
  const [linkClosed, setLinkClosed] = useState(false);
  const selected = mayShow ? (chosen ?? (linkedItem && !linkClosed ? linkedItem : null)) : null;
  const [linkNoticeShown, setLinkNoticeShown] = useState(true);
  const linkLookupDone = Boolean(linked) && !details.isPending && !linkedItem && (linked?.sectionId === null || lookup.isSuccess || lookup.isError);

  // Set only when the page's own words and pictures may be shown, so a hidden page's title never shows before it is known to be open.
  let reveal = false;
  // Admins can switch off "Show the cards of the pages under it", which leaves out the row of tiles; a page that never had the switch set shows them.
  const showTiles = details.data?.isVisible !== false;
  const children = showTiles ? visibleChildren(route) : [];
  const links = (showTiles ? details.data?.routeContents ?? [] : []).filter((c) => c && typeof c.contentId === "number" && typeof c.description === "string" && openTargetOf(c) !== null);
  const title = details.data?.title?.trim() || route?.menuItem || path || "";
  const titleStyle = details.data?.customPageTheme?.title;

  let body: React.ReactNode;
  if (!configured) {
    body = (
      <Alert severity="info">
        Flight Deck isn&apos;t connected yet. Set <code>ONE_WSO2_SMART_SEARCH_BACKEND_URL</code> in <code>public/config.js</code> and reload.
      </Alert>
    );
  } else if (subState.status === "error") {
    body = <Alert severity="warning" action={<Button color="inherit" size="small" onClick={retryIdentity}>Retry</Button>}>Couldn&apos;t confirm who you are, so this page can&apos;t load yet.</Alert>;
  } else if (path === null) {
    body = <Unavailable text="That address isn't a Flight Deck page." />;
  } else if (routesFailed) {
    body = <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void routes.refetch()}>Retry</Button>}>Couldn&apos;t load the pages, so this page can&apos;t open yet.</Alert>;
  } else if (routesLoading) {
    body = <Box aria-busy="true" aria-label="Loading the page"><Skeleton variant="rectangular" height={240} sx={{ borderRadius: "20px" }} /></Box>;
  } else if (!route) {
    body = <Unavailable text="This page doesn't exist, or it isn't open to you." />;
  } else if (details.isError) {
    body = <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void details.refetch()}>Retry</Button>}>Couldn&apos;t load this page.</Alert>;
  } else if (details.data === null) {
    body = <Unavailable text="This page doesn't exist, or it isn't open to you." />;
  } else if (hidden && gate.isResolving) {
    body = <Box aria-busy="true" aria-label="Loading the page"><Skeleton variant="rectangular" height={240} sx={{ borderRadius: "20px" }} /></Box>;
  } else if (hidden && !gate.isAdmin) {
    body = <Unavailable text="This page is currently hidden." />;
  } else if (details.isPending) {
    body = <Box aria-busy="true" aria-label="Loading the page"><Skeleton variant="rectangular" height={240} sx={{ borderRadius: "20px" }} /></Box>;
  } else {
    reveal = true;
    body = (
      <>
        {hidden && (
          <Alert severity="warning" sx={{ mb: 3 }}>This page is currently hidden, so only admins can open it. It is not in the menu or on the page above it.</Alert>
        )}
        {linkLookupDone && linkNoticeShown && (
          <Alert severity={lookup.isError ? "warning" : "info"} onClose={() => setLinkNoticeShown(false)} sx={{ mb: 3 }}>
            {lookup.isError ? "Couldn't open the item from the link. Try the link again." : "The item in that link isn't on this page any more. It may have been moved, retired or deleted."}
          </Alert>
        )}
        {(children.length > 0 || links.length > 0) && (
          <Box component="section" aria-label="In this page" sx={{ mb: 5 }}>
            <Box role="list" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2 }}>
              {children.map((c, n) => (
                <Box key={`route-${c.routeId}`} role="listitem"><QuickTile row index={n} label={c.menuItem} icon={FolderIcon} tint="#FF7300" to={flightDeckPagePath(c.path)} /></Box>
              ))}
              {links.map((c, n) => (
                <Box key={`link-${c.contentId}`} role="listitem"><QuickTile row index={children.length + n} label={c.description} icon={LinkIcon} tint="#0284C7" onClick={() => openLink(c)} /></Box>
              ))}
            </Box>
          </Box>
        )}
        {sections.isError ? (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void sections.refetch()}>Retry</Button>}>Couldn&apos;t load this page&apos;s sections.</Alert>
        ) : sections.isPending ? (
          <Box aria-busy="true" aria-label="Loading sections"><SectionTitle title="Loading…" /><Skeleton variant="rectangular" height={200} sx={{ borderRadius: "20px" }} /></Box>
        ) : (
          (sections.data ?? []).map((s) => <PageSection key={s.sectionId} section={s} onOpen={setSelected} onProblem={setProblem} />)
        )}
        {!sections.isPending && !sections.isError && (sections.data ?? []).length === 0 && children.length === 0 && links.length === 0 && (
          <Typography color="text.secondary">Nothing on this page yet.</Typography>
        )}
      </>
    );
  }

  // Time is counted only for a page that is known and shown, never for an address that isn't a page or one this person can't see.
  usePageTimeTracker(reveal && path ? flightDeckPagePath(path) : null);

  return (
    <Box sx={{ position: "relative", flex: "1 0 auto", m: -3, p: 3, pb: 6, minWidth: 0, overflowX: "clip", ...NIGHT_CANVAS_SX }}>
      <ScrollToTop />
      <Button component={Link} to={SALES_FLIGHT_DECK_LIBRARY_PATH} startIcon={<ArrowLeftIcon size={16} />} sx={{ mb: 1.5 }}>Library</Button>
      {reveal && path !== null && title && (
        <FlightHero eyebrow="Flight Deck" title={hasStyle(titleStyle) ? <span style={cssOf(titleStyle)}>{title}</span> : title} scene={sceneFor(path)} variant="panel">
          {details.data?.description?.trim() && <Typography sx={{ maxWidth: 560, color: "rgba(226,232,240,.82)", overflowWrap: "anywhere" }} style={cssOf(details.data.customPageTheme?.description)}>{details.data.description.trim()}</Typography>}
        </FlightHero>
      )}
      {body}
      <ItemPanel surface="page" item={selected} onClose={() => { setSelected(null); setLinkClosed(true); }} onSelect={setSelected} onProblem={setProblem} />
      <Snackbar open={problem !== null} autoHideDuration={5000} onClose={() => setProblem(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity="error" variant="filled" onClose={() => setProblem(null)}>{problem}</Alert>
      </Snackbar>
      <HudBoot />
    </Box>
  );
}
