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

import { useState, type JSX, type ReactNode } from "react";
import { Alert, Box, Button, Skeleton, TextField, Typography } from "@wso2/oxygen-ui";
import type { BudgetSummary, SummaryLine } from "../api/engagementTypes";
import { usePeopleFaces } from "../api/usePeopleFaces";
import { Empty } from "../components/ListCard";
import { n0, plural } from "../model/format";
import BudgetHolders from "./BudgetHolders";
import { InfoTip } from "./BudgetHelp";
import { usdWhole } from "./budgetFormat";
import { useListView } from "../model/useListView";
import { partColor, toneText, type ModeTheme } from "./budgetColors";
import { groupLines, usageState, usedOf, type LineGroup, type UsageState } from "./overviewModel";

/**
 * A share of the budget, rounded the way that agrees with the state beside it: down, except above 100% where it rounds up so "over budget" never reads
 * 100%. Anything above zero but below 1% reads "less than 1%", never 0%.
 */
const percentText = (n: number): string => (n > 0 && n < 1 ? "less than 1%" : `${n > 100 ? Math.ceil(n) : Math.floor(n)}%`);
const usedFigure = (f: { readonly spentUsd: number; readonly upcomingUsd: number }): string => (usedOf(f) > 0 ? n0(usedOf(f)) : "—");
const spentColor = partColor("spent");
const upcomingColor = partColor("upcoming");
const stateColor = (state: UsageState) => (state === "over" ? toneText("error") : state === "nearly" ? toneText("warning") : undefined);

/** A bar for what is used. Normal splits spent from upcoming trips. From 80% it takes the warning colour, above 100% the error colour. Any use shows at least a sliver, also against a budget of 0. */
function UsageBar({ state, spentUsd, upcomingUsd, budgetUsd, usedPercent }: { state: UsageState; spentUsd: number; upcomingUsd: number; budgetUsd: number; usedPercent: number }): JSX.Element {
  // A budget of 0 has no proportion: any use shows as a sliver (minWidth), spent first.
  const share = (n: number) => (n <= 0 ? 0 : budgetUsd > 0 ? Math.min(100, (n / budgetUsd) * 100) : 1);
  const spentShare = share(spentUsd);
  const upcomingShare = Math.min(share(upcomingUsd), 100 - spentShare);
  const seg = (pct: number, bg: (t: ModeTheme) => string) => (pct > 0 ? <Box aria-hidden sx={{ width: `${pct}%`, minWidth: 4, height: "100%", bgcolor: bg, flexShrink: 1 }} /> : null);
  return (
    <Box sx={{ height: 8, borderRadius: 99, overflow: "hidden", display: "flex", gap: "1px", bgcolor: "action.selected" }}>
      {state === "over" ? (
        <Box aria-hidden sx={{ width: "100%", height: "100%", bgcolor: "error.main" }} />
      ) : state === "nearly" ? (
        <Box aria-hidden sx={{ width: `${Math.min(100, usedPercent)}%`, minWidth: 4, height: "100%", bgcolor: "warning.main" }} />
      ) : (
        <>
          {seg(spentShare, spentColor)}
          {seg(upcomingShare, upcomingColor)}
        </>
      )}
    </Box>
  );
}


const WORD: Readonly<Record<UsageState, string>> = { none: "Not used yet", normal: "", nearly: " · nearly used", over: " · over budget" };

/** "86% · nearly used", "106% · over budget", "Not used yet". The words always go with the colour. */
function UsedText({ f }: { readonly f: Pick<SummaryLine, "spentUsd" | "upcomingUsd" | "usedPercent"> }): JSX.Element {
  const state = usageState(f);
  return (
    <Box component="span" sx={{ fontSize: 12.5, color: stateColor(state) ?? "text.secondary", fontWeight: state === "nearly" || state === "over" ? 600 : 400, fontVariantNumeric: "tabular-nums" }}>
      {state === "none" ? WORD.none : `${percentText(f.usedPercent)}${WORD[state]}`}
    </Box>
  );
}

const Swatch = ({ color }: { readonly color: (t: ModeTheme) => string }) => (
  <Box component="span" aria-hidden sx={{ color, mr: 0.5 }}>
    ■
  </Box>
);

