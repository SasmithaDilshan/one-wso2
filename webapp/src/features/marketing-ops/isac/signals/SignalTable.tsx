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

import { Fragment, useState, type ReactNode } from "react";
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronRight, Search } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { isacErrorMessage } from "../lib/isacError";
import { cellText, signalParams, type SignalSort } from "./signalParams";
import { useSignalPage, type SignalUrl } from "./useSignals";

export const SIGNAL_PAGE_SIZE = 50;
const REGIONS = ["APAC", "Europe", "North America", "Latin America", "Africa", "Middle East"];
const FILTER_DEBOUNCE_MS = 400;

export interface SignalColumn<T> {
  key: string;
  header: string;
  /** Where the value comes from, such as the Salesforce field; shown on hover. */
  source?: string;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
  filterable?: boolean;
}

export default function SignalTable<T extends { id: number }>({
  label,
  url,
  columns,
  defaultSort = null,
  region: withRegion = false,
  searchPlaceholder,
  params,
  toolbar,
  expand,
  expandLabel = "details",
}: {
  label: string;
  url: SignalUrl;
  columns: SignalColumn<T>[];
  defaultSort?: SignalSort | null;
  region?: boolean;
  /** Turns on the search box. */
  searchPlaceholder?: string;
  /** Fixed parameters from the page, such as a product or a date range. */
  params?: Record<string, string>;
  toolbar?: ReactNode;
  expand?: (row: T) => ReactNode;
  expandLabel?: string;
}) {
  const [sort, setSort] = useState<SignalSort | null>(defaultSort);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [region, setRegion] = useState("");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  const settledFilters = useDebouncedValue(filters, FILTER_DEBOUNCE_MS);

  // Any change to what is listed goes back to page 1.
  const listed = signalParams({ sort, filters: settledFilters, region, search, params }).toString();
  const [paging, setPaging] = useState({ listed, page: 1 });
  const page = paging.listed === listed ? paging.page : 1;
  const query = new URLSearchParams(listed);
  query.set("page", String(page));
  query.set("page_size", String(SIGNAL_PAGE_SIZE));

  const list = useSignalPage<T>(url, query);
  const rows = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, list.data?.pages ?? 1);
  const anyFilterable = columns.some((c) => c.filterable !== false);
  const width = columns.length + (expand ? 1 : 0);

  const toggleSort = (field: string) =>
    setSort((s) => (s?.field === field ? { field, dir: s.dir === "asc" ? "desc" : "asc" } : { field, dir: "asc" }));
  const toggleRow = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1.5 }}>
        {searchPlaceholder && <SearchBox key={search} value={search} placeholder={searchPlaceholder} label={label} onCommit={setSearch} />}
        {toolbar}
        {withRegion && (
          <TextField select size="small" label="Region" value={region} onChange={(e) => setRegion(e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">All regions</MenuItem>
            {REGIONS.map((r) => (
              <MenuItem key={r} value={r}>
                {r}
              </MenuItem>
            ))}
          </TextField>
        )}
        <Box sx={{ flex: 1 }} />
        {list.data && (
          <Typography variant="body2" color="text.secondary">
            {total.toLocaleString()} record{total === 1 ? "" : "s"}
          </Typography>
        )}
      </Box>

      {list.isError && !list.data ? (
        <ErrorNotice onRetry={() => void list.refetch()} retrying={list.isFetching}>
          Couldn't load {label}. {isacErrorMessage(list.error)}
        </ErrorNotice>
      ) : (
        <>
          <Box sx={{ height: 4 }}>{list.isFetching && list.data && <LinearProgress />}</Box>
          <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, maxHeight: "70vh" }}>
            <Table size="small" stickyHeader aria-label={label}>
              <TableHead>
                <TableRow>
                  {expand && <TableCell padding="checkbox" />}
                  {columns.map((c) => (
                    <TableCell key={c.key} sx={{ whiteSpace: "nowrap", fontWeight: 600 }} sortDirection={sort?.field === c.key ? sort.dir : false}>
                      <Tooltip title={c.source ?? ""} placement="top" describeChild>
                        {c.sortable === false ? (
                          <span>{c.header}</span>
                        ) : (
                          <TableSortLabel
                            active={sort?.field === c.key}
                            direction={sort?.field === c.key ? sort.dir : "asc"}
                            onClick={() => toggleSort(c.key)}
                          >
                            {c.header}
                          </TableSortLabel>
                        )}
                      </Tooltip>
                    </TableCell>
                  ))}
                </TableRow>
                {anyFilterable && (
                  <TableRow>
                    {expand && <TableCell padding="checkbox" sx={{ top: 37 }} />}
                    {columns.map((c) => (
                      <TableCell key={c.key} sx={{ top: 37, py: 0.5 }}>
                        {c.filterable !== false && (
                          <TextField
                            size="small"
                            variant="standard"
                            placeholder="Filter…"
                            value={filters[c.key] ?? ""}
                            onChange={(e) => setFilters((f) => ({ ...f, [c.key]: e.target.value }))}
                            slotProps={{ htmlInput: { "aria-label": `Filter ${c.header}` } }}
                            sx={{ minWidth: 90 }}
                          />
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                )}
              </TableHead>
              <TableBody>
                {list.isPending ? (
                  <TableRow>
                    <TableCell colSpan={width} align="center" sx={{ py: 4 }}>
                      <CircularProgress size={22} />
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={width} align="center" sx={{ py: 4, color: "text.secondary" }}>
                      No records match.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => {
                    const open = expanded.has(row.id);
                    return (
                      <Fragment key={row.id}>
                        <TableRow hover>
                          {expand && (
                            <TableCell padding="checkbox">
                              <IconButton
                                size="small"
                                aria-label={`${open ? "Hide" : "Show"} ${expandLabel}`}
                                aria-expanded={open}
                                onClick={() => toggleRow(row.id)}
                              >
                                <ChevronRight size={16} style={{ transform: open ? "rotate(90deg)" : undefined, transition: "transform 0.15s" }} />
                              </IconButton>
                            </TableCell>
                          )}
                          {columns.map((c) => (
                            <TableCell key={c.key} sx={{ whiteSpace: "nowrap", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis" }}>
                              {c.render ? c.render(row) : cellText((row as Record<string, unknown>)[c.key])}
                            </TableCell>
                          ))}
                        </TableRow>
                        {open && expand && (
                          <TableRow>
                            <TableCell colSpan={width} sx={{ bgcolor: "action.hover" }}>
                              {expand(row)}
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {pages > 1 && (
            <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
              <Pagination
                count={pages}
                page={page}
                onChange={(_e, p) => setPaging({ listed, page: p })}
              />
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

function SearchBox({
  value,
  placeholder,
  label,
  onCommit,
}: {
  value: string;
  placeholder: string;
  label: string;
  onCommit: (search: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const commit = () => onCommit(draft.trim());
  return (
    <Box sx={{ display: "flex", gap: 1, flex: "1 1 280px", maxWidth: 420 }}>
      <TextField
        size="small"
        fullWidth
        placeholder={placeholder}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          if (e.target.value === "" && value) onCommit("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        slotProps={{
          htmlInput: { "aria-label": `Search ${label}` },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} />
              </InputAdornment>
            ),
          },
        }}
      />
      <Button variant="contained" size="small" onClick={commit}>
        Search
      </Button>
    </Box>
  );
}
