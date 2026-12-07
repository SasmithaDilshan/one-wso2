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

import { useMemo, useState } from "react";
import { Autocomplete, Box, Checkbox, CircularProgress, FormControl, InputLabel, ListItemText, MenuItem, Select, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@wso2/oxygen-ui";
import { useEmployeeSearch } from "../api/useEngagement";
import { periodProblem, REGION_OPTIONS, TEAM_OPTIONS, type InsightsFilters, type Period, type PeriodKind } from "./insightsFilters";
import type { RouteOption } from "./insightsParse";

// Choosing people disables regions and teams, and the other way round: the backend would match only those who are both.

const PERIODS: { kind: PeriodKind; label: string }[] = [
  { kind: "7d", label: "7 days" },
  { kind: "30d", label: "30 days" },
  { kind: "90d", label: "90 days" },
  { kind: "all", label: "All time" },
  { kind: "custom", label: "Custom" },
];

interface PersonOption {
  email: string;
  name: string;
  team: string;
}

export function PeriodField({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  // Typing a date isn't asking for it: a custom period is asked for once both dates make sense together.
  const [draft, setDraft] = useState({ start: value.start, end: value.end });
  const problem = periodProblem({ kind: "custom", ...draft });
  const change = (next: { start: string; end: string }) => {
    setDraft(next);
    if (!periodProblem({ kind: "custom", ...next })) onChange({ kind: "custom", ...next });
  };
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "flex-start", flexWrap: "wrap" }}>
      {/* On a narrow screen the five periods don't fit in a row: the row scrolls sideways inside its own box, not over its neighbours. */}
      <Box sx={{ maxWidth: "100%", overflowX: "auto", flexShrink: 0 }}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={value.kind}
        aria-label="Period"
        onChange={(_, kind: PeriodKind | null) => {
          if (kind === null) return;
          onChange(kind === "custom" ? { kind, start: draft.start, end: draft.end } : { kind, start: "", end: "" });
        }}
        sx={{ "& .MuiToggleButton-root": { px: 1.5, textTransform: "none", fontWeight: 600, whiteSpace: "nowrap" } }}
      >
        {PERIODS.map((p) => (
          <ToggleButton key={p.kind} value={p.kind}>{p.label}</ToggleButton>
        ))}
      </ToggleButtonGroup>
      </Box>
      {value.kind === "custom" && (
        <>
          <TextField size="small" type="date" label="From" value={draft.start} onChange={(e) => change({ ...draft, start: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: draft.end || undefined } }} error={Boolean(problem)} sx={{ width: 160 }} />
          <TextField size="small" type="date" label="To" value={draft.end} onChange={(e) => change({ ...draft, end: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: draft.start || undefined } }} error={Boolean(problem)} helperText={problem ?? undefined} sx={{ width: 160 }} />
        </>
      )}
    </Stack>
  );
}

function PageField({ value, options, loading, failed, onChange }: { value: string; options: RouteOption[] | undefined; loading: boolean; failed: boolean; onChange: (path: string) => void }) {
  const all: RouteOption = { path: "", label: "All pages", depth: 0, trail: "All pages" };
  const list = useMemo(() => {
    const base = [all, ...(options ?? [])];
    // A page the list doesn't know (still loading, or removed) stays chosen, shown by its path.
    return value && !base.some((o) => o.path === value) ? [...base, { path: value, label: value, depth: 0, trail: value }] : base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, value]);
  const selected = list.find((o) => o.path === value) ?? all;
  return (
    <Autocomplete
      size="small"
      options={list}
      value={selected}
      loading={loading}
      disableClearable
      getOptionLabel={(o) => o.trail}
      isOptionEqualToValue={(a, b) => a.path === b.path}
      onChange={(_, o) => onChange(o.path)}
      renderOption={(props, o) => (
        <li {...props} key={o.path || "all"} style={{ paddingLeft: 16 + o.depth * 16 }}>
          <Typography variant="body2" sx={{ fontWeight: o.depth === 0 ? 600 : 400 }}>{o.label}</Typography>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Page"
          helperText={failed ? "The page list couldn't load." : undefined}
          error={failed}
          slotProps={{ input: { ...params.InputProps, endAdornment: <>{loading ? <CircularProgress size={14} /> : null}{params.InputProps.endAdornment}</> } }}
        />
      )}
      sx={{ minWidth: 220 }}
    />
  );
}