/** The three headline cards: the budget, what is used (one bar, spent and upcoming trips) and what is left, with the allocations waiting for approval. */
function Cards({ summary, showAwaiting }: { readonly summary: BudgetSummary; readonly showAwaiting: boolean }): JSX.Element {
  const t = summary.totals;
  const waiting = showAwaiting ? t.awaitingApprovalCount : 0;
  const card = (label: string, children: ReactNode) => (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1.75, p: 2.25, minWidth: 0 }}>
      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{label}</Typography>
      {children}
    </Box>
  );
  const big = { fontSize: 24, fontWeight: 600, mt: 0.5, fontVariantNumeric: "tabular-nums" } as const;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" }, gap: 2, mb: 2.5 }}>
      {card(
        "Budget",
        <>
          <Typography sx={big}>{usdWhole(t.budgetUsd)}</Typography>
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.75 }}>{plural(summary.lines.length, "budget line")}</Typography>
        </>,
      )}
      {card(
        "Used",
        <>
          <Typography sx={big}>
            {usdWhole(usedOf(t))}
            <Box component="span" sx={{ ml: 1, fontSize: 15, fontWeight: 500, color: "text.secondary" }}>{percentText(t.usedPercent)}</Box>
          </Typography>
          <Box sx={{ mt: 1.25 }}>
            <UsageBar state={usedOf(t) > 0 ? "normal" : "none"} spentUsd={t.spentUsd} upcomingUsd={t.upcomingUsd} budgetUsd={t.budgetUsd} usedPercent={t.usedPercent} />
          </Box>
          <Typography component="div" sx={{ fontSize: 12.5, mt: 1, color: "text.secondary", display: "flex", flexWrap: "wrap", columnGap: 2 }}>
            <span>
              <Swatch color={spentColor} />
              {`Spent so far ${n0(t.spentUsd)}`}
            </span>
            <span>
              <Swatch color={upcomingColor} />
              {`Upcoming trips ${n0(t.upcomingUsd)}`}
            </span>
          </Typography>
        </>,
      )}
      {card(
        "Left",
        <>
          <Typography sx={{ ...big, color: t.leftUsd < 0 ? stateColor("over") : undefined }}>{t.leftUsd < 0 ? `${usdWhole(-t.leftUsd)} over budget` : usdWhole(t.leftUsd)}</Typography>
          {waiting > 0 ? (
            <Typography sx={{ fontSize: 12.5, mt: 0.75, color: toneText("warning") }}>
              {`${plural(waiting, "allocation")} ${waiting === 1 ? "is" : "are"} waiting for approval (${usdWhole(t.awaitingApprovalUsd)})`}
            </Typography>
          ) : null}
        </>,
      )}
    </Box>
  );
}

// Wide: line, used bar, then Budget, Used and Left. Narrow: the line and bar fill the width and the three figures sit under them, each labelled.
const GRID = { xs: "repeat(3, minmax(0, 1fr))", md: "minmax(0, 2.4fr) minmax(0, 2fr) 96px 96px 96px" } as const;
const WIDE = { xs: "1 / -1", md: "auto" } as const;

function Figure({ label, value, color }: { readonly label: string; readonly value: string; readonly color?: ReturnType<typeof stateColor> }): JSX.Element {
  return (
    <Box sx={{ textAlign: { xs: "left", md: "right" }, fontSize: 14, fontVariantNumeric: "tabular-nums", color, minWidth: 0 }}>
      <Box component="span" sx={{ display: { xs: "block", md: "none" }, fontSize: 12, color: "text.secondary" }}>{label}</Box>
      {value}
    </Box>
  );
}

function Approval({ line }: { readonly line: SummaryLine }): JSX.Element {
  return !line.approvalRequired ? (
    <>No approval needed</>
  ) : line.holderEmails.length === 0 ? (
    <>Approval needed, no owner set</>
  ) : (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: 0.75 }}>
      Approval by <BudgetHolders emails={line.holderEmails} />
    </Box>
  );
}

function Detail({ line, showAwaiting }: { readonly line: SummaryLine; readonly showAwaiting: boolean }): JSX.Element {
  const item = (label: string, help: "spent" | "upcoming" | "left" | "awaiting", value: string, color?: ReactNode) => (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 0.75, fontSize: 14 }}>
      <Box component="span" sx={{ color: "text.secondary" }}>
        {color}
        {label}
        <InfoTip figure={help} />
      </Box>
      <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>{value}</Box>
    </Box>
  );
  return (
    <Box role="region" aria-label={`${line.name} details`} sx={{ px: 2, pb: 1.5, pt: 0.5, borderTop: 1, borderColor: "divider", bgcolor: "action.hover" }}>
      <Box sx={{ maxWidth: 420 }}>
        {item("Spent so far", "spent", usdWhole(line.spentUsd), <Swatch color={spentColor} />)}
        {item("Upcoming trips", "upcoming", usdWhole(line.upcomingUsd), <Swatch color={upcomingColor} />)}
        {showAwaiting && line.awaitingApprovalCount > 0 ? item("Waiting for approval", "awaiting", `${plural(line.awaitingApprovalCount, "allocation")} · ${usdWhole(line.awaitingApprovalUsd)}`) : null}
        {item("Left", "left", usdWhole(line.leftUsd))}
      </Box>
      {line.approvalRequired ? <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.75 }}>When the line has nothing left, a special approval is also needed.</Typography> : null}
    </Box>
  );
}

