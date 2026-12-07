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

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Box, Button, Slider, Stack, Typography } from "@wso2/oxygen-ui";
import type { CropSizing } from "../api/flightDeckTypes";
import { clampView, cropOf, scaleOf, validFrame, viewOf, ZOOM_MAX, ZOOM_MIN, type Frame, type View } from "../util/cropImage";

const BOX_HEIGHT = 200;
const VIEW_HEIGHT = 400;

export default function ImageCropper({ src, value, onChange }: { src: string; value: CropSizing | null; onChange: (crop: CropSizing | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<View>({ zoom: ZOOM_MIN, dx: 0, dy: 0 });
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const placed = useRef(false);

  useEffect(() => {
    setSize(null);
    setFailed(false);
    placed.current = false;
    setView({ zoom: ZOOM_MIN, dx: 0, dy: 0 });
  }, [src]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setBoxWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const frame: Frame | null = size && boxWidth > 0 ? { boxWidth, boxHeight: BOX_HEIGHT, imageWidth: size.w, imageHeight: size.h } : null;

  useEffect(() => {
    if (!frame || placed.current) return;
    placed.current = true;
    setView(viewOf(frame, value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame?.boxWidth, frame?.imageWidth, frame?.imageHeight]);

  const apply = (next: View) => {
    if (!frame || !validFrame(frame)) return;
    const clamped = clampView(frame, next);
    setView(clamped);
    onChange(cropOf(frame, clamped));
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, dx: view.dx, dy: view.dy };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) apply({ zoom: view.zoom, dx: d.dx + e.clientX - d.x, dy: d.dy + e.clientY - d.y });
  };
  const onUp = () => { drag.current = null; };
  // The arrow keys move the picture, ten pixels at a time (forty with Shift), through the same clamped path as dragging.
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 10;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!move) return;
    e.preventDefault();
    apply({ zoom: view.zoom, dx: view.dx + move[0], dy: view.dy + move[1] });
  };

  const s = frame ? scaleOf(frame, view.zoom) : 0;
  const top = (VIEW_HEIGHT - BOX_HEIGHT) / 2;
  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>Image preview &amp; crop</Typography>
      <Box
        ref={box}
        role="group"
        tabIndex={0}
        aria-label="The banner picture: drag to move it, or use the arrow keys"
        onKeyDown={onKey}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        sx={{ position: "relative", width: "100%", height: VIEW_HEIGHT, overflow: "hidden", borderRadius: 1.5, border: 1, borderColor: "divider", bgcolor: "action.hover", cursor: "grab", touchAction: "none", userSelect: "none" }}
      >
        <Box
          component="img"
          src={src}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onError={() => setFailed(true)}
          sx={frame ? { position: "absolute", maxWidth: "none", width: frame.imageWidth * s, height: frame.imageHeight * s, left: boxWidth / 2 + view.dx - (frame.imageWidth * s) / 2, top: VIEW_HEIGHT / 2 + view.dy - (frame.imageHeight * s) / 2 } : { position: "absolute", visibility: "hidden" }}
        />
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            top,
            height: BOX_HEIGHT,
            border: "1px solid rgba(255,255,255,.85)",
            boxShadow: "0 0 0 9999px rgba(0,0,0,.5)",
            pointerEvents: "none",
            backgroundImage: "linear-gradient(to right, transparent 33.2%, rgba(255,255,255,.5) 33.3%, transparent 33.5%, transparent 66.5%, rgba(255,255,255,.5) 66.6%, transparent 66.8%), linear-gradient(to bottom, transparent 33.2%, rgba(255,255,255,.5) 33.3%, transparent 33.5%, transparent 66.5%, rgba(255,255,255,.5) 66.6%, transparent 66.8%)",
          }}
        />
      </Box>
      {failed && <Typography variant="caption" color="error">The picture could not be loaded here, so it can&apos;t be cropped.</Typography>}
      <Stack direction="row" spacing={2} sx={{ alignItems: "center", mt: 1 }}>
        <Typography variant="body2" sx={{ minWidth: 48 }}>Zoom</Typography>
        <Slider size="small" min={ZOOM_MIN} max={ZOOM_MAX} step={0.05} value={view.zoom} disabled={!frame} onChange={(_, z) => apply({ ...view, zoom: Number(z) })} aria-label="Zoom the picture" />
        <Button size="small" sx={{ flexShrink: 0, whiteSpace: "nowrap" }} disabled={value === null} onClick={() => { setView({ zoom: ZOOM_MIN, dx: 0, dy: 0 }); onChange(null); }}>Reset crop</Button>
      </Stack>
    </Box>
  );
}
