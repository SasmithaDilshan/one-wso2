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
import { Box, Tooltip } from "@wso2/oxygen-ui";
import type { FlightDeckContent } from "../api/flightDeckTypes";

export default function ThumbRow({ items, cover, height = 68, onOpen }: { items: readonly FlightDeckContent[]; cover: (item: FlightDeckContent) => ReactNode; height?: number; onOpen?: (item: FlightDeckContent) => void }) {
  const frame = { position: "relative", display: "block", width: "100%", height, borderRadius: "14px", overflow: "hidden", border: 0, p: 0, boxShadow: 3 } as const;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1.25 }}>
      {items.map((i) =>
        onOpen ? (
          <Tooltip key={i.contentId} title={i.description}>
            <span style={{ display: "block", minWidth: 0 }}>
              <Box component="button" onClick={() => onOpen(i)} aria-label={`View ${i.description}`} sx={{ ...frame, cursor: "pointer", transition: "transform 200ms ease", "&:hover": { transform: "translateY(-3px)" } }}>
                {cover(i)}
              </Box>
            </span>
          </Tooltip>
        ) : (
          <Box key={i.contentId} aria-hidden data-testid="thumb" sx={frame}>{cover(i)}</Box>
        ),
      )}
    </Box>
  );
}