/** A full-width button laid out on the table grid: a line's row or a group's header. */
const ROW_BUTTON_SX = {
  font: "inherit", color: "inherit", border: 0, m: 0, cursor: "pointer", display: "grid", gridTemplateColumns: GRID, columnGap: 2.5, rowGap: 1, alignItems: "center",
  textAlign: "left", width: "100%", boxSizing: "border-box", px: 2, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
} as const;

function Row({ line, open, onToggle, showAwaiting }: { line: SummaryLine; open: boolean; onToggle: () => void; showAwaiting: boolean }): JSX.Element {
  const state = usageState(line);
  return (
    <Box sx={{ borderTop: 1, borderColor: "divider" }}>
      <Box
        component="button"
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        sx={{ ...ROW_BUTTON_SX, background: "none", py: 1.5, bgcolor: open ? "action.selected" : undefined, "&:hover": { bgcolor: "action.hover" } }}
      >
        <Box sx={{ minWidth: 0, gridColumn: WIDE }}>
          <Typography sx={{ fontSize: 14.5, fontWeight: 500 }}>{`${line.name}${line.status === "Retired" ? " (Retired)" : ""}`}</Typography>
          <Typography component="div" sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.25 }}>
            <Approval line={line} />
          </Typography>
        </Box>
        <Box sx={{ minWidth: 0, gridColumn: WIDE }}>
          <Box sx={{ mb: 0.5, textAlign: "right" }}>
            <UsedText f={line} />
          </Box>
          <UsageBar state={state} spentUsd={line.spentUsd} upcomingUsd={line.upcomingUsd} budgetUsd={line.budgetUsd} usedPercent={line.usedPercent} />
        </Box>
        <Figure label="Budget" value={n0(line.budgetUsd)} />
        <Figure label="Used" value={usedFigure(line)} />
        <Figure label="Left" value={n0(line.leftUsd)} color={line.leftUsd < 0 ? stateColor("over") : undefined} />
      </Box>
      {open ? <Detail line={line} showAwaiting={showAwaiting} /> : null}
    </Box>
  );
}

function GroupHeader({ g, open, onToggle }: { g: LineGroup; open: boolean; onToggle: () => void }): JSX.Element {
  return (
    <Box
      component="button"
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      sx={{ ...ROW_BUTTON_SX, borderTop: 1, borderColor: "divider", py: 1.25, bgcolor: "action.hover", fontWeight: 600, fontSize: 14, "&:hover": { bgcolor: "action.selected" } }}
    >
      <Box sx={{ gridColumn: WIDE }}>
        <span aria-hidden>{open ? "▾ " : "▸ "}</span>
        {g.name}
        <Box component="span" sx={{ ml: 1, fontWeight: 400, fontSize: 12.5, color: "text.secondary" }}>{plural(g.lines.length, "line")}</Box>
      </Box>
      <Box sx={{ gridColumn: WIDE }}>
        <UsageBar state={usedOf(g) > 0 ? "normal" : "none"} spentUsd={g.spentUsd} upcomingUsd={g.upcomingUsd} budgetUsd={g.budgetUsd} usedPercent={g.usedPercent} />
      </Box>
      <Figure label="Budget" value={n0(g.budgetUsd)} />
      <Figure label="Used" value={usedFigure(g)} />
      <Figure label="Left" value={n0(g.leftUsd)} color={g.leftUsd < 0 ? stateColor("over") : undefined} />
    </Box>
  );
}

function Notices({ summary }: { readonly summary: BudgetSummary }): JSX.Element {
  return (
    <>
      {summary.ratesPending ? (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          Some amounts are still being converted. Refresh in a minute.
        </Alert>
      ) : null}
      {!summary.expenseAvailable ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          Card expenses and claims could not be loaded, so spent so far may be low.
        </Alert>
      ) : null}
      {summary.truncated || summary.lines.some((l) => l.unconvertedCount > 0 || l.ratesPending) ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          Some figures are incomplete. Some costs could not be converted or are still being converted, or there are too many to read at once, so they are left out.
        </Alert>
      ) : null}
      {summary.unconverted.count > 0 ? (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          {`${plural(summary.unconverted.count, "row")} without an exchange rate ${summary.unconverted.count === 1 ? "is" : "are"} left out of these figures.`}
        </Alert>
      ) : null}
    </>
  );
}

