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

import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  ListItemText,
  Menu,
  MenuItem,
  Pagination,
  Snackbar,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronDown, Download, FilterX, Search, Sparkles, WandSparkles, X } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { saveBlob } from "@utils/saveFile";
import { useIsacBulkRun, useIsacRegionMap, useIsacSubdivisions, useStartIsacBulkEnrich } from "../api/useIsac";
import { CompanyBulkProgress, ConfirmCompanyBulkEnrich } from "../companies/CompanyBulkEnrich";
import { useCompanyBulkRun, useStartCompanyBulkEnrich } from "../companies/useCompanyActions";
import IsacShell from "../components/IsacShell";
import { BulkEnrichProgress, ConfirmBulkEnrichDialog } from "../leads/BulkEnrich";
import { isacErrorMessage } from "../lib/isacError";
import FilterRail from "./FilterRail";
import { ApolloBulkProgress, ApolloListDialog, ConfirmAddDialog } from "./SearchDialogs";
import {
  clearFields,
  COMPANY_CSV,
  companyKey,
  defaultFilters,
  EXPORT_CAP,
  filterChips,
  filtersFromAi,
  hasFilters,
  ISAC_COMPANY_CSV,
  PERSON_CSV,
  personKey,
  readMode,
  readSearch,
  toCsv,
  writeSearch,
  type SearchFilters,
  type SearchState,
} from "./searchFilters";
import { CompanyResults, PeopleResults } from "./SearchResults";
import type { ProspectAiParse, ProspectCompany, ProspectPerson, SearchSource, SearchTab } from "./searchTypes";
import {
  useApolloBulkAdd,
  useFetchAllProspects,
  useImportCompany,
  useProspectAiParse,
  useProspectFacets,
  useProspectSearch,
  usePromotePerson,
  useSaveApolloList,
} from "./useSearch";

export default function IsacAdvancedSearchPage() {
  return (
    <IsacShell
      title="Advanced Search"
      subtitle="Find companies and people in ISAC's intent data, or in Apollo's live database, and add the new ones to ISAC."
    >
      <SearchScreen />
    </IsacShell>
  );
}

type Draft = Omit<SearchState, "page">;
type Row = ProspectCompany | ProspectPerson;

const rowKey = (tab: SearchTab, r: Row) => (tab === "companies" ? companyKey(r as ProspectCompany) : personKey(r as ProspectPerson));

