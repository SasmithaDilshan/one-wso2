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

import type { JSX, ReactNode } from "react";
import { Box, Button, Skeleton, TablePagination, Typography } from "@wso2/oxygen-ui";
import type { BudgetApprovalItem } from "../api/engagementTypes";
import { PersonTwo } from "../components/PersonChip";
import { fmtRange } from "../model/format";
import ApprovalChip from "./ApprovalChip";
import { usdWhole } from "./budgetFormat";

/**
 * The `grid-template-columns` of a row and of its header: the traveller, the trip, the budget line, the estimated cost, the decision when `status` is
 * true, and the Review button. The rest of an approval is in the popup.
 */
const rowColumns = (status: boolean) => `minmax(0, 1.7fr) minmax(0, 1.7fr) minmax(0, 1.2fr) minmax(0, 1fr)${status ? " minmax(0, 1.1fr)" : ""} 96px`;

export interface RowsPager {
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly onPage: (page: number) => void;
}

/**
 * The approvals as short rows: traveller, trip, budget line, estimated cost and one Review button. The whole row opens the same popup. On a narrow screen the
 * cells stack. With no rows only `empty` shows, with no column headers above nothing. `showStatus` adds the decision, for lists of decided allocations.
 */
export default function ApprovalRows({
  label,
  items,
  rowKey,
  onOpen,
  empty,
  loading = false,
  refreshing = false,
  showStatus = false,
  pagination,
}: {
  readonly label: string;
  readonly items: readonly BudgetApprovalItem[];
  readonly rowKey: (item: BudgetApprovalItem) => string;
  readonly onOpen: (item: BudgetApprovalItem) => void;
  readonly empty: ReactNode;
  readonly loading?: boolean;
  readonly refreshing?: boolean;
  readonly showStatus?: boolean;
  readonly pagination?: RowsPager;
}): JSX.Element {
  if (!loading && items.length === 0) return <>{empty}</>;
  const cols = rowColumns(showStatus);
  const head = (text: string, right = false) => (
    <Box role="columnheader" sx={{ textAlign: right ? "right" : undefined }}>
      {text}
    </Box>
  );
  return (
    <Box>
      <Box role="table" aria-label={label} aria-busy={loading || undefined} sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, overflow: "hidden", opacity: refreshing ? 0.6 : 1 }}>
        <Box role="row" sx={{ display: { xs: "none", md: "grid" }, position: "relative", gridTemplateColumns: cols, columnGap: 2, px: 2, py: 1, fontSize: 12.5, color: "text.secondary" }}>
          {head("Traveller")}
          {head("Trip")}
          {head("Budget Line")}
          {head("Estimated Cost")}
          {showStatus ? head("Status") : null}
          <Box role="columnheader" sx={{ textAlign: "right" }}>
            <Box component="span" sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Actions</Box>
          </Box>
        </Box>
        {loading
          ? [0, 1, 2].map((i) => (
              <Box key={i} sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: "divider" }}>
                <Skeleton variant="text" height={36} />
              </Box>
            ))
          : items.map((t) => {
              const cost = t.breakdown?.typicalCostUsd ?? t.typicalCostUsd;
              const open = () => onOpen(t);
              return (
                <Box
                  key={rowKey(t)}
                  role="row"
                  tabIndex={0}
                  onClick={open}
                  onKeyDown={(ev) => {
                    if (ev.target === ev.currentTarget && (ev.key === "Enter" || ev.key === " ")) {
                      ev.preventDefault();
                      open();
                    }
                  }}
                  sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: cols }, columnGap: 2, rowGap: 0.75, alignItems: "center", px: 2, py: 1.5, borderTop: 1, borderColor: "divider", cursor: "pointer", fontSize: 13, minWidth: 0, "&:hover": { bgcolor: "action.hover" }, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 } }}
                >
                  <Box role="cell" sx={{ minWidth: 0 }}>
                    <PersonTwo name={t.travellerName} email={t.travellerEmail} sub={t.travellerEmail} />
                  </Box>
                  <Box role="cell" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{`${t.country || "—"} · ${fmtRange(t.startDate, t.endDate)}`}</Box>
                  <Box role="cell" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{t.lineName || "—"}</Box>
                  <Box role="cell" sx={{ minWidth: 0, fontVariantNumeric: "tabular-nums" }}>{cost === undefined ? "—" : `about ${usdWhole(cost)}`}</Box>
                  {showStatus ? (
                    <Box role="cell" sx={{ minWidth: 0 }}>
                      <ApprovalChip status={t.approval.status} />
                      {t.approval.status === "Rejected" ? (
                        <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 0.25 }}>{t.approval.reason}</Typography>
                      ) : t.approval.decidedBy ? (
                        <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 0.25 }}>{t.approval.decidedBy}</Typography>
                      ) : null}
                    </Box>
                  ) : null}
                  <Box role="cell" sx={{ textAlign: { xs: "left", md: "right" } }}>
                    <Button
                      size="small"
                      variant={t.canDecide ? "contained" : "outlined"}
                      aria-label={`${t.canDecide ? "Review" : "View"} ${t.travellerName}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        open();
                      }}
                      sx={{ fontWeight: 600 }}
                    >
                      {t.canDecide ? "Review" : "View"}
                    </Button>
                  </Box>
                </Box>
              );
            })}
      </Box>
      {pagination && pagination.total > pagination.pageSize ? (
        <TablePagination component="div" count={pagination.total} page={pagination.page} rowsPerPage={pagination.pageSize} rowsPerPageOptions={[pagination.pageSize]} onPageChange={(_, p) => pagination.onPage(p)} />
      ) : null}
    </Box>
  );
}
