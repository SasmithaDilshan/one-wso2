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
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  Checkbox,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronDown } from "@wso2/oxygen-ui-icons-react";
import type { IsacGeoMap } from "../api/isacTypes";
import { COMPANY_STAGES } from "../dashboard/dashboardFormat";
import { countriesForRegions, pruneCountries, pruneStates, splitRegions, statesForCountries } from "../lib/geo";
import {
  BUYING_STAGES,
  EMAIL_STATUSES,
  EMPLOYEE_RANGES,
  FUNNEL_STAGES,
  INDUSTRY_OPTIONS,
  ISAC_SENIORITIES,
  LEAD_STAGES,
  MARKET_SEGMENTS,
  PIPELINES,
  REVENUE_BUCKETS,
  SENIORITIES,
  TECHNOLOGY_OPTIONS,
  TITLE_OPTIONS,
  WSO2_REGIONS,
  type FilterKey,
  type SearchFilters,
} from "./searchFilters";
import type { ProspectFacets, SearchSource, SearchTab } from "./searchTypes";

type Patch = (p: Partial<SearchFilters>) => void;

function Group({ title, active, children }: { title: string; active: boolean; children: ReactNode }) {
  return (
    <Accordion disableGutters square elevation={0} sx={{ borderBottom: 1, borderColor: "divider", "&::before": { display: "none" } }}>
      <AccordionSummary expandIcon={<ChevronDown size={16} />}>
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
          {title}
        </Typography>
        {active && <Box aria-label="Filter set" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "primary.main", mr: 1, alignSelf: "center" }} />}
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.25}>{children}</Stack>
      </AccordionDetails>
    </Accordion>
  );
}

function Combo({
  label,
  values,
  options,
  onChange,
  helper,
  freeSolo = true,
}: {
  label: string;
  values: string[];
  options: string[];
  onChange: (v: string[]) => void;
  helper?: string;
  /** False when ISAC matches the values exactly, so only the options listed work. */
  freeSolo?: boolean;
}) {
  return (
    <Autocomplete
      multiple
      freeSolo={freeSolo}
      disableCloseOnSelect
      size="small"
      limitTags={3}
      options={options}
      value={values}
      onChange={(_, v) => onChange(v as string[])}
      renderInput={(params) => <TextField {...params} label={label} helperText={helper} />}
    />
  );
}

function Checks({
  options,
  values,
  onChange,
}: {
  options: { value: string; label: string }[];
  values: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <FormGroup>
      {options.map((o) => (
        <FormControlLabel
          key={o.value}
          label={<Typography variant="body2">{o.label}</Typography>}
          control={
            <Checkbox
              size="small"
              checked={values.includes(o.value)}
              onChange={(e) => onChange(e.target.checked ? [...values, o.value] : values.filter((v) => v !== o.value))}
            />
          }
        />
      ))}
    </FormGroup>
  );
}

function Text({ label, value, onChange, type }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <TextField
      size="small"
      fullWidth
      label={label}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      slotProps={type === "date" || type === "month" ? { inputLabel: { shrink: true } } : undefined}
    />
  );
}

