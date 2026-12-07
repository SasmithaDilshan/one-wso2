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

import type { ReactNode } from "react";
import {
  Box,
  Button,
  Checkbox,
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
import { Check, Plus } from "@wso2/oxygen-ui-icons-react";
import { Link as RouterLink } from "react-router";
import { companyPath } from "../companies/companyFilters";
import { CompanyStageChip } from "../dashboard/DashboardParts";
import { intentColor } from "../dashboard/dashboardFormat";
import { leadPath } from "../leads/leadFilters";
import { formatLocation } from "../lib/leadFormat";
import { companyKey, personKey } from "./searchFilters";
import type { ProspectCompany, ProspectPerson } from "./searchTypes";

interface Selection {
  selected: ReadonlySet<string>;
  /** True while the rows are the previous search's, shown as the next one loads. */
  locked: boolean;
  onToggle: (key: string) => void;
  onToggleAll: () => void;
}

interface Adding {
  /** Rows added to ISAC this visit: key → the new company or lead id (null when there is none to open). */
  added: ReadonlyMap<string, number | null>;
  busy: boolean;
  onAdd: (key: string) => void;
}

const dash = (v: ReactNode) => (v === null || v === undefined || v === "" ? "—" : v);

function SelectAll({ keys, selection, label }: { keys: string[]; selection: Selection; label: string }) {
  const all = keys.length > 0 && keys.every((k) => selection.selected.has(k));
  return (
    <TableCell padding="checkbox">
      <Checkbox
        size="small"
        checked={all}
        indeterminate={!all && keys.some((k) => selection.selected.has(k))}
        disabled={selection.locked}
        onChange={selection.onToggleAll}
        slotProps={{ input: { "aria-label": label } }}
      />
    </TableCell>
  );
}

function SelectOne({ k, name, selection }: { k: string; name: string; selection: Selection }) {
  return (
    <TableCell padding="checkbox">
      <Checkbox
        size="small"
        checked={selection.selected.has(k)}
        disabled={selection.locked}
        onChange={() => selection.onToggle(k)}
        slotProps={{ input: { "aria-label": `Select ${name}` } }}
      />
    </TableCell>
  );
}

function AddCell({ k, name, path, adding, tip }: { k: string; name: string; path: (id: number) => string; adding: Adding; tip: string }) {
  if (adding.added.has(k)) {
    const id = adding.added.get(k);
    return (
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
        <Typography variant="caption" color="success.main" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontWeight: 600 }}>
          <Check size={14} /> In ISAC
        </Typography>
        {id != null && (
          <Link component={RouterLink} to={path(id)} variant="caption" underline="hover">
            Open
          </Link>
        )}
      </Box>
    );
  }
  return (
    <Tooltip title={tip} arrow describeChild>
      <span>
        <Button size="small" variant="outlined" startIcon={<Plus size={14} />} disabled={adding.busy} onClick={() => adding.onAdd(k)} aria-label={`Add ${name} to ISAC`}>
          Add to ISAC
        </Button>
      </span>
    </Tooltip>
  );
}

function Name({ to, primary, secondary }: { to: string | null; primary: string; secondary?: string | null }) {
  return (
    <>
      {to ? (
        <Link component={RouterLink} to={to} underline="hover" variant="body2" sx={{ fontWeight: 600 }}>
          {primary}
        </Link>
      ) : (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {primary}
        </Typography>
      )}
      {secondary && (
        <Typography variant="caption" color="text.secondary" component="div">
          {secondary}
        </Typography>
      )}
    </>
  );
}

export function CompanyResults({
  rows,
  isac,
  selection,
  adding,
}: {
  rows: ProspectCompany[];
  isac: boolean;
  selection: Selection;
  adding: Adding;
}) {
  return (
    <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
      <Table size="small" aria-label="Companies found">
        <TableHead>
          <TableRow>
            <SelectAll keys={rows.map(companyKey)} selection={selection} label="Select every company on this page" />
            <TableCell>Company</TableCell>
            {isac && <TableCell>Intent</TableCell>}
            <TableCell>Location</TableCell>
            <TableCell align="right">Employees</TableCell>
            <TableCell>Industry</TableCell>
            {!isac && <TableCell />}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((c) => {
            const k = companyKey(c);
            return (
              <TableRow key={k} hover selected={selection.selected.has(k)}>
                <SelectOne k={k} name={c.name} selection={selection} />
                <TableCell>
                  <Name to={c.id != null ? companyPath(c.id) : null} primary={c.name} secondary={c.domain} />
                </TableCell>
                {isac && (
                  <TableCell>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: intentColor(c.intent_score ?? null), fontVariantNumeric: "tabular-nums" }}>
                        {c.intent_score ?? 0}
                      </Typography>
                      <CompanyStageChip stage={c.funnel_stage ?? null} />
                    </Box>
                  </TableCell>
                )}
                <TableCell>{dash(formatLocation(c.city, c.state, c.country))}</TableCell>
                <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                  {dash(c.employees?.toLocaleString())}
                </TableCell>
                <TableCell>{dash(c.industry)}</TableCell>
                {!isac && (
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <AddCell
                      k={k}
                      name={c.name}
                      path={(id) => companyPath(id)}
                      adding={adding}
                      tip="Adds it to ISAC as a new company and enriches it. Spends credits."
                    />
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function PeopleResults({
  rows,
  isac,
  selection,
  adding,
}: {
  rows: ProspectPerson[];
  isac: boolean;
  selection: Selection;
  adding: Adding;
}) {
  return (
    <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
      <Table size="small" aria-label="People found">
        <TableHead>
          <TableRow>
            <SelectAll keys={rows.map(personKey)} selection={selection} label="Select everyone on this page" />
            <TableCell>Name</TableCell>
            <TableCell>Title</TableCell>
            <TableCell>Company</TableCell>
            <TableCell>Location</TableCell>
            <TableCell>Email</TableCell>
            {!isac && <TableCell />}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((p) => {
            const k = personKey(p);
            const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email || "—";
            return (
              <TableRow key={k} hover selected={selection.selected.has(k)}>
                <SelectOne k={k} name={name} selection={selection} />
                <TableCell>
                  <Name to={p.id != null ? leadPath(p.id) : null} primary={name} secondary={p.seniority && p.seniority.charAt(0).toUpperCase() + p.seniority.slice(1).replace(/_/g, "-")} />
                </TableCell>
                <TableCell>{dash(p.job_title)}</TableCell>
                <TableCell>
                  {p.company_id != null && p.company_name ? (
                    <Link component={RouterLink} to={companyPath(p.company_id)} underline="hover" variant="body2">
                      {p.company_name}
                    </Link>
                  ) : (
                    dash(p.company_name)
                  )}
                </TableCell>
                <TableCell>{dash(formatLocation(p.city, p.state, p.country))}</TableCell>
                <TableCell>{p.email ? p.email : isac ? "—" : <Typography variant="body2" color="text.secondary">On reveal</Typography>}</TableCell>
                {!isac && (
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <AddCell
                      k={k}
                      name={name}
                      path={(id) => leadPath(id)}
                      adding={adding}
                      tip="Reveals and enriches them (Apollo and ZoomInfo), then adds them to ISAC as a prospect. Spends credits."
                    />
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
