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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import type { JSX } from "react";
import { Box, Typography } from "@wso2/oxygen-ui";
import { n0 } from "../model/format";
import { usdWhole } from "./budgetFormat";
import { partColor, toneText, type BudgetPart } from "./budgetColors";


/** One bar for the budget: spent, upcoming trips and this trip. Any amount shows at least a sliver. A line with nothing left shows one full error bar. */
function Bar({ budget, spent, upcoming, trip, over }: { budget: number; spent: number; upcoming: number; trip?: number; over: boolean }): JSX.Element {
  const share = (n: number) => (budget > 0 && n > 0 ? Math.min(100, (n / budget) * 100) : 0);
  const s = share(spent);
  const u = Math.min(share(upcoming), 100 - s);
  const t = Math.min(share(trip ?? 0), 100 - s - u);
  const seg = (pct: number, part: BudgetPart) => (pct > 0 ? <Box aria-hidden sx={{ width: `${pct}%`, minWidth: 4, height: "100%", bgcolor: partColor(part), flexShrink: 1 }} /> : null);
  return (
    <Box sx={{ height: 12, borderRadius: 99, overflow: "hidden", display: "flex", gap: "1px", bgcolor: "action.selected" }}>
      {over ? (
        <Box aria-hidden sx={{ width: "100%", height: "100%", bgcolor: "error.main" }} />
      ) : (
        <>
          {seg(s, "spent")}
          {seg(u, "upcoming")}
          {seg(t, "trip")}
        </>
      )}
    </Box>
  );
}

function Stat({ label, value, part }: { label: string; value: string; part?: BudgetPart }): JSX.Element {
  return (
    <Box sx={{ minWidth: 0, bgcolor: "action.hover", borderRadius: 1.25, px: 1.5, py: 1.25 }}>
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
        {part ? (
          <Box component="span" aria-hidden sx={{ color: partColor(part), mr: 0.5 }}>
            ■
          </Box>
        ) : null}
        {label}
      </Typography>
      <Typography sx={{ fontSize: 15, fontWeight: 600, mt: 0.25, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
    </Box>
  );
}


/**
 * The answer first: what is left on the line, what this trip is about, one bar (spent so far, upcoming trips, this trip) and the four figures in a 2x2 grid, so no label is ever cut short in a dialog. Shared by the
 * allocation form's Travel Budget card and the approval popup, so both read the same. `nothingLeft` defaults to a line with nothing left (left of 0 or less).
 */
export default function BudgetAnswer({ budgetUsd, spentUsd, upcomingUsd, leftUsd, tripUsd, nothingLeft = leftUsd <= 0 }: { readonly budgetUsd: number; readonly spentUsd: number; readonly upcomingUsd: number; readonly leftUsd: number; readonly tripUsd?: number; readonly nothingLeft?: boolean }): JSX.Element {
  const trip = tripUsd;
  const short = !nothingLeft && trip !== undefined && trip > leftUsd;
  const tripText = trip === undefined ? undefined : usdWhole(trip);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 2 }}>
      <Box>
        <Typography sx={{ fontSize: 28, fontWeight: 600, lineHeight: 1.2, fontVariantNumeric: "tabular-nums", color: nothingLeft ? toneText("error") : undefined }}>
          {nothingLeft ? "Nothing left" : usdWhole(leftUsd)}
          <Box component="span" sx={{ ml: 1, fontSize: 16, fontWeight: 500, color: "text.secondary" }}>
            {nothingLeft ? "on this line" : "left"}
          </Box>
        </Typography>
        <Typography sx={{ fontSize: 13.5, color: "text.secondary", mt: 0.5 }}>
          {trip === undefined ? (
            "There are no past trips to estimate this trip from."
          ) : nothingLeft ? (
            <>
              {leftUsd < 0 ? (
                <>
                  The line is over by <strong>{usdWhole(-leftUsd)}</strong>.{" "}
                </>
              ) : null}
              This trip is about <strong>{tripText}</strong>.
            </>
          ) : short ? (
            <>
              This trip is about <strong>{tripText}</strong>, which is more than what is left.
            </>
          ) : (
            <>
              This trip is about <strong>{tripText}</strong>, so about <strong>{usdWhole(leftUsd - trip)}</strong> will be left.
            </>
          )}
        </Typography>
      </Box>
      <Box>
        <Bar budget={budgetUsd} spent={spentUsd} upcoming={upcomingUsd} trip={trip} over={nothingLeft} />
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.25, mt: 1.5 }}>
          <Stat label="Spent so far" value={n0(spentUsd)} part="spent" />
          <Stat label="Upcoming trips" value={n0(upcomingUsd)} part="upcoming" />
          <Stat label="This trip" value={tripText === undefined ? "—" : `about ${n0(trip ?? 0)}`} part="trip" />
          <Stat label="Budget" value={n0(budgetUsd)} />
        </Box>
      </Box>
    </Box>
  );
}
