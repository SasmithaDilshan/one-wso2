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
import { Alert, Box, Button, Collapse, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@wso2/oxygen-ui";
import { TableIcon } from "@wso2/oxygen-ui-icons-react";
import { HttpError } from "@api/http";
import { CHART_SERIES_1, seriesColor } from "@components/charts/chartPalette";
import { useLiveScheme } from "@components/charts/useLiveScheme";
import type { CardScope } from "./cardScope";
import CardFilterButton from "./CardFilterButton";
import { formatCount, heatGrid, heatStrength, hourWindow, WEEKDAYS } from "./insightsMath";
import { CardBody, Footnote, OwnFilterChip, SectionCard } from "./kit";
import { useActivityHeatmap } from "./useInsights";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const pad = (h: number) => String(h).padStart(2, "0");
/** A colour at a strength from 0 to 1, as the same hex with an alpha, which lets the surface show through a faint square. */
const withAlpha = (hex: string, strength: number) => `${hex}${Math.round(strength * 255).toString(16).padStart(2, "0")}`;

export default function HeatmapCard({ scope }: { scope: CardScope }) {
  const q = useActivityHeatmap(scope.filters);
  const mode = useLiveScheme();
  const color = seriesColor(CHART_SERIES_1, mode);
  const [table, setTable] = useState(false);
  const notThere = q.isError && q.error instanceof HttpError && q.error.status === 404;

  return (
    <SectionCard
      exportId="heatmap"
      title="Activity by weekday and hour"
      subtitle="Content views, in your time zone"
      ownFilter={scope.own ? <OwnFilterChip onReset={() => scope.setOwn(null)} /> : undefined}
      action={<CardFilterButton scope={scope} name="Activity by weekday and hour" />}
    >
      {notThere ? (
        <Alert severity="info">The heat map needs a newer version of the Flight Deck backend than the one running now. The rest of this page is not affected.</Alert>
      ) : (
        <CardBody query={q} isEmpty={(d) => d.length === 0} empty="No content was viewed for these filters in this period.">
          {(cells) => {
            const grid = heatGrid(cells);
            return (
              <>
                <Typography variant="body2" sx={{ mb: 1.5 }}>
                  {grid.busiest ? (
                    <>Busiest: <b>{grid.busiest.day} {hourWindow(grid.busiest.hour)}</b> ({formatCount(grid.busiest.count)} {grid.busiest.count === 1 ? "view" : "views"})</>
                  ) : (
                    "No content was viewed in this period."
                  )}
                </Typography>
                <Box data-export-expand sx={{ overflowX: "auto", pb: 0.5 }}>
                  <Box role="img" aria-label={`Content views for each hour of each weekday. ${grid.busiest ? `Busiest: ${grid.busiest.day} ${hourWindow(grid.busiest.hour)}, ${grid.busiest.count} views.` : "No views."} The same numbers are in the table below.`} sx={{ minWidth: 620, display: "grid", gridTemplateColumns: "40px repeat(24, minmax(0, 1fr))", gap: "2px", alignItems: "center" }}>
                    {WEEKDAYS.map((day, d) => (
                      <Box key={day} sx={{ display: "contents" }}>
                        <Typography variant="caption" color="text.secondary">{day.slice(0, 3)}</Typography>
                        {HOURS.map((h) => {
                          const n = grid.counts[d][h];
                          return (
                            <Tooltip key={h} disableInteractive title={`${day} ${hourWindow(h)}: ${n === 0 ? "no views" : `${formatCount(n)} ${n === 1 ? "view" : "views"}`}`}>
                              <Box sx={{ height: 24, borderRadius: "4px", bgcolor: n === 0 ? "action.hover" : withAlpha(color, heatStrength(n, grid.max)) }} />
                            </Tooltip>
                          );
                        })}
                      </Box>
                    ))}
                    <Box />
                    {HOURS.map((h) => (
                      <Typography key={h} variant="caption" color="text.secondary" sx={{ fontSize: 10, textAlign: "center" }}>{h % 3 === 0 ? pad(h) : ""}</Typography>
                    ))}
                  </Box>
                </Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 1.5 }} aria-hidden>
                  <Typography variant="caption" color="text.secondary">Fewer</Typography>
                  {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                    <Box key={f} sx={{ width: 16, height: 10, borderRadius: "3px", bgcolor: f === 0 ? "action.hover" : withAlpha(color, heatStrength(f * grid.max, grid.max)) }} />
                  ))}
                  <Typography variant="caption" color="text.secondary">More</Typography>
                </Stack>
                <Footnote>
                  Each square adds up the content views in that hour on every such weekday in the period, so a longer period gives bigger numbers. Hours are taken in your current time zone for the whole period, so a change of daylight saving inside it moves some views by an hour.
                </Footnote>
                <Button size="small" startIcon={<TableIcon size={14} aria-hidden />} onClick={() => setTable((v) => !v)} aria-expanded={table} sx={{ mt: 1, textTransform: "none" }}>{table ? "Hide the table" : "Show as a table"}</Button>
                <Collapse in={table} unmountOnExit>
                  <Box data-export-expand sx={{ overflowX: "auto", mt: 1 }}>
                    <Table size="small" aria-label="Content views by weekday and hour">
                      <TableHead>
                        <TableRow>
                          <TableCell>Weekday</TableCell>
                          {HOURS.map((h) => <TableCell key={h} align="right" sx={{ px: 0.75 }}>{pad(h)}</TableCell>)}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {WEEKDAYS.map((day, d) => (
                          <TableRow key={day}>
                            <TableCell sx={{ fontWeight: 600 }}>{day}</TableCell>
                            {HOURS.map((h) => <TableCell key={h} align="right" sx={{ px: 0.75 }}>{grid.counts[d][h] === 0 ? "–" : formatCount(grid.counts[d][h])}</TableCell>)}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                </Collapse>
              </>
            );
          }}
        </CardBody>
      )}
    </SectionCard>
  );
}