/** The year's travel budgets: three headline cards, then the budget lines grouped by function. A group or a line opens in place. */
export default function BudgetOverview({ summary, showAwaiting = true }: { readonly summary?: BudgetSummary; readonly showAwaiting?: boolean }): JSX.Element {
  const faceOf = usePeopleFaces();
  // The search and the near-or-over filter are in the address, so a refresh or a shared link keeps them (`year` stays untouched).
  const list = useListView("budget-lines");
  const nearOnly = list.filters.near === "1";
  const setNearOnly = (on: boolean) => list.setFilters({ ...list.filters, ...(on ? { near: "1" } : { near: "" }) });
  const query = list.search;
  const setQuery = list.setSearch;
  // Groups and lines the person has flipped from their starting state.
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  // A new search or filter starts the groups afresh, so a group the person toggled earlier does not stay shut over a match.
  const resetGroups = () => setFlipped((s) => new Set([...s].filter((k) => !k.startsWith("g:"))));
  const flip = (key: string) => setFlipped((s) => (s.has(key) ? new Set([...s].filter((k) => k !== key)) : new Set(s).add(key)));
  if (!summary)
    return (
      <Box aria-busy="true">
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" }, gap: 2, mb: 2.5 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="rounded" height={96} />
          ))}
        </Box>
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} variant="text" height={48} />
        ))}
      </Box>
    );
  const near = summary.lines.filter((l) => ["nearly", "over"].includes(usageState(l)));
  const q = query.trim().toLowerCase();
  const matching = (nearOnly ? near : summary.lines).filter((l) => !q || [l.functionName, l.name, ...l.holderEmails.map((e) => faceOf(e).fullName ?? e), ...l.holderEmails].some((v) => v.toLowerCase().includes(q)));
  const groups = groupLines(matching);
  // A group starts open when it has any use, or when the list is being searched or filtered. When nothing is used anywhere the first one opens, so the page is not a wall of closed rows.
  const anyUsed = groups.some((g) => usedOf(g) > 0);
  const startsOpen = (g: LineGroup, i: number) => usedOf(g) > 0 || Boolean(q) || nearOnly || (!anyUsed && i === 0);
  const isOpen = (g: LineGroup, i: number) => startsOpen(g, i) !== flipped.has(`g:${g.name}`);
  return (
    <>
      <Notices summary={summary} />
      <Cards summary={summary} showAwaiting={showAwaiting} />
      {summary.lines.length === 0 ? (
        <Empty title="No Budget Lines Yet" />
      ) : (
        <>
          <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 1.5, mb: 1.5 }}>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }} role="group" aria-label="Show">
              <Button size="small" variant={nearOnly ? "outlined" : "contained"} aria-pressed={!nearOnly} onClick={() => { setNearOnly(false); resetGroups(); }} sx={{ borderRadius: 99 }}>
                All lines
              </Button>
              <Button size="small" variant={nearOnly ? "contained" : "outlined"} aria-pressed={nearOnly} onClick={() => { setNearOnly(true); resetGroups(); }} sx={{ borderRadius: 99 }}>
                {`Near or over budget (${near.length})`}
              </Button>
            </Box>
            <TextField size="small" placeholder="Search budget lines" value={query} onChange={(e) => { setQuery(e.target.value); resetGroups(); }} slotProps={{ htmlInput: { "aria-label": "Search budget lines" } }} sx={{ width: { xs: "100%", sm: 240 } }} />
          </Box>
          {matching.length === 0 ? (
            <Empty title="No Budget Lines Match" body="Change the search or the filter to see more." />
          ) : (
            <Box role="group" aria-label="Budget lines" sx={{ border: 1, borderColor: "divider", borderRadius: 1.75, overflow: "hidden" }}>
              <Box sx={{ display: { xs: "none", md: "grid" }, gridTemplateColumns: GRID, columnGap: 2.5, px: 2, py: 1.25, fontSize: 12.5, color: "text.secondary" }}>
                <Box>Budget line</Box>
                <Box>Progress</Box>
                <Box sx={{ textAlign: "right" }}>Budget</Box>
                <Box sx={{ textAlign: "right" }}>Used</Box>
                <Box sx={{ textAlign: "right" }}>Left</Box>
              </Box>
              {groups.map((g, i) => (
                <Box key={g.name}>
                  <GroupHeader g={g} open={isOpen(g, i)} onToggle={() => flip(`g:${g.name}`)} />
                  {isOpen(g, i) ? g.lines.map((l) => <Row key={l.lineId} line={l} open={flipped.has(`l:${l.lineId}`)} onToggle={() => flip(`l:${l.lineId}`)} showAwaiting={showAwaiting} />) : null}
                </Box>
              ))}
            </Box>
          )}
          <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 1, mb: 0 }}>
            Click a line to see its details.
          </Typography>
        </>
      )}
      {summary.unassigned.spentUsd > 0 ? (
        <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 0.5, mb: 0 }}>
          {`${usdWhole(summary.unassigned.spentUsd)} of spend has no budget line.`}
        </Typography>
      ) : null}
    </>
  );
}