function Amount({ label, value, onChange, anyLabel = "Any" }: { label: string; value: number; onChange: (v: number) => void; anyLabel?: string }) {
  return (
    <TextField select size="small" fullWidth label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {REVENUE_BUCKETS.map((b) => (
        <MenuItem key={b.value} value={b.value}>
          {b.value === 0 ? anyLabel : b.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

const plain = (values: string[], fmt: (v: string) => string = (v) => v) => values.map((value) => ({ value, label: fmt(value) }));
const pretty = (v: string) => v.replace(/_/g, "-");
const capital = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

/** The filters for one tab and source. Each source filters on different things by design. */
export default function FilterRail({
  tab,
  source,
  filters: f,
  onChange,
  facets,
  regionMap,
  subdivisions,
}: {
  tab: SearchTab;
  source: SearchSource;
  filters: SearchFilters;
  onChange: Patch;
  facets: ProspectFacets | undefined;
  regionMap: IsacGeoMap | undefined;
  subdivisions: IsacGeoMap | undefined;
}) {
  const active = (...keys: FilterKey[]) =>
    keys.some((k) => {
      const v = f[k];
      return Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : typeof v === "number" ? v !== 0 : false;
    });
  const isac = source === "isac";

  // Regions and countries share the company Location combo; a picked region narrows the countries offered.
  const picked = splitRegions(regionMap, f.locations);
  const locationOptions = [...new Set([...(facets?.regions ?? []), ...Object.keys(regionMap ?? {}), ...countriesForRegions(regionMap, picked.regions)])];
  const setLocations = (v: string[]) => {
    const { regions, countries } = splitRegions(regionMap, v);
    const kept = pruneCountries(regionMap, regions, countries);
    onChange({ locations: [...regions, ...kept], states: pruneStates(subdivisions, kept, f.states) });
  };
  const companyStates = statesForCountries(subdivisions, picked.countries);
  const personCountries = countriesForRegions(regionMap, f.personRegions);
  const personStates = statesForCountries(subdivisions, f.personLocations);

  const name = (
    <Group title="Company name" active={active("name")}>
      <Text label="Name" value={f.name} onChange={(name) => onChange({ name })} />
    </Group>
  );
  const location = (
    <Group title={isac ? "Location" : "Account location"} active={active("locations", "notLocations", "states")}>
      <Combo label="Include locations" values={f.locations} options={locationOptions} onChange={setLocations} />
      <Combo
        label="Exclude locations"
        values={f.notLocations}
        options={locationOptions}
        onChange={(notLocations) => onChange({ notLocations })}
        helper="Leave out these regions or countries"
      />
      {isac && (companyStates.length > 0 || f.states.length > 0) && (
        <Combo label="States / provinces" values={f.states} options={companyStates} onChange={(states) => onChange({ states })} />
      )}
    </Group>
  );
  const employees = (title: string) => (
    <Group title={title} active={active("ranges")}>
      <Checks options={EMPLOYEE_RANGES} values={f.ranges} onChange={(ranges) => onChange({ ranges })} />
    </Group>
  );
  const technologies = (
    <Group title="Technologies" active={active("technologies")}>
      <Combo
        label={isac && tab === "companies" ? "Enriched tech stack" : "Employer tech stack"}
        values={f.technologies}
        options={TECHNOLOGY_OPTIONS}
        onChange={(technologies) => onChange({ technologies })}
      />
    </Group>
  );
  const revenue = (title: string) => (
    <Group title={title} active={active("revenueMin", "revenueMax")}>
      <Amount label="Minimum revenue" value={f.revenueMin} onChange={(revenueMin) => onChange({ revenueMin })} />
      <Amount label="Maximum revenue" value={f.revenueMax} onChange={(revenueMax) => onChange({ revenueMax })} />
    </Group>
  );
  const keywords = <Text label="Keywords" value={f.keywords} onChange={(keywords) => onChange({ keywords })} />;
  const industries = (
    <Combo
      label="Industries"
      values={f.industries}
      options={[...new Set([...(facets?.industries ?? []), ...INDUSTRY_OPTIONS])]}
      onChange={(industries) => onChange({ industries })}
    />
  );
  const titles = (
    <Group title="Job titles" active={active("titles")}>
      <Combo label="Titles" values={f.titles} options={TITLE_OPTIONS} onChange={(titles) => onChange({ titles })} />
      {!isac && (
        <FormControlLabel
          label={<Typography variant="body2">Include similar titles</Typography>}
          control={<Switch size="small" checked={f.similarTitles} onChange={(e) => onChange({ similarTitles: e.target.checked })} />}
        />
      )}
    </Group>
  );
  const seniority = (
    <Group title="Seniority" active={active("seniorities")}>
      <Checks options={plain(isac ? ISAC_SENIORITIES : SENIORITIES, pretty)} values={f.seniorities} onChange={(seniorities) => onChange({ seniorities })} />
    </Group>
  );

  let groups: ReactNode;
  if (tab === "companies" && isac) {
    groups = (
      <>
        {name}
        <Group title="Funnel stage" active={active("funnelStages")}>
          <Checks
            options={plain(FUNNEL_STAGES, (v) => COMPANY_STAGES[v]?.label ?? v)}
            values={f.funnelStages}
            onChange={(funnelStages) => onChange({ funnelStages })}
          />
        </Group>
        <Group title="Buying stage (G2)" active={active("buyingStages")}>
          <Checks options={plain(BUYING_STAGES, capital)} values={f.buyingStages} onChange={(buyingStages) => onChange({ buyingStages })} />
        </Group>
        <Group title="Pipeline" active={active("pipeline")}>
          <Checks options={PIPELINES} values={f.pipeline} onChange={(pipeline) => onChange({ pipeline })} />
        </Group>
        {location}
        {employees("Employees")}
        <Group title="Industry and keywords" active={active("industries", "naics", "keywords")}>
          {industries}
          <Combo label="NAICS industry (from enrichment)" values={f.naics} options={facets?.naics ?? []} onChange={(naics) => onChange({ naics })} />
          {keywords}
        </Group>
        {technologies}
        {revenue("Revenue")}
      </>
    );
  } else if (tab === "companies") {
    groups = (
      <>
        {name}
        {location}
        <Group title="Market segment" active={active("marketSegments")}>
          <Checks
            options={MARKET_SEGMENTS.map((m) => ({ value: m.label, label: m.label }))}
            values={f.marketSegments}
            onChange={(marketSegments) => onChange({ marketSegments })}
          />
          <Typography variant="caption" color="text.secondary">
            A shortcut for employee ranges: Apollo has no segment filter.
          </Typography>
        </Group>
        {employees("Employees")}
        <Group title="Industry and keywords" active={active("industries", "keywords")}>
          {industries}
          {keywords}
        </Group>
        {technologies}
        {revenue("Revenue")}
        <Group title="Funding" active={active("fundingLatestMin", "fundingDateMin")}>
          <Amount
            label="Latest round at least"
            value={f.fundingLatestMin}
            anyLabel="Any round size"
            onChange={(fundingLatestMin) => onChange({ fundingLatestMin })}
          />
          <Text label="Funded since" type="date" value={f.fundingDateMin} onChange={(fundingDateMin) => onChange({ fundingDateMin })} />
        </Group>
        <Group title="Job postings" active={active("jobTitles", "jobsMin")}>
          <Combo label="Hiring for titles" values={f.jobTitles} options={TITLE_OPTIONS} onChange={(jobTitles) => onChange({ jobTitles })} />
          <Text label="Minimum active postings" type="number" value={f.jobsMin} onChange={(jobsMin) => onChange({ jobsMin })} />
        </Group>
      </>
    );
  } else if (isac) {
    groups = (
      <>
        {titles}
        <Group title="Lead stage" active={active("leadStages")}>
          <Checks options={plain(LEAD_STAGES, (v) => v.toUpperCase())} values={f.leadStages} onChange={(leadStages) => onChange({ leadStages })} />
        </Group>
        <Group title="Lead source" active={active("leadSources")}>
          <Combo label="Sources" values={f.leadSources} options={facets?.lead_sources ?? []} onChange={(leadSources) => onChange({ leadSources })} />
        </Group>
        {seniority}
        <Group title="Region" active={active("personRegions")}>
          <Combo
            label="Regions"
            values={f.personRegions}
            options={WSO2_REGIONS}
            freeSolo={false}
            onChange={(personRegions) => {
              const personLocations = pruneCountries(regionMap, personRegions, f.personLocations);
              onChange({ personRegions, personLocations, personStates: pruneStates(subdivisions, personLocations, f.personStates) });
            }}
          />
        </Group>
        <Group title="Location" active={active("personLocations", "personStates")}>
          <Combo
            label={f.personRegions.length ? `Countries in ${f.personRegions.join(", ")}` : "Countries"}
            values={f.personLocations}
            options={personCountries}
            onChange={(personLocations) => onChange({ personLocations, personStates: pruneStates(subdivisions, personLocations, f.personStates) })}
          />
          {(personStates.length > 0 || f.personStates.length > 0) && (
            <Combo label="States / provinces" values={f.personStates} options={personStates} onChange={(v) => onChange({ personStates: v })} />
          )}
        </Group>
        <Group title="Created" active={active("createdFrom", "createdTo")}>
          <Text label="From month" type="month" value={f.createdFrom} onChange={(createdFrom) => onChange({ createdFrom })} />
          <Text label="To month" type="month" value={f.createdTo} onChange={(createdTo) => onChange({ createdTo })} />
          <Typography variant="caption" color="text.secondary">
            The last two years by default. Clear both to search all time.
          </Typography>
        </Group>
        <Group title="Enrichment and company" active={active("enrichment", "company")}>
          <TextField select size="small" fullWidth label="Enrichment" value={f.enrichment} onChange={(e) => onChange({ enrichment: e.target.value })}>
            <MenuItem value="">Any</MenuItem>
            <MenuItem value="none">Not enriched</MenuItem>
            <MenuItem value="enriched">Enriched</MenuItem>
          </TextField>
          <Text label="Company name" value={f.company} onChange={(company) => onChange({ company })} />
        </Group>
      </>
    );
  } else {
    groups = (
      <>
        {titles}
        {seniority}
        <Group title="Person location" active={active("personLocations")}>
          <Combo label="Countries" values={f.personLocations} options={personCountries} onChange={(personLocations) => onChange({ personLocations })} />
        </Group>
        <Group title="Company" active={active("company", "keywords")}>
          <Text label="Company name or domain" value={f.company} onChange={(company) => onChange({ company })} />
          {keywords}
        </Group>
        {employees("Company size")}
        {technologies}
        <Group title="Email status" active={active("emailStatus")}>
          <Checks options={plain(EMAIL_STATUSES, capital)} values={f.emailStatus} onChange={(emailStatus) => onChange({ emailStatus })} />
        </Group>
        {revenue("Company revenue")}
      </>
    );
  }

  // Keyed per rail, so a group opened on one rail does not open its namesake by position on another.
  return <Box key={`${tab}-${source}`}>{groups}</Box>;
}
