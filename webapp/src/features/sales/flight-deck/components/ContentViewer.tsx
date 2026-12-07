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

import { useEffect, useRef, useId } from "react";
import { Box, Button, CircularProgress, Dialog, IconButton, Stack, Typography } from "@wso2/oxygen-ui";
import { AlertCircleIcon, ExternalLinkIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import { useLinkCheck } from "../api/useLinkCheck";
import type { ContentSurface } from "../api/useFlightDeckHome";
import { useReportEngagement, useReportView } from "../api/useViewEvents";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { createViewTracker, VERIFIED_AFTER_SECONDS, VIEWER_SOURCE, VIEWER_UNFRAMED_SOURCE } from "../util/viewTracker";

const ACTIVE_WITHIN_MS = 120_000;
const MIN_VIEW_MS = 400;
import type { ViewerPlan } from "../util/viewerPlan";

type Showable = Extract<ViewerPlan, { kind: "frame" | "check" }>;

export default function ContentViewer({ item, plan, onClose, surface }: { item: FlightDeckContent; plan: Showable; onClose: () => void; /** The screen it was opened from, recorded with what the viewer reports. */ surface?: ContentSurface }) {
  const titleId = useId();
  const check = useLinkCheck(plan.kind === "check" ? plan.link : null);
  const report = useReportView();
  const frame = useRef<HTMLIFrameElement>(null);
  const reportEngagement = useReportEngagement();
  // Clicking into the frame takes focus from this page, so focus inside the frame counts as being there.
  const attention = useRef({ lastActivity: 0, frameFocused: false, pointerOver: false });
  const openedAt = useRef(0);
  const previewing = useRef(false);
  const tracker = useRef<ReturnType<typeof createViewTracker> | null>(null);
  const link = plan.kind === "frame" ? item.contentLink : plan.link;

  // Watching counts while the tab is showing and the person acted in the last two minutes or is working inside the frame.
  useEffect(() => {
    // A view whose preview isn't showing is not a preview view.
    const t = createViewTracker((r) => report(item, r.source === VIEWER_SOURCE && !previewing.current ? { ...r, source: VIEWER_UNFRAMED_SOURCE } : r, surface));
    tracker.current = t;
    openedAt.current = Date.now();
    attention.current.lastActivity = Date.now();
    const active = () => {
      attention.current.lastActivity = Date.now();
    };
    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const idle = Date.now() - attention.current.lastActivity;
      const inFrame = attention.current.frameFocused && document.hasFocus();
      if (idle < ACTIVE_WITHIN_MS || inFrame) t.tick(true);
      else attention.current.frameFocused = false;
    }, 1000);
    let blurCheck: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => {
      // Let the browser settle what has focus before deciding that it is the frame.
      blurCheck = setTimeout(() => {
        const inFrame = attention.current.pointerOver && document.activeElement?.tagName === "IFRAME" && document.hasFocus();
        attention.current.frameFocused = inFrame;
        if (inFrame) active();
      }, 100);
    };
    const onFocus = () => {
      attention.current.frameFocused = false;
      active();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") active();
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      clearTimeout(blurCheck);
      events.forEach((e) => window.removeEventListener(e, active));
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      // Closed within a blink of opening: the dev build running its effects twice, not a person who looked and left.
      if (Date.now() - openedAt.current >= MIN_VIEW_MS) t.close();
      tracker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.contentId]);

  const openInNewWindow = () => {
    const early = src !== null && (Date.now() - openedAt.current) / 1000 < VERIFIED_AFTER_SECONDS;
    reportEngagement(item, early, surface);
    tracker.current?.outlink();
    window.open(link, "_blank", "noopener,noreferrer");
  };

  const src = plan.kind === "frame" ? plan.src : check.data?.status === "SUCCESS" ? plan.link : null;
  useEffect(() => {
    previewing.current = src !== null;
  }, [src]);
  const checking = plan.kind === "check" && check.isPending;
  const refused = plan.kind === "check" && !checking && src === null;
  const reason = check.data?.status === "RESTRICTED" ? "This site doesn't allow itself to be shown inside another page." : "This link can't be reached right now, so it can't be shown here.";

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="lg" aria-labelledby={titleId} slotProps={{ paper: { sx: { height: "min(88vh, 900px)", display: "flex", flexDirection: "column" } } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 2, py: 1, borderBottom: 1, borderColor: "divider" }}>
        <Typography component="h2" id={titleId} sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 16, overflowWrap: "anywhere" }}>{item.description}</Typography>
        <Button size="small" variant="outlined" endIcon={<ExternalLinkIcon size={14} />} onClick={openInNewWindow}>Open in New Window</Button>
        <IconButton size="small" onClick={onClose} aria-label="Close the viewer"><XIcon size={18} /></IconButton>
      </Stack>
      <Box
        data-testid="viewer-body"
        onMouseEnter={() => { attention.current.pointerOver = true; }}
        onMouseLeave={() => { attention.current.pointerOver = false; }}
        sx={{ flex: 1, minHeight: 0, position: "relative", bgcolor: "action.hover" }}
      >
        {src ? (
          <Box
            component="iframe"
            ref={frame}
            title={item.description}
            src={src}
            allowFullScreen
            referrerPolicy={item.contentType === "youtube" ? "strict-origin-when-cross-origin" : "no-referrer"}
            sandbox="allow-same-origin allow-scripts allow-presentation allow-forms"
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          />
        ) : checking ? (
          <Stack aria-busy="true" aria-label="Checking the link" sx={{ height: "100%", alignItems: "center", justifyContent: "center", gap: 1.5 }}>
            <CircularProgress size={28} />
            <Typography variant="body2" color="text.secondary">Checking that it can be shown here…</Typography>
          </Stack>
        ) : refused ? (
          <Stack role="alert" sx={{ height: "100%", alignItems: "center", justifyContent: "center", gap: 1.5, textAlign: "center", p: 3 }}>
            <AlertCircleIcon size={32} aria-hidden />
            <Typography sx={{ fontWeight: 600 }}>{reason}</Typography>
            <Typography variant="body2" color="text.secondary">You can still open it in a new window.</Typography>
            <Button variant="contained" endIcon={<ExternalLinkIcon size={15} />} onClick={openInNewWindow}>Open in New Window</Button>
          </Stack>
        ) : null}
      </Box>
    </Dialog>
  );
}
