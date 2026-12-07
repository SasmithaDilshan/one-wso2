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

import {
  Box,
  Checkbox,
  LinearProgress,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { BadgeCheck } from "@wso2/oxygen-ui-icons-react";
import { Link as RouterLink } from "react-router";
import { CompanyStageChip } from "../dashboard/DashboardParts";
import { companyPath } from "./companyFilters";
import { sourceSignals } from "./companyFormat";
import type { IsacCompany } from "./companyTypes";

const HEADERS: { label: string; tip?: string }[] = [
  { label: "Company" },
  { label: "Stage", tip: "Where the company is in its buying journey, from Known to Activate" },
  { label: "Intent", tip: "0 to 100. Purchase likelihood from G2 pricing and comparison views, LinkedIn ad clicks and certifications" },
  { label: "Awareness", tip: "0 to 100. Brand familiarity from Salesforce accounts, Pardot leads, LinkedIn impressions and cross-source presence" },
  { label: "Sources", tip: "Which sources have signals: G2, LinkedIn, Pardot, Certifications" },
];

export default function CompanyTable({
  rows,
  listSearch,
  selected,
  selectionDisabled = false,
  onToggle,
  onToggleAll,
}: {
  rows: IsacCompany[];
  listSearch: string;
  selected: ReadonlySet<number>;
  /** True while these rows are the previous list's, shown as the next one loads. */
  selectionDisabled?: boolean;
  onToggle: (id: number) => void;
  onToggleAll: () => void;
}) {
  const all = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const some = rows.some((r) => selected.has(r.id));
  return (
    <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
      <Table size="small" aria-label="Companies">
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox">
              <Checkbox
                size="small"
                checked={all}
                indeterminate={some && !all}
                disabled={selectionDisabled}
                onChange={onToggleAll}
                slotProps={{ input: { "aria-label": "Select every company on this page" } }}
              />
            </TableCell>
            {HEADERS.map((h) => (
              <TableCell key={h.label} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                {h.tip ? (
                  <Tooltip title={h.tip} describeChild>
                    <span>{h.label}</span>
                  </Tooltip>
                ) : (
                  h.label
                )}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((c) => (
            <CompanyRow
              key={c.id}
              company={c}
              listSearch={listSearch}
              selected={selected.has(c.id)}
              selectionDisabled={selectionDisabled}
              onToggle={() => onToggle(c.id)}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function CompanyRow({
  company: c,
  listSearch,
  selected,
  selectionDisabled,
  onToggle,
}: {
  company: IsacCompany;
  listSearch: string;
  selected: boolean;
  selectionDisabled: boolean;
  onToggle: () => void;
}) {
  const details = [c.domain, c.industry, c.region].filter(Boolean).join(" · ");
  const trend = c.score_trend === "up" ? "▲" : c.score_trend === "down" ? "▼" : "";
  const trendTip = trend ? `, ${c.score_trend} ${Math.abs(c.intent_delta ?? 0)} points in 7 days` : "";

  return (
    <TableRow hover selected={selected}>
      <TableCell padding="checkbox">
        <Checkbox
          size="small"
          checked={selected}
          disabled={selectionDisabled}
          onChange={onToggle}
          slotProps={{ input: { "aria-label": `Select ${c.canonical_name}` } }}
        />
      </TableCell>
      <TableCell sx={{ maxWidth: 360 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
          <Link
            component={RouterLink}
            to={companyPath(c.id, listSearch)}
            variant="body2"
            underline="hover"
            noWrap
            sx={{ fontWeight: 600 }}
          >
            {c.canonical_name}
          </Link>
          {(c.enrichment_status === "enriched" || c.enrichment_status === "partial") && (
            <Tooltip title={c.enrichment_status === "enriched" ? "Enriched" : "Partly enriched"}>
              <Box component="span" sx={{ display: "inline-flex", color: c.enrichment_status === "enriched" ? "success.main" : "warning.main" }}>
                <BadgeCheck size={14} aria-label={c.enrichment_status === "enriched" ? "Enriched" : "Partly enriched"} />
              </Box>
            </Tooltip>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {details || "—"}
        </Typography>
      </TableCell>
      <TableCell>
        <CompanyStageChip stage={c.funnel_stage ?? "known"} />
      </TableCell>
      <TableCell sx={{ minWidth: 140 }}>
        <Score value={c.intent_score ?? 0} color="error" trend={trend} label={`Intent ${c.intent_score ?? 0} of 100${trendTip}`} />
      </TableCell>
      <TableCell sx={{ minWidth: 140 }}>
        <Score value={c.awareness_score ?? 0} color="warning" label={`Awareness ${c.awareness_score ?? 0} of 100`} />
      </TableCell>
      <TableCell>
        <SourceDots company={c} />
      </TableCell>
    </TableRow>
  );
}

function Score({ value, color, trend = "", label }: { value: number; color: "error" | "warning"; trend?: string; label: string }) {
  return (
    <Tooltip title={label}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 22, color: `${color}.main` }}>
          {value}
        </Typography>
        {trend && (
          <Typography variant="caption" sx={{ color: trend === "▲" ? "success.main" : "error.main" }} aria-hidden>
            {trend}
          </Typography>
        )}
        <LinearProgress
          variant="determinate"
          color={color}
          value={Math.min(value, 100)}
          sx={{ flex: 1, height: 5, borderRadius: 3 }}
          aria-label={label}
        />
      </Box>
    </Tooltip>
  );
}

function SourceDots({ company }: { company: IsacCompany }) {
  const signals = sourceSignals(company);
  const summary = signals.map((s) => `${s.label}: ${s.active ? "active" : "none"}`).join(", ");
  return (
    <Tooltip title={summary}>
      <Box sx={{ display: "flex", gap: 0.5 }} role="img" aria-label={summary}>
        {signals.map((s) => (
          <Box
            key={s.label}
            sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: s.active ? "primary.main" : "action.disabledBackground" }}
          />
        ))}
      </Box>
    </Tooltip>
  );
}
