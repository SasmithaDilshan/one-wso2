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

import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Link,
  MenuItem,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { companyPath } from "../companies/companyFilters";
import IsacShell from "../components/IsacShell";
import { SearchBox } from "../leads/LeadFilterBar";
import { leadPath } from "../leads/leadFilters";
import { isacErrorMessage } from "../lib/isacError";
import { httpUrl } from "../lib/leadFormat";
import type { IsacReoLeadRow } from "./intelTypes";
import { useDismissReoLead, useIsacReoLeads, usePromoteReoLeadFromList } from "./useIntel";

const PAGE_SIZE = 25;
const STATUSES = [
  ["new", "New"],
  ["promoted", "Promoted"],
  ["dismissed", "Dismissed"],
  ["all", "All"],
] as const;
const STATUS_COLOR: Record<string, "info" | "success" | "default"> = { new: "info", promoted: "success", dismissed: "default" };
const scoreColor = (s: number | null) => (s == null ? "default" : s >= 70 ? "error" : s >= 40 ? "warning" : "info");

export default function IsacReoLeadsPage() {
  return (
    <IsacShell
      title="Reo Leads"
      subtitle="Net-new developer and buyer leads from Reo.dev, kept apart from first-party leads until you promote them. Sync them from Data Ingestion."
    >
      <ReoLeads />
    </IsacShell>
  );
}

function ReoLeads() {
  const [sp, setSp] = useSearchParams();
  const status = STATUSES.some(([v]) => v === sp.get("status")) ? sp.get("status")! : "new";
  const search = (sp.get("q") ?? "").trim();
  const pageNo = Number(sp.get("page"));
  const page = Number.isInteger(pageNo) && pageNo > 1 ? pageNo : 1;

  const set = (patch: { status?: string; q?: string; page?: number }) => {
    const next = { status, q: search, page: 1, ...patch };
    const p = new URLSearchParams();
    if (next.status !== "new") p.set("status", next.status);
    if (next.q) p.set("q", next.q);
    if (next.page > 1) p.set("page", String(next.page));
    setSp(p, { replace: true });
  };

  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  if (status !== "all") params.set("lead_status", status);
  if (search) params.set("q", search);
  const leads = useIsacReoLeads(params);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = leads.data?.items ?? [];
  const pages = Math.max(1, leads.data?.pages ?? 1);

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 2 }}>
        <TextField select size="small" label="Status" value={status} onChange={(e) => set({ status: e.target.value })} sx={{ minWidth: 150 }}>
          {STATUSES.map(([v, label]) => (
            <MenuItem key={v} value={v}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <SearchBox
          key={search}
          value={search}
          placeholder="Search name, email or company"
          label="Search Reo leads"
          onCommit={(q) => set({ q })}
        />
        <Box sx={{ flex: 1 }} />
        {leads.data && (
          <Typography variant="body2" color="text.secondary">
            {leads.data.total.toLocaleString()} leads
          </Typography>
        )}
      </Box>

      {notice && (
        <Alert severity="success" onClose={() => setNotice(null)} sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}

      {leads.isPending ? (
        <CircularProgress size={22} />
      ) : leads.isError && !leads.data ? (
        <ErrorNotice onRetry={() => void leads.refetch()} retrying={leads.isFetching}>
          Couldn't load the Reo leads. {isacErrorMessage(leads.error)}
        </ErrorNotice>
      ) : rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
          No Reo leads match these filters.
        </Typography>
      ) : (
        <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, opacity: leads.isPlaceholderData ? 0.6 : 1 }}>
          <Table size="small" aria-label="Reo leads">
            <TableHead>
              <TableRow>
                {["Person", "Company", "Segment", "Reo score", "Activity", "Status", ""].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((l) => (
                <ReoLeadRow key={l.id} lead={l} onDone={setNotice} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {pages > 1 && !leads.isError && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
          <Pagination
            count={pages}
            page={Math.min(page, pages)}
            onChange={(_, p) => set({ page: p })}
            size="small"
            shape="rounded"
            color="primary"
            disabled={leads.isFetching}
          />
        </Box>
      )}
    </Box>
  );
}

function ReoLeadRow({ lead: l, onDone }: { lead: IsacReoLeadRow; onDone: (message: string) => void }) {
  const promote = usePromoteReoLeadFromList();
  const dismiss = useDismissReoLead();
  const busy = promote.isPending || dismiss.isPending;
  const name = [l.first_name, l.last_name].filter(Boolean).join(" ") || "—";
  const reoLink = httpUrl(l.reo_developer_link);
  const error = promote.error ?? dismiss.error;

  return (
    <TableRow hover>
      <TableCell sx={{ maxWidth: 280 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            {name}
          </Typography>
          {reoLink && (
            <Link href={reoLink} target="_blank" rel="noopener noreferrer" underline="hover" variant="caption">
              Reo.dev
            </Link>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {[l.job_title, l.email].filter(Boolean).join(" · ") || "—"}
        </Typography>
      </TableCell>
      <TableCell sx={{ maxWidth: 240 }}>
        {l.company_id ? (
          <Link component={RouterLink} to={companyPath(l.company_id)} underline="hover" variant="body2" noWrap sx={{ display: "block" }}>
            {l.raw_company_name || l.account_domain || `Company #${l.company_id}`}
          </Link>
        ) : (
          <Typography variant="body2" noWrap>
            {l.raw_company_name || "—"}
          </Typography>
        )}
        {l.account_domain && (
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {l.account_domain}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <Typography variant="caption" color="text.secondary">
          {l.segment_name || "—"}
        </Typography>
      </TableCell>
      <TableCell>
        <Chip size="small" variant="outlined" color={scoreColor(l.reo_score)} label={l.reo_score ?? "—"} />
      </TableCell>
      <TableCell>
        <Typography variant="caption">{l.activity_score || "—"}</Typography>
      </TableCell>
      <TableCell>
        <Chip size="small" variant="outlined" color={STATUS_COLOR[l.status] ?? "default"} label={l.status} sx={{ textTransform: "capitalize" }} />
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
        {l.status === "promoted" ? (
          l.promoted_lead_id ? (
            <Link component={RouterLink} to={leadPath(l.promoted_lead_id)} underline="hover" variant="caption">
              Open lead
            </Link>
          ) : (
            <Typography variant="caption" color="text.secondary">
              Promoted
            </Typography>
          )
        ) : (
          <>
            <Tooltip title="Make this a first-party lead, or link it to an existing lead with the same email." describeChild>
              <Button
                size="small"
                variant="contained"
                disabled={busy}
                onClick={() =>
                  promote.mutate(l.id, {
                    onSuccess: (r) =>
                      onDone(
                        r.status === "already_promoted"
                          ? `${name} was already promoted.`
                          : r.created
                            ? `Promoted ${name}: created a new lead.`
                            : `Promoted ${name}: linked to an existing lead.`,
                      ),
                  })
                }
              >
                Promote
              </Button>
            </Tooltip>
            {l.status !== "dismissed" && (
              <Button size="small" disabled={busy} sx={{ ml: 0.5 }} onClick={() => dismiss.mutate(l.id, { onSuccess: () => onDone(`Dismissed ${name}.`) })}>
                Dismiss
              </Button>
            )}
          </>
        )}
        {error && (
          <Typography variant="caption" color="error.main" component="div">
            {isacErrorMessage(error)}
          </Typography>
        )}
      </TableCell>
    </TableRow>
  );
}
