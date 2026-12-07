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

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Alert, Box, Button, CircularProgress, MenuItem, Pagination, Snackbar, TextField, Typography } from "@wso2/oxygen-ui";
import { Bell, BellRing, WandSparkles, X } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { useAccessToken } from "@hooks/useAccessToken";
import { saveBlob } from "../../events/lib/download";
import type { IsacGeoMap } from "../api/isacTypes";
import { fetchIsacExport, useIsacRegionMap, useIsacSubdivisions } from "../api/useIsac";
import IsacShell from "../components/IsacShell";
import { ExportMenu, SearchBox } from "../leads/LeadFilterBar";
import { exportMessage } from "../lib/exportMessage";
import { countryInRegion, countryOptions, stateOptions } from "../lib/geo";
import { isacErrorMessage } from "../lib/isacError";
import { CompanyBulkProgress, ConfirmCompanyBulkEnrich } from "./CompanyBulkEnrich";
import CompanyPipeline from "./CompanyPipeline";
import CompanyTable from "./CompanyTable";
import {
  COMPANY_PAGE_SIZE,
  COMPANY_SORTS,
  companyCountParams,
  companyExportParams,
  companyListParams,
  hasAnyCompanyFilter,
  readCompanyFilters,
  writeCompanyFilters,
  type CompanyFilters,
} from "./companyFilters";
import { useIsacCompanies, useIsacCompanyCounts } from "./useCompanies";
import { MAX_COMPANY_BULK, useCompanyBulkRun, useStartCompanyBulkEnrich } from "./useCompanyActions";

const REGIONS = ["APAC", "Europe", "North America", "Latin America", "Africa", "Middle East"];
const SELECT_SX = { minWidth: 150 } as const;

export default function IsacCompaniesPage() {
  return (
    <IsacShell
      title="Companies"
      subtitle="Every company ISAC tracks, scored for intent and awareness and placed on the buying journey from Known to Activate."
    >
      <CompaniesScreen />
    </IsacShell>
  );
}

