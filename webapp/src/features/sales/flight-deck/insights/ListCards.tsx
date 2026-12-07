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

import { useState, type ReactNode } from "react";
import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@wso2/oxygen-ui";
import { CHART_SERIES_1, seriesColor } from "@components/charts/chartPalette";
import { useLiveScheme } from "@components/charts/useLiveScheme";
import type { CardScope } from "./cardScope";
import CardFilterButton from "./CardFilterButton";
import { formatCount, formatDuration, hourWindow, peakDays } from "./insightsMath";
import { CardBody, Footnote, OwnFilterChip, SectionCard } from "./kit";
import type { ContentSort, LeaderSort, RegionSort, Visitor } from "./insightsTypes";
import { useLeaderboard, usePeakActivity, useRegional, useTopContent, useTopSearches } from "./useInsights";
import VisitorsDialog from "./VisitorsDialog";
import { useReportView } from "./exportView";

interface WhoOpen {
  title: string;
  subtitle: string;
  visitors: Visitor[];
  count: number;
}

function SortToggle<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <ToggleButtonGroup exclusive size="small" aria-label={label} value={value} onChange={(_, v: T | null) => v && onChange(v)} sx={{ "& .MuiToggleButton-root": { px: 1.25, py: 0.25, textTransform: "none", fontSize: 12.5 } }}>
      {options.map((o) => <ToggleButton key={o.id} value={o.id}>{o.label}</ToggleButton>)}
    </ToggleButtonGroup>
  );
}

const head = (text: string, tip: string, bold = false): ReactNode => (
  <Tooltip title={tip} placement="top" arrow><Box component="span" sx={{ cursor: "help", fontWeight: bold ? 700 : undefined, borderBottom: "1px dotted", borderColor: "text.disabled" }}>{text}</Box></Tooltip>
);

