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

import { useRef, useState } from "react";
import { Box, Card, Chip, IconButton, Skeleton, Stack, Typography } from "@wso2/oxygen-ui";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from "@wso2/oxygen-ui-icons-react";
import { FLIGHT } from "../flight/art";
import { SectionTitle } from "../flight/kit";
import { riseIn } from "../flight/motion";
import { useTestimonials } from "../api/useFlightDeckHome";
import type { FlightDeckTestimonial } from "../api/flightDeckTypes";
import { initialsOf, siteOf } from "../util/spotlight";

const SPOTLIGHT_MAX = 12;

function Logo({ t }: { t: FlightDeckTestimonial }) {
  // The address that failed, so a new logo address for the same customer is tried.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(t.logoUrl?.trim()) && failedUrl !== t.logoUrl;
  return (
    <Box sx={{ position: "relative", height: 130, display: "grid", placeItems: "center", overflow: "hidden", background: "linear-gradient(135deg, #fff5f0 0%, #ffe8d9 50%, #ffd4b8 100%)" }}>
      {showImage ? (
        <Box component="img" src={t.logoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(t.logoUrl ?? null)} sx={{ maxWidth: 100, maxHeight: 100, width: "auto", height: "auto", objectFit: "contain" }} />
      ) : (
        <Box aria-hidden sx={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", color: FLIGHT.flare }}>{initialsOf(t.name)}</Box>
      )}
      <Box aria-hidden sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 28, background: "linear-gradient(to top, rgba(255,255,255,.9), transparent)" }} />
    </Box>
  );
}

export function SpotlightCard({ t, index }: { t: FlightDeckTestimonial; index: number }) {
  const href = siteOf(t);
  const label = t.linkLabel?.trim() || "Visit Website";
  const shareable = Boolean(t.isShareable);
  return (
    <Card variant="outlined" sx={{ position: "relative", width: 240, height: "100%", ...riseIn(index), transition: "transform 200ms ease", "&:hover": { transform: "translateY(-3px)" } }}>
      <Chip label={shareable ? "Can share externally" : "Internal only"} size="small" variant="outlined" color={shareable ? "success" : "error"} sx={{ position: "absolute", top: 8, left: 8, zIndex: 3, height: 22, borderRadius: "10px", bgcolor: "transparent", fontSize: "0.625rem", fontWeight: 600, pointerEvents: "none" }} />
      <Logo t={t} />
      <Stack sx={{ alignItems: "center", textAlign: "center", px: 1.5, py: 1.25, gap: 0.25 }}>
        <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.3, overflowWrap: "anywhere" }}>{t.name}</Typography>
        {t.subTitle && <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{t.subTitle}</Typography>}
        {href && (
          <Box component="a" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${t.name}: ${label} (opens in a new tab)`} sx={{ mt: 0.25, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 0.5, color: FLIGHT.flare, fontSize: "0.78rem", fontWeight: 600, textDecoration: "none", overflowWrap: "anywhere", "&:hover": { textDecoration: "underline" } }}>
            {label}
            <ExternalLinkIcon size={13} aria-hidden />
          </Box>
        )}
      </Stack>
    </Card>
  );
}

export function SpotlightFrame({ onScroll, children }: { onScroll: (direction: number) => void; children: React.ReactNode }) {
  return (
    <Box component="section" aria-labelledby="home-spotlight" sx={{ mb: 5 }}>
      <SectionTitle
        id="home-spotlight"
        title="Customer Spotlight"
        sub="See how leading companies are transforming their sales performance"
        action={
          <Stack direction="row" spacing={1}>
            <IconButton aria-label="Scroll customers back" onClick={() => onScroll(-1)} sx={{ border: 1, borderColor: "divider", bgcolor: "background.paper" }}><ChevronLeftIcon size={18} /></IconButton>
            <IconButton aria-label="Scroll customers on" onClick={() => onScroll(1)} sx={{ bgcolor: "light-dark(#0D1A33, #E2E8F0)", color: "light-dark(#fff, #0D1A33)", "&:hover": { bgcolor: "light-dark(#1C2C4A, #fff)" } }}><ChevronRightIcon size={18} /></IconButton>
          </Stack>
        }
      />
      {children}
    </Box>
  );
}

export function SpotlightRow({ list, rowRef }: { list: readonly FlightDeckTestimonial[]; rowRef?: React.Ref<HTMLDivElement> }) {
  return (
    <Box ref={rowRef} role="list" aria-label="Customer Spotlight" sx={{ display: "flex", gap: 2, overflowX: "auto", scrollSnapType: "x mandatory", pb: 1.5, pt: 0.5, px: 0.5, mx: -0.5, "& > *": { scrollSnapAlign: "start", flexShrink: 0 } }}>
      {list.map((t, i) => <Box key={t.id} role="listitem"><SpotlightCard t={t} index={i} /></Box>)}
    </Box>
  );
}

export default function CustomerSpotlight() {
  const { data, isPending } = useTestimonials();
  const row = useRef<HTMLDivElement>(null);
  const list = (data ?? []).slice(0, SPOTLIGHT_MAX);
  if (!isPending && list.length === 0) return null;
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * 520, behavior: "smooth" });
  return (
    <SpotlightFrame onScroll={scroll}>
      {isPending ? (
        <Box aria-busy="true" aria-label="Loading customers" sx={{ display: "flex", gap: 2, overflow: "hidden" }}>
          {[0, 1, 2, 3, 4].map((k) => <Skeleton key={k} variant="rectangular" width={240} height={215} sx={{ flexShrink: 0, borderRadius: "20px" }} />)}
        </Box>
      ) : (
        <SpotlightRow list={list} rowRef={row} />
      )}
    </SpotlightFrame>
  );
}