function CompaniesScreen() {
  const [sp, setSp] = useSearchParams();
  const filters = readCompanyFilters(sp);
  const listParams = companyListParams(filters);
  const companies = useIsacCompanies(listParams);
  const counts = useIsacCompanyCounts(companyCountParams(filters));
  const regionMap = useIsacRegionMap();
  const subdivisions = useIsacSubdivisions();

  const setFilters = (patch: Partial<CompanyFilters>) =>
    setSp(writeCompanyFilters({ ...filters, ...patch, page: 1 }), { replace: true });
  const setPage = (page: number) => setSp(writeCompanyFilters({ ...filters, page }), { replace: true });

  const getAccessToken = useAccessToken();
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const exportCsv = async (format: "isac" | "linkedin") => {
    setExporting(true);
    try {
      const r = await fetchIsacExport(urls.companyExport(companyExportParams(filters, format)), await getAccessToken());
      saveBlob(r.blob, r.filename ?? "companies-export.csv");
      setExportMsg(exportMessage(r));
    } catch (err) {
      setExportMsg(`CSV export failed. ${isacErrorMessage(err)}`);
    } finally {
      setExporting(false);
    }
  };

  const total = companies.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / COMPANY_PAGE_SIZE));
  // A link past the last page shows nothing; once this list's own total is in, move to the last real page.
  const pageTooFar = companies.isSuccess && !companies.isPlaceholderData && filters.page > pageCount;
  useEffect(() => {
    if (pageTooFar) setSp(writeCompanyFilters({ ...filters, page: pageCount }), { replace: true });
    // `filters` is rebuilt from the URL each render; the two values below decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageTooFar, pageCount]);

  const rows = companies.data?.items ?? [];
  const listSearch = sp.toString();

  // A selection belongs to the list it was made on: a new page or filter starts empty
  // (adjusted during render, not in an effect). While the next list loads, the table
  // shows the previous rows, so ticking is held until the new ones arrive.
  const listKey = listParams.toString();
  const [selection, setSelection] = useState<{ key: string; ids: Set<number> }>({ key: listKey, ids: new Set() });
  if (selection.key !== listKey) setSelection({ key: listKey, ids: new Set() });
  const selected = selection.key === listKey ? selection.ids : new Set<number>();
  const selectionLocked = companies.isPlaceholderData;
  const toggle = (id: number) => {
    if (selectionLocked) return;
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelection({ key: listKey, ids: next });
  };
  const toggleAll = () => {
    if (selectionLocked) return;
    const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
    setSelection({ key: listKey, ids: allOnPage ? new Set() : new Set(rows.slice(0, MAX_COMPANY_BULK).map((r) => r.id)) });
  };
  const clearSelection = () => setSelection({ key: listKey, ids: new Set() });

  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkRunId, setBulkRunId] = useState<string | null>(null);
  const startBulk = useStartCompanyBulkEnrich();
  const bulkRun = useCompanyBulkRun(bulkRunId);
  // Running until a status says otherwise; a failed poll leaves it unresolved, and dismissing releases it.
  const bulkRunning = bulkRunId !== null && (bulkRun.data?.status ?? "running") === "running";
  const runBulk = () =>
    startBulk.mutate(Array.from(selected), {
      onSuccess: (r) => {
        setConfirmBulk(false);
        clearSelection();
        setBulkRunId(r.run_id);
      },
      onError: () => setConfirmBulk(false),
    });

  return (
    <Box>
      {counts.isError && !counts.data ? (
        <ErrorNotice onRetry={() => void counts.refetch()} sx={{ mb: 2 }}>
          Couldn't load the pipeline. {isacErrorMessage(counts.error)}
        </ErrorNotice>
      ) : (
        <CompanyPipeline
          counts={counts.data?.funnel}
          loading={counts.isPending}
          selected={filters.stage}
          onSelect={(stage) => setFilters({ stage })}
        />
      )}

      <CompanyFilterBar
        filters={filters}
        regionMap={regionMap.data}
        subdivisions={subdivisions.data}
        onChange={setFilters}
        onClear={() => setSp(new URLSearchParams(), { replace: true })}
        canExport={total > 0}
        exporting={exporting}
        onExport={(format) => void exportCsv(format)}
      />

      {startBulk.isError && (
        <Alert severity="error" onClose={() => startBulk.reset()} sx={{ mb: 2 }}>
          Couldn't start the bulk enrichment. {isacErrorMessage(startBulk.error)}
        </Alert>
      )}
      {bulkRunId !== null && (
        <CompanyBulkProgress
          run={bulkRun.data}
          error={bulkRun.error}
          retrying={bulkRun.isFetching}
          onRetry={() => void bulkRun.refetch()}
          onDismiss={() => setBulkRunId(null)}
        />
      )}
      {selected.size > 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1, px: 1.5, py: 0.75, borderRadius: 1.5, bgcolor: "action.selected" }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {selected.size} selected
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button size="small" startIcon={<X size={16} />} onClick={clearSelection}>
            Clear
          </Button>
          <Button size="small" variant="contained" startIcon={<WandSparkles size={16} />} disabled={bulkRunning} onClick={() => setConfirmBulk(true)}>
            Enrich selected
          </Button>
        </Box>
      )}

      <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontVariantNumeric: "tabular-nums" }}>
        {companies.isPending ? "Loading companies…" : `${total.toLocaleString()} companies`}
      </Typography>

      {companies.isPending ? (
        <CircularProgress size={22} />
      ) : companies.isError && !companies.data ? (
        <ErrorNotice onRetry={() => void companies.refetch()} retrying={companies.isFetching}>
          Couldn't load the companies. {isacErrorMessage(companies.error)}
        </ErrorNotice>
      ) : rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
          No companies match these filters.
        </Typography>
      ) : (
        <Box sx={{ opacity: companies.isPlaceholderData ? 0.6 : 1 }}>
          <CompanyTable
            rows={rows}
            listSearch={listSearch}
            selected={selected}
            selectionDisabled={selectionLocked}
            onToggle={toggle}
            onToggleAll={toggleAll}
          />
        </Box>
      )}

      {pageCount > 1 && !companies.isError && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
          <Pagination
            count={pageCount}
            page={Math.min(filters.page, pageCount)}
            onChange={(_, p) => setPage(p)}
            size="small"
            shape="rounded"
            color="primary"
            disabled={companies.isFetching}
          />
        </Box>
      )}

      <ConfirmCompanyBulkEnrich
        open={confirmBulk}
        count={selected.size}
        starting={startBulk.isPending}
        onCancel={() => setConfirmBulk(false)}
        onConfirm={runBulk}
      />
      <Snackbar open={exportMsg !== null} autoHideDuration={6000} onClose={() => setExportMsg(null)} message={exportMsg} />
    </Box>
  );
}