function SearchScreen() {
  const [sp, setSp] = useSearchParams();
  const committed = readSearch(sp);
  // Before a search, the URL still holds the tab and source picked.
  const [draft, setDraft] = useState<Draft>(() => committed ?? { ...readMode(sp), filters: defaultFilters() });
  const { tab, source, filters } = draft;
  const results = useProspectSearch(committed);
  const facets = useProspectFacets();
  const regionMap = useIsacRegionMap();
  const subdivisions = useIsacSubdivisions();
  const [msg, setMsg] = useState<string | null>(null);

  const run = (next: Draft, page = 1) => {
    setDraft(next);
    setSp(writeSearch({ ...next, page }), { replace: true });
  };
  const [prompt, setPrompt] = useState("");
  const [ai, setAi] = useState<ProspectAiParse | null>(null);
  const aiParse = useProspectAiParse();
  // Bumped on every start-over, so an AI answer for the previous mode is dropped.
  const aiTicket = useRef(0);

  // Switching tab or source starts over: the other rail filters on different things.
  const startOver = (next: Draft) => {
    aiTicket.current += 1;
    aiParse.reset();
    setDraft(next);
    setAi(null);
    setSp(new URLSearchParams({ ...(next.tab !== "companies" && { tab: next.tab }), ...(next.source !== "isac" && { source: next.source }) }), {
      replace: true,
    });
  };
  const switchTo = (next: { tab: SearchTab; source: SearchSource }) => startOver({ ...next, filters });
  const patch = (p: Partial<SearchFilters>) => setDraft({ ...draft, filters: { ...filters, ...p } });
  const canSearch = hasFilters(filters, tab, source);
  const search = () => {
    if (canSearch) run(draft);
  };

  const askAi = () => {
    const text = prompt.trim();
    if (!text || aiParse.isPending) return;
    const ticket = aiTicket.current;
    aiParse.mutate(
      { prompt: text, tab, source },
      {
        onSuccess: (r) => {
          if (ticket !== aiTicket.current) return;
          setAi(r);
          run({ tab: r.tab, source: r.source, filters: filtersFromAi(r.tab, r.filters, defaultFilters()) });
        },
      },
    );
  };
  const reset = () => {
    setPrompt("");
    startOver({ tab, source, filters: defaultFilters() });
  };

  const shown = committed && results.data ? committed : null;
  const rows: Row[] = results.data?.items ?? [];
  const resultTab = committed?.tab ?? tab;
  const resultIsac = committed?.source === "isac";
  const chips = committed ? filterChips(committed.filters, committed.tab, committed.source) : [];

  // A selection belongs to the page of results it was made on.
  const listKey = sp.toString();
  const [selection, setSelection] = useState<{ key: string; keys: Set<string> }>({ key: listKey, keys: new Set() });
  if (selection.key !== listKey) setSelection({ key: listKey, keys: new Set() });
  const selected = selection.key === listKey ? selection.keys : new Set<string>();
  const locked = results.isPlaceholderData;
  const selectedRows = rows.filter((r) => selected.has(rowKey(resultTab, r)));
  const clearSelection = () => setSelection({ key: listKey, keys: new Set() });
  const selectionProps = {
    selected,
    locked,
    onToggle: (k: string) => {
      const next = new Set(selected);
      if (!next.delete(k)) next.add(k);
      setSelection({ key: listKey, keys: next });
    },
    onToggleAll: () => {
      const keys = rows.map((r) => rowKey(resultTab, r));
      setSelection({ key: listKey, keys: keys.every((k) => selected.has(k)) ? new Set() : new Set(keys) });
    },
  };

  // Rows added from Apollo this visit, so they show as in ISAC with a link.
  const [added, setAdded] = useState<Map<string, number | null>>(new Map());
  const markAdded = (k: string, id: number | null) => setAdded((m) => new Map(m).set(k, id));
  const importCompany = useImportCompany();
  const promotePerson = usePromotePerson();
  const [pendingAdd, setPendingAdd] = useState<string | null>(null);
  const addOne = () => {
    const row = rows.find((r) => rowKey(resultTab, r) === pendingAdd);
    if (!row || !pendingAdd) return;
    const k = pendingAdd;
    const done = (id: number | null, text: string) => {
      markAdded(k, id);
      setPendingAdd(null);
      setMsg(text);
    };
    const failed = (e: unknown) => {
      setPendingAdd(null);
      setMsg(`Couldn't add it to ISAC. ${isacErrorMessage(e)}`);
    };
    if (resultTab === "companies") {
      importCompany.mutate(row as ProspectCompany, {
        onSuccess: (r) => done(r.company_id, r.imported ? `Added ${r.name} to ISAC. It's being enriched.` : `${r.name} is already in ISAC. Its enrichment is being refreshed.`),
        onError: failed,
      });
    } else {
      promotePerson.mutate(row as ProspectPerson, {
        onSuccess: (r) => done(r.sf_lead_id, r.created ? `Added ${r.name} to ISAC as a prospect. They're being enriched.` : `${r.name} is already in ISAC, now linked. They're being enriched.`),
        onError: failed,
      });
    }
  };
  const adding = importCompany.isPending || promotePerson.isPending;

  // Bulk: ISAC rows rerun ISAC's own enrichment; Apollo rows are added one by one.
  const [confirmBulk, setConfirmBulk] = useState(false);
  const apolloBulk = useApolloBulkAdd(markAdded);
  const startCompanyBulk = useStartCompanyBulkEnrich();
  const startLeadBulk = useStartIsacBulkEnrich();
  const [companyRunId, setCompanyRunId] = useState<string | null>(null);
  const [leadRunId, setLeadRunId] = useState<string | null>(null);
  const companyRun = useCompanyBulkRun(companyRunId);
  const leadRun = useIsacBulkRun(leadRunId);
  const bulkRunning =
    apolloBulk.run?.running ||
    (companyRunId !== null && (companyRun.data?.status ?? "running") === "running") ||
    (leadRunId !== null && (leadRun.data?.status ?? "running") === "running");
  const runBulk = () => {
    if (!resultIsac) {
      setConfirmBulk(false);
      clearSelection();
      void apolloBulk.start(selectedRows.map((row) => ({ key: rowKey(resultTab, row), row })), resultTab);
      return;
    }
    const ids = selectedRows.map((r) => r.id).filter((id): id is number => typeof id === "number");
    const onSuccess = (r: { run_id: string }) => {
      setConfirmBulk(false);
      clearSelection();
      if (resultTab === "companies") setCompanyRunId(r.run_id);
      else setLeadRunId(r.run_id);
    };
    const onError = () => setConfirmBulk(false);
    if (resultTab === "companies") startCompanyBulk.mutate(ids, { onSuccess, onError });
    else startLeadBulk.mutate(ids, { onSuccess, onError });
  };
  const bulkStartError = startCompanyBulk.error ?? startLeadBulk.error;

  // Export and the Apollo list read every match, a page at a time.
  const fetchAll = useFetchAllProspects();
  const saveList = useSaveApolloList();
  const [exporting, setExporting] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [listSaving, setListSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const exportCsv = async () => {
    if (!committed) return;
    setExporting(true);
    try {
      const all = await fetchAll(committed, (n) => setProgress(`Fetching… ${n.toLocaleString()} so far`));
      const csv =
        committed.tab === "companies"
          ? toCsv(all as ProspectCompany[], committed.source === "isac" ? ISAC_COMPANY_CSV : COMPANY_CSV)
          : toCsv(all as ProspectPerson[], PERSON_CSV);
      saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${committed.tab}-${committed.source}-${new Date().toISOString().slice(0, 10)}.csv`);
      setMsg(`Exported ${all.length.toLocaleString()} ${committed.tab}.`);
    } catch (e) {
      setMsg(`CSV export failed. ${isacErrorMessage(e)}`);
    } finally {
      setExporting(false);
      setProgress(null);
    }
  };
  const saveApolloList = async (name: string) => {
    if (!committed) return;
    setListSaving(true);
    try {
      setProgress("Finding the companies…");
      const all = (await fetchAll(committed, (n) => setProgress(`Finding the companies… ${n.toLocaleString()} so far`))) as ProspectCompany[];
      const r = await saveList(name, all, (n) => setProgress(`Saving to Apollo… ${n.toLocaleString()} of ${all.length.toLocaleString()}`));
      if (r.error) {
        setMsg(r.created ? `Saved ${r.created.toLocaleString()} of ${all.length.toLocaleString()} to "${name}", then it failed. ${r.error}` : r.error);
      } else {
        setListOpen(false);
        setMsg(`Saved ${r.created.toLocaleString()} companies to the Apollo list "${name}"${r.failed ? ` (${r.failed.toLocaleString()} failed)` : ""}.`);
      }
    } catch (e) {
      setMsg(`Couldn't read the companies to save. ${isacErrorMessage(e)}`);
    } finally {
      setListSaving(false);
      setProgress(null);
    }
  };

  const total = results.data?.total ?? 0;
  const perPage = results.data?.per_page || 25;
  const pageCount = Math.max(1, Math.ceil(total / perPage));

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "280px minmax(0, 1fr)" }, gap: 2, alignItems: "start" }}>
      <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, overflow: "hidden" }}>
        <Box sx={{ p: 1.5, borderBottom: 1, borderColor: "divider" }}>
          <ToggleButtonGroup exclusive fullWidth size="small" value={tab} onChange={(_, v: SearchTab | null) => v && switchTo({ tab: v, source })} aria-label="Search for">
            <ToggleButton value="companies">Companies</ToggleButton>
            <ToggleButton value="people">People</ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={source}
            onChange={(_, v: SearchSource | null) => v && switchTo({ tab, source: v })}
            aria-label="Search in"
            sx={{ mt: 1 }}
          >
            <ToggleButton value="isac">ISAC data</ToggleButton>
            <ToggleButton value="apollo">Apollo (live)</ToggleButton>
          </ToggleButtonGroup>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            {source === "isac"
              ? "Our data, filtered on intent: funnel stage, buying stage, pipeline and the lead journey."
              : "Apollo's live database, with its full firmographic search. Searching is free; adding to ISAC spends credits."}
          </Typography>
          {tab === "people" && (
            <TextField
              size="small"
              fullWidth
              sx={{ mt: 1.5 }}
              placeholder={source === "isac" ? "Name or email" : "Name"}
              value={filters.personName}
              onChange={(e) => patch({ personName: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") search();
              }}
              slotProps={{
                htmlInput: { "aria-label": source === "isac" ? "Search by name or email" : "Search by name" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}
        </Box>
        <FilterRail
          tab={tab}
          source={source}
          filters={filters}
          onChange={patch}
          facets={facets.data}
          regionMap={regionMap.data}
          subdivisions={subdivisions.data}
        />
        <Box sx={{ p: 1.5, display: "flex", flexDirection: "column", gap: 1 }}>
          <Button variant="contained" startIcon={<Search size={16} />} disabled={!canSearch || results.isFetching} onClick={search}>
            Search {source === "isac" ? "ISAC" : "Apollo"}
          </Button>
          {(committed || ai || canSearch) && (
            <Button startIcon={<FilterX size={16} />} onClick={reset}>
              Reset filters
            </Button>
          )}
        </Box>
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", gap: 1, mb: 2 }}>
          <TextField
            size="small"
            fullWidth
            value={prompt}
            disabled={aiParse.isPending}
            placeholder={'Describe who you need, e.g. "hot banks in Europe in our pipeline" or "CTOs at German companies over 1,000 people using Kong"'}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") askAi();
            }}
            slotProps={{
              htmlInput: { "aria-label": "Describe who you need" },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Sparkles size={16} />
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button
            variant="contained"
            startIcon={aiParse.isPending ? <CircularProgress size={14} color="inherit" /> : <Sparkles size={16} />}
            disabled={aiParse.isPending || !prompt.trim()}
            onClick={askAi}
            sx={{ flexShrink: 0 }}
          >
            Ask AI
          </Button>
        </Box>
        {aiParse.isError && (
          <Alert severity="error" onClose={() => aiParse.reset()} sx={{ mb: 2 }}>
            The AI couldn't turn that into filters. {isacErrorMessage(aiParse.error)}
          </Alert>
        )}
        {ai && (
          <Alert
            severity="info"
            icon={<Sparkles size={18} />}
            sx={{ mb: 2 }}
            action={
              <IconButton size="small" aria-label="Dismiss the AI summary" onClick={() => setAi(null)}>
                <X size={16} />
              </IconButton>
            }
          >
            {ai.explanation && <Typography variant="body2">{ai.explanation}</Typography>}
            <Typography variant="caption" color="text.secondary">
              Searched {ai.source === "apollo" ? "Apollo" : "ISAC"} for {ai.tab}. Adjust any filter on the left and search again.
            </Typography>
          </Alert>
        )}

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
            {shown ? `${total.toLocaleString()} ${shown.tab}` : `Find ${tab}`}
          </Typography>
          {shown && <Chip size="small" variant="outlined" label={shown.source === "apollo" ? "Apollo (live)" : "ISAC data"} />}
          <Box sx={{ flex: 1 }} />
          {shown && rows.length > 0 && (
            <ResultsExport
              companies={shown.tab === "companies"}
              busy={exporting || listSaving}
              progress={exporting ? progress : null}
              onCsv={() => void exportCsv()}
              onApolloList={() => setListOpen(true)}
            />
          )}
        </Box>

        {chips.length > 0 && (
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mb: 2 }}>
            {chips.map((c) => (
              <Chip
                key={c.key}
                size="small"
                label={c.label}
                onDelete={() => {
                  const next = { tab: committed!.tab, source: committed!.source, filters: clearFields(committed!.filters, c.clear) };
                  if (hasFilters(next.filters, next.tab, next.source)) run(next);
                  else reset();
                }}
              />
            ))}
          </Box>
        )}

        {bulkStartError && (
          <Alert
            severity="error"
            onClose={() => {
              startCompanyBulk.reset();
              startLeadBulk.reset();
            }}
            sx={{ mb: 2 }}
          >
            Couldn't start the bulk enrichment. {isacErrorMessage(bulkStartError)}
          </Alert>
        )}
        {apolloBulk.run && <ApolloBulkProgress tab={resultTab} run={apolloBulk.run} onDismiss={apolloBulk.dismiss} />}
        {companyRunId !== null && (
          <CompanyBulkProgress
            run={companyRun.data}
            error={companyRun.error}
            retrying={companyRun.isFetching}
            onRetry={() => void companyRun.refetch()}
            onDismiss={() => setCompanyRunId(null)}
          />
        )}
        {leadRunId !== null && (
          <BulkEnrichProgress
            run={leadRun.data}
            error={leadRun.error}
            retrying={leadRun.isFetching}
            onRetry={() => void leadRun.refetch()}
            onDismiss={() => setLeadRunId(null)}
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
              {resultIsac ? "Enrich selected" : "Add selected to ISAC"}
            </Button>
          </Box>
        )}

        {!committed ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: "center" }}>
            Pick filters on the left and search, or describe who you need. ISAC searches our intent data; Apollo searches its live database, free.
          </Typography>
        ) : results.isError && !results.data ? (
          <ErrorNotice onRetry={() => void results.refetch()}>Search failed. {isacErrorMessage(results.error)}</ErrorNotice>
        ) : results.isPending ? (
          <CircularProgress size={22} />
        ) : rows.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: "center" }}>
            Nothing matches these filters{resultIsac ? " in ISAC. Try Apollo for new prospects." : "."}
          </Typography>
        ) : (
          <Box sx={{ opacity: locked ? 0.6 : 1, transition: "opacity 0.2s" }}>
            {resultTab === "companies" ? (
              <CompanyResults
                rows={rows as ProspectCompany[]}
                isac={resultIsac}
                selection={selectionProps}
                adding={{ added, busy: adding || !!apolloBulk.run?.running, onAdd: setPendingAdd }}
              />
            ) : (
              <PeopleResults
                rows={rows as ProspectPerson[]}
                isac={resultIsac}
                selection={selectionProps}
                adding={{ added, busy: adding || !!apolloBulk.run?.running, onAdd: setPendingAdd }}
              />
            )}
            {pageCount > 1 && (
              <Pagination
                sx={{ mt: 2, display: "flex", justifyContent: "center" }}
                count={pageCount}
                page={committed.page}
                disabled={locked}
                onChange={(_, page) => run({ tab: committed.tab, source: committed.source, filters: committed.filters }, page)}
              />
            )}
          </Box>
        )}
      </Box>

      <ConfirmAddDialog
        open={pendingAdd !== null}
        tab={resultTab}
        count={1}
        busy={adding}
        onCancel={() => setPendingAdd(null)}
        onConfirm={addOne}
      />
      {resultIsac && resultTab === "companies" && (
        <ConfirmCompanyBulkEnrich
          open={confirmBulk}
          count={selectedRows.length}
          starting={startCompanyBulk.isPending}
          onCancel={() => setConfirmBulk(false)}
          onConfirm={runBulk}
        />
      )}
      {resultIsac && resultTab === "people" && (
        <ConfirmBulkEnrichDialog
          open={confirmBulk}
          count={selectedRows.length}
          starting={startLeadBulk.isPending}
          onCancel={() => setConfirmBulk(false)}
          onConfirm={runBulk}
        />
      )}
      {!resultIsac && (
        <ConfirmAddDialog
          open={confirmBulk}
          tab={resultTab}
          count={selectedRows.length}
          busy={false}
          onCancel={() => setConfirmBulk(false)}
          onConfirm={runBulk}
        />
      )}
      <ApolloListDialog open={listOpen} saving={listSaving} progress={progress} onCancel={() => setListOpen(false)} onSave={(n) => void saveApolloList(n)} />
      <Snackbar open={msg !== null} autoHideDuration={6000} onClose={() => setMsg(null)} message={msg} />
    </Box>
  );
}

function ResultsExport({
  companies,
  busy,
  progress,
  onCsv,
  onApolloList,
}: {
  companies: boolean;
  busy: boolean;
  /** How far a running export has got, e.g. "Fetching… 300 so far". */
  progress: string | null;
  onCsv: () => void;
  onApolloList: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const pick = (fn: () => void) => () => {
    setAnchor(null);
    fn();
  };
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<Download size={16} />}
        endIcon={<ChevronDown size={16} />}
        disabled={busy}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
      >
        <span role="status">{busy ? (progress ?? "Exporting…") : "Export"}</span>
      </Button>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        <MenuItem onClick={pick(onCsv)}>
          <ListItemText primary="CSV" secondary={`Every match, up to ${EXPORT_CAP.toLocaleString()} rows`} />
        </MenuItem>
        {companies && (
          <MenuItem onClick={pick(onApolloList)}>
            <ListItemText primary="Save to an Apollo list" secondary="Adds these companies to an Apollo account list" />
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