function PeopleLink({ n, onClick, label }: { n: number; onClick: () => void; label: string }) {
  if (n === 0) return <>0</>;
  return (
    <Box component="button" type="button" onClick={onClick} aria-label={label} sx={{ font: "inherit", color: "primary.main", bgcolor: "transparent", border: 0, p: 0, cursor: "pointer", textDecoration: "underline", textDecorationStyle: "dotted", "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}>
      {formatCount(n)}
    </Box>
  );
}

const Rank = ({ n }: { n: number }) => <TableCell sx={{ width: 32, color: "text.secondary", fontWeight: 700 }}>{n}</TableCell>;

export function TopContentCard({ scope }: { scope: CardScope }) {
  const [sort, setSort] = useState<ContentSort>("totalViews");
  const q = useTopContent(scope.filters, sort);
  useReportView("content", sort);
  const [who, setWho] = useState<WhoOpen | null>(null);
  return (
    <SectionCard
      exportId="content"
      title="Most viewed content"
      subtitle="Top 10"
      ownFilter={scope.own ? <OwnFilterChip onReset={() => scope.setOwn(null)} /> : undefined}
      action={
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <SortToggle label="Rank by" value={sort} onChange={setSort} options={[{ id: "totalViews", label: "By views" }, { id: "uniqueViews", label: "By people" }]} />
          <CardFilterButton scope={scope} name="Most viewed content" />
        </Stack>
      }
    >
      <CardBody query={q} isEmpty={(d) => d.length === 0} empty="No content was opened for these filters in this period.">
        {(rows) => (
          <Box data-export-expand sx={{ overflowX: "auto" }}>
            <Table size="small" aria-label="Most viewed content">
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>Content</TableCell>
                  <TableCell align="right">{head("Previews", "Opened in the preview and watched for at least 10 seconds. Content that couldn't be shown in the preview isn't counted here.")}</TableCell>
                  <TableCell align="right">{head("Links", "Opened in a new tab, including from the Open in New Window button.")}</TableCell>
                  <TableCell align="right">{head("Views", "Times this content was opened. A preview that was also opened in a new tab is still one view.", sort === "totalViews")}</TableCell>
                  <TableCell align="right">{head("People", "Different people who opened it. Click a number to see who.", sort === "uniqueViews")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={r.contentId} hover>
                    <Rank n={i + 1} />
                    <TableCell sx={{ maxWidth: 260 }}><Tooltip title={r.title} placement="top-start"><Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{r.title}</Typography></Tooltip></TableCell>
                    <TableCell align="right">{formatCount(r.previewClicks)}</TableCell>
                    <TableCell align="right">{formatCount(r.outlinkClicks)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "totalViews" ? 700 : 400 }}>{formatCount(r.totalViews)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "uniqueViews" ? 700 : 400 }}>
                      <PeopleLink n={r.uniqueViews} label={`See the ${r.uniqueViews} people who opened ${r.title}`} onClick={() => setWho({ title: r.title, subtitle: "People who opened this content", visitors: r.visitors, count: r.uniqueViews })} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </CardBody>
      <Footnote>Content that has been removed or hidden isn&apos;t listed.</Footnote>
      {who && <VisitorsDialog {...who} onClose={() => setWho(null)} />}
    </SectionCard>
  );
}

export function LeaderboardCard({ scope }: { scope: CardScope }) {
  const [chosen, setChosen] = useState<LeaderSort>("actions");
  const sort: LeaderSort = !scope.showTime && chosen === "avgTimeSpentSeconds" ? "actions" : chosen;
  const q = useLeaderboard(scope.filters, sort);
  useReportView("leaders", sort);
  const options: { id: LeaderSort; label: string }[] = [{ id: "actions", label: "By actions" }, { id: "visits", label: "By visits" }, ...(scope.showTime ? [{ id: "avgTimeSpentSeconds" as const, label: "By time" }] : [])];
  return (
    <SectionCard
      exportId="leaders"
      title="Most active people"
      subtitle="Top 10"
      ownFilter={scope.own ? <OwnFilterChip onReset={() => scope.setOwn(null)} /> : undefined}
      action={
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <SortToggle label="Rank by" value={sort} onChange={setChosen} options={options} />
          <CardFilterButton scope={scope} name="Most active people" />
        </Stack>
      }
    >
      <CardBody query={q} isEmpty={(d) => d.length === 0} empty="No one else was active for these filters in this period.">
        {(rows) => (
          <Box data-export-expand sx={{ overflowX: "auto" }}>
            <Table size="small" aria-label="Most active people">
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>Person</TableCell>
                  <TableCell align="right" sx={{ fontWeight: sort === "visits" ? 700 : undefined }}>Visits</TableCell>
                  <TableCell align="right" sx={{ fontWeight: sort === "actions" ? 700 : undefined }}>Actions</TableCell>
                  {scope.showTime && <TableCell align="right" sx={{ fontWeight: sort === "avgTimeSpentSeconds" ? 700 : undefined }}>Time per visit</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={r.userEmail || i} hover>
                    <Rank n={i + 1} />
                    <TableCell sx={{ maxWidth: 260 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{r.userName}</Typography>
                      <Typography variant="caption" color="text.secondary" component="div" noWrap>{r.userEmail}{r.region ? ` · ${r.region}` : ""}</Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "visits" ? 700 : 400 }}>{formatCount(r.visits)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "actions" ? 700 : 400 }}>{formatCount(r.actions)}</TableCell>
                    {scope.showTime && <TableCell align="right" sx={{ fontWeight: sort === "avgTimeSpentSeconds" ? 700 : 400 }}>{formatDuration(r.avgTimeSpentSeconds)}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </CardBody>
      <Footnote>Admins and the analytics viewer group are not counted in this list, though their activity is in the other cards. It shows use of Flight Deck, not sales results.</Footnote>
    </SectionCard>
  );
}

export function RegionalCard({ scope }: { scope: CardScope }) {
  const [chosen, setChosen] = useState<RegionSort>("totalVisits");
  const sort: RegionSort = !scope.showTime && chosen === "avgTimeSpentSeconds" ? "totalVisits" : chosen;
  const q = useRegional(scope.filters, sort);
  useReportView("regions", sort);
  const [who, setWho] = useState<WhoOpen | null>(null);
  const options: { id: RegionSort; label: string }[] = [{ id: "totalVisits", label: "By visits" }, { id: "uniqueVisits", label: "By people" }, { id: "actions", label: "By actions" }, ...(scope.showTime ? [{ id: "avgTimeSpentSeconds" as const, label: "By time" }] : [])];
  return (
    <SectionCard
      exportId="regions"
      title="Teams and regions"
      subtitle="Every team and region with activity"
      ownFilter={scope.own ? <OwnFilterChip onReset={() => scope.setOwn(null)} /> : undefined}
      action={
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <SortToggle label="Rank by" value={sort} onChange={setChosen} options={options} />
          <CardFilterButton scope={scope} name="Teams and regions" />
        </Stack>
      }
    >
      <CardBody query={q} isEmpty={(d) => d.length === 0} empty="No team or region had activity for these filters in this period.">
        {(rows) => (
          <Box data-export-expand sx={{ overflowX: "auto" }}>
            <Table size="small" aria-label="Teams and regions">
              <TableHead>
                <TableRow>
                  <TableCell>Team or region</TableCell>
                  <TableCell align="right" sx={{ fontWeight: sort === "uniqueVisits" ? 700 : undefined }}>People</TableCell>
                  <TableCell align="right" sx={{ fontWeight: sort === "totalVisits" ? 700 : undefined }}>Visits</TableCell>
                  <TableCell align="right" sx={{ fontWeight: sort === "actions" ? 700 : undefined }}>Actions</TableCell>
                  {scope.showTime && <TableCell align="right" sx={{ fontWeight: sort === "avgTimeSpentSeconds" ? 700 : undefined }}>Time per visit</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.region} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{r.region}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "uniqueVisits" ? 700 : 400 }}>
                      <PeopleLink n={r.uniqueVisits} label={`See the ${r.uniqueVisits} people in ${r.region}`} onClick={() => setWho({ title: r.region, subtitle: "People with activity in this team or region", visitors: r.visitors, count: r.uniqueVisits })} />
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "totalVisits" ? 700 : 400 }}>{formatCount(r.totalVisits)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: sort === "actions" ? 700 : 400 }}>{formatCount(r.actions)}</TableCell>
                    {scope.showTime && <TableCell align="right" sx={{ fontWeight: sort === "avgTimeSpentSeconds" ? 700 : 400 }}>{formatDuration(r.avgTimeSpentSeconds)}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </CardBody>
      <Footnote>People are listed under the team or region on their profile. Each region is matched exactly, so UK, EU and UK &amp; EU are separate rows.</Footnote>
      {who && <VisitorsDialog {...who} onClose={() => setWho(null)} />}
    </SectionCard>
  );
}

export function PeakCard({ scope }: { scope: CardScope }) {
  const q = usePeakActivity(scope.filters);
  const mode = useLiveScheme();
  const color = seriesColor(CHART_SERIES_1, mode);
  return (
    <SectionCard
      exportId="peak"
      title="Busiest hour of each weekday"
      subtitle="By content views"
      ownFilter={scope.own ? <OwnFilterChip onReset={() => scope.setOwn(null)} /> : undefined}
      action={<CardFilterButton scope={scope} name="Busiest hour of each weekday" />}
    >
      <CardBody query={q} isEmpty={(d) => d.length === 0} empty="No content was viewed for these filters in this period.">
        {(rows) => {
          const week = peakDays(rows);
          const max = Math.max(1, ...week.map((d) => d.peak?.visitCount ?? 0));
          return (
            <Stack spacing={1} role="list" aria-label="Busiest hour of each weekday">
              {week.map(({ day, peak }) => (
                <Stack key={day} role="listitem" direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Typography variant="body2" sx={{ width: { xs: 84, sm: 92 }, flexShrink: 0, fontWeight: 600 }}>{day}</Typography>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ height: 10, borderRadius: "0 4px 4px 0", bgcolor: "action.hover" }}>
                      {peak && <Box sx={{ height: "100%", width: `${Math.max(2, (peak.visitCount / max) * 100)}%`, bgcolor: color, borderRadius: "0 4px 4px 0" }} />}
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ width: { xs: 112, sm: 150 }, flexShrink: 0, textAlign: "right", fontSize: { xs: 12, sm: 14 } }}>
                    {peak ? <><Box component="span" sx={{ fontWeight: 700 }}>{hourWindow(peak.peakHour)}</Box> <Box component="span" color="text.secondary">· {formatCount(peak.visitCount)}</Box></> : <Box component="span" color="text.secondary">No views</Box>}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          );
        }}
      </CardBody>
      <Footnote>The hour with the most content views on that weekday, in your time zone. Each count adds up every such weekday in the period, so a longer period gives bigger numbers.</Footnote>
    </SectionCard>
  );
}

export function SearchesCard({ scope }: { scope: CardScope }) {
  const q = useTopSearches(scope.filters);
  const mode = useLiveScheme();
  const color = seriesColor(CHART_SERIES_1, mode);
  return (
    <SectionCard
      exportId="searches"
      title="Most searched tags"
      subtitle="Top 10"
      ownFilter={scope.own ? <OwnFilterChip onReset={() => scope.setOwn(null)} /> : undefined}
      action={<CardFilterButton scope={scope} name="Most searched tags" />}
    >
      <CardBody query={q} isEmpty={(d) => d.length === 0} empty="No searches matched a tag for these filters in this period.">
        {(rows) => {
          const max = Math.max(1, ...rows.map((r) => r.searchCount));
          return (
            <Stack spacing={1.5} role="list" aria-label="Most searched tags">
              {rows.map((r) => (
                <Box key={r.searchTerm} role="listitem">
                  <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "baseline" }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{r.searchTerm}</Typography>
                    <Typography variant="body2" sx={{ flexShrink: 0 }}><Box component="span" sx={{ fontWeight: 700 }}>{formatCount(r.searchCount)}</Box> <Box component="span" color="text.secondary">· {formatCount(r.uniqueSearchCount)} {r.uniqueSearchCount === 1 ? "person" : "people"}</Box></Typography>
                  </Stack>
                  <Box sx={{ mt: 0.5, height: 6, borderRadius: "0 3px 3px 0", bgcolor: "action.hover" }}>
                    <Box sx={{ height: "100%", width: `${Math.max(2, (r.searchCount / max) * 100)}%`, bgcolor: color, borderRadius: "0 3px 3px 0" }} />
                  </Box>
                </Box>
              ))}
            </Stack>
          );
        }}
      </CardBody>
      <Footnote>Only searches that match a tag name are counted, so free-text searches don&apos;t appear here.</Footnote>
    </SectionCard>
  );
}