function CompanyFilterBar({
  filters,
  regionMap,
  subdivisions,
  onChange,
  onClear,
  canExport,
  exporting,
  onExport,
}: {
  filters: CompanyFilters;
  regionMap: IsacGeoMap | undefined;
  subdivisions: IsacGeoMap | undefined;
  onChange: (patch: Partial<CompanyFilters>) => void;
  onClear: () => void;
  canExport: boolean;
  exporting: boolean;
  onExport: (format: "isac" | "linkedin") => void;
}) {
  const countries = countryOptions(regionMap, filters.region);
  const states = stateOptions(subdivisions, regionMap, filters.region, filters.country);
  // A state the new region or country no longer offers matches nothing; drop it.
  const keepState = (region: string, country: string) =>
    filters.state && !stateOptions(subdivisions, regionMap, region, country).includes(filters.state) ? "" : filters.state;

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 2 }}>
      <SearchBox
        key={filters.search}
        value={filters.search}
        placeholder="Search company name or domain"
        label="Search companies"
        onCommit={(search) => onChange({ search })}
      />
      <TextField
        select
        size="small"
        label="Region"
        value={filters.region}
        onChange={(e) => {
          const region = e.target.value;
          // Until the region map loads, membership is unknown, so a picked region drops the country.
          const country =
            filters.country && region && (!regionMap || !countryInRegion(regionMap, region, filters.country)) ? "" : filters.country;
          onChange({ region, country, state: keepState(region, country) });
        }}
        sx={SELECT_SX}
      >
        <MenuItem value="">All regions</MenuItem>
        {REGIONS.map((r) => (
          <MenuItem key={r} value={r}>
            {r}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size="small"
        label="Country"
        value={filters.country}
        onChange={(e) => onChange({ country: e.target.value, state: keepState(filters.region, e.target.value) })}
        sx={SELECT_SX}
        slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 360 } } } } } }}
      >
        <MenuItem value="">Any country</MenuItem>
        {filters.country && !countries.includes(filters.country) && <MenuItem value={filters.country}>{filters.country}</MenuItem>}
        {countries.map((c) => (
          <MenuItem key={c} value={c}>
            {c}
          </MenuItem>
        ))}
      </TextField>
      {(states.length > 0 || filters.state) && (
        <TextField
          select
          size="small"
          label="State"
          value={filters.state}
          onChange={(e) => onChange({ state: e.target.value })}
          sx={SELECT_SX}
          slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 360 } } } } } }}
        >
          <MenuItem value="">Any state</MenuItem>
          {filters.state && !states.includes(filters.state) && <MenuItem value={filters.state}>{filters.state}</MenuItem>}
          {states.map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </TextField>
      )}
      <Button
        size="small"
        variant={filters.following ? "contained" : "outlined"}
        startIcon={filters.following ? <BellRing size={16} /> : <Bell size={16} />}
        aria-pressed={filters.following}
        onClick={() => onChange({ following: !filters.following })}
      >
        Following
      </Button>
      <TextField select size="small" label="Sort" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value })} sx={{ minWidth: 200 }}>
        {Object.entries(COMPANY_SORTS).map(([value, label]) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      {hasAnyCompanyFilter(filters) && (
        <Button size="small" variant="text" onClick={onClear}>
          Clear filters
        </Button>
      )}
      <Box sx={{ flex: 1 }} />
      <ExportMenu
        disabled={!canExport}
        busy={exporting}
        onExport={onExport}
        csvHint="Every matching company, not just this page"
        linkedinHint="Campaign Manager company match template"
      />
    </Box>
  );
}