function MultiField({ label, options, value, disabled, onChange }: { label: string; options: readonly string[]; value: string[]; disabled: boolean; onChange: (v: string[]) => void }) {
  const id = `insights-${label.toLowerCase()}`;
  return (
    <FormControl size="small" sx={{ minWidth: 150 }} disabled={disabled}>
      <InputLabel id={`${id}-label`} shrink>{label}</InputLabel>
      <Select
        labelId={`${id}-label`}
        label={label}
        multiple
        displayEmpty
        notched
        value={value}
        onChange={(e) => onChange(typeof e.target.value === "string" ? e.target.value.split(",") : e.target.value)}
        renderValue={(v) => (v.length === 0 ? `All ${label.toLowerCase()}` : v.join(", "))}
      >
        {options.map((o) => (
          <MenuItem key={o} value={o} dense>
            <Checkbox size="small" checked={value.includes(o)} sx={{ py: 0 }} />
            <ListItemText primary={o} />
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function PeopleField({ value, disabled, onChange }: { value: string[]; disabled: boolean; onChange: (emails: string[]) => void }) {
  const [input, setInput] = useState("");
  const search = useEmployeeSearch(input);
  // Chosen people stay in the list so they can be taken off again, named as the search last named them.
  const [known, setKnown] = useState<Record<string, PersonOption>>({});
  const found: PersonOption[] = (search.data ?? []).map((p) => ({ email: p.workEmail, name: `${p.firstName} ${p.lastName}`.trim() || p.workEmail, team: p.team ?? "" }));
  const selected = value.map((email) => known[email] ?? found.find((f) => f.email === email) ?? { email, name: email.split("@")[0], team: "" });
  const options = [...selected, ...found.filter((f) => !value.includes(f.email))];
  return (
    <Autocomplete<PersonOption, true>
      multiple
      size="small"
      disabled={disabled}
      options={options}
      value={selected}
      filterOptions={(o) => o}
      getOptionLabel={(o) => o.name}
      isOptionEqualToValue={(a, b) => a.email === b.email}
      loading={search.isFetching}
      inputValue={input}
      onInputChange={(_, v, reason) => {
        if (reason !== "reset") setInput(v);
      }}
      onChange={(_, people) => {
        setKnown((k) => ({ ...k, ...Object.fromEntries(people.map((p) => [p.email, p])) }));
        onChange(people.map((p) => p.email));
      }}
      noOptionsText={input.trim().length < 2 ? "Type at least two letters of a name" : "No one found"}
      renderOption={(props, o) => (
        <li {...props} key={o.email}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{o.name}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap>{o.email}{o.team ? ` · ${o.team}` : ""}</Typography>
          </Box>
        </li>
      )}
      renderInput={(params) => <TextField {...params} label="People" placeholder={value.length ? "" : "Everyone"} helperText={disabled ? "Clear regions and teams to pick people." : undefined} />}
      sx={{ minWidth: 220, maxWidth: 360 }}
    />
  );
}

export default function FilterFields({ value, onChange, routes, routesLoading, routesFailed, includePeriod = true }: {
  value: InsightsFilters;
  onChange: (next: InsightsFilters) => void;
  routes: RouteOption[] | undefined;
  routesLoading: boolean;
  routesFailed: boolean;
  includePeriod?: boolean;
}) {
  const hasPeople = value.emails.length > 0;
  const hasGroups = value.regions.length > 0 || value.teams.length > 0;
  return (
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap", alignItems: "flex-start" }}>
      {includePeriod && <PeriodField value={value.period} onChange={(period) => onChange({ ...value, period })} />}
      <PageField value={value.pageRoute} options={routes} loading={routesLoading} failed={routesFailed} onChange={(pageRoute) => onChange({ ...value, pageRoute })} />
      <MultiField label="Regions" options={REGION_OPTIONS} value={value.regions} disabled={hasPeople} onChange={(regions) => onChange({ ...value, regions })} />
      <MultiField label="Teams" options={TEAM_OPTIONS} value={value.teams} disabled={hasPeople} onChange={(teams) => onChange({ ...value, teams })} />
      <PeopleField value={value.emails} disabled={hasGroups} onChange={(emails) => onChange({ ...value, emails })} />
    </Stack>
  );
}
