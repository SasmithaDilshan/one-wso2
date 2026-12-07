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

import { useState, type JSX } from "react";
import { useSearchParams } from "react-router";
import { Alert, Box, TablePagination, Typography } from "@wso2/oxygen-ui";
import { useBudgetApprovals } from "../api/budgetApi";
import { approvalKey } from "../api/engagementMappers";
import type { BudgetApprovalItem } from "../api/engagementTypes";
import { Empty, Failed } from "../components/ListCard";
import ListToolbar, { type FilterDef } from "../components/ListToolbar";
import { useListView } from "../model/useListView";
import ApprovalRows from "./ApprovalRows";
import DecideBudgetDialog from "./DecideBudgetDialog";
import { GoLiveHint } from "./GoLive";

const FILTERS: FilterDef[] = [
  {
    key: "status",
    label: "Show",
    type: "select",
    options: [
      ["pending", "Pending"],
      ["decided", "Decided in the last 90 days"],
    ],
  },
];

function Section({ title, note, children }: { readonly title: string; readonly note?: string; readonly children: React.ReactNode }): JSX.Element {
  return (
    <Box sx={{ mt: 2, minWidth: 0, maxWidth: "100%" }}>
      <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>
        {title}
      </Typography>
      {note ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {note}
        </Typography>
      ) : null}
      {children}
    </Box>
  );
}

/**
 * The allocations waiting for the signed-in person's budget decision, or decided in the last 90 days: the budget owner's, a leadership section for a leadership
 * approver. `?allocation=` (from an email) opens that allocation's decision.
 */
export default function BudgetApprovalsList(): JSX.Element {
  const list = useListView("budget-approvals");
  const [params, setParams] = useSearchParams();
  const decided = list.filters.status === "decided";
  const query = useBudgetApprovals({ status: decided ? "decided" : "pending", limit: list.pageSize, offset: list.page * list.pageSize });
  const page = query.data;
  const rows = page?.items ?? [];
  const owner = rows.filter((t) => t.stage !== "LEADERSHIP");
  const leadership = rows.filter((t) => t.stage === "LEADERSHIP");
  const sections = !decided && Boolean(page?.leadership);
  const [deciding, setDeciding] = useState<BudgetApprovalItem | null>(null);
  // A link from an email names an allocation. It is asked for by itself, so it is found whatever page the list is on: pending first, then decided.
  const linkedId = params.get("allocation");
  const asked = Boolean(linkedId) && !page?.notActive;
  const linkedPending = useBudgetApprovals({ status: "pending", allocationId: linkedId ?? undefined, limit: 1 }, asked);
  const pendingItem = linkedPending.data?.items.find((t) => t.allocationId === linkedId);
  const linkedDecided = useBudgetApprovals({ status: "decided", allocationId: linkedId ?? undefined, limit: 1 }, asked && linkedPending.isSuccess && !pendingItem);
  const decidedItem = linkedDecided.data?.items.find((t) => t.allocationId === linkedId);
  const linkedRow = pendingItem ?? decidedItem;
  const linkedFailed = linkedPending.isError || linkedDecided.isError;
  const linkedLoading = asked && !linkedFailed && (linkedPending.isPending || (!pendingItem && linkedPending.isSuccess && linkedDecided.isPending));
  const linked = pendingItem?.canDecide ? pendingItem : undefined;
  // The linked item is copied into state when it first opens, so the dialog does not depend on a query that its own error handler refreshes: a 409
  // ("decided already") refetches the link, and the dialog must stay to show the server's message.
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (linked && !deciding && dismissed !== linked.allocationId) setDeciding(linked);
  const open = deciding;
  const close = () => {
    setDeciding(null);
    if (linkedId) setDismissed(linkedId);
    if (linkedId)
      setParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.delete("allocation");
          return next;
        },
        { replace: true },
      );
  };
  const pager = list.pager(page?.total ?? 0, query.isPlaceholderData);
  const table = (label: string, items: readonly BudgetApprovalItem[], empty: JSX.Element, paged: boolean, showStatus = false) => (
    <ApprovalRows label={label} items={items} rowKey={approvalKey} onOpen={setDeciding} empty={empty} showStatus={showStatus} loading={query.isPending} refreshing={query.isPlaceholderData} pagination={paged ? pager : undefined} />
  );
  const nothing = <Empty title="Nothing Waiting for Travel Budget Approval" body="Allocations on your budget lines appear here for your approval." />;
  // With two sections sharing one pager, an empty section may only be empty on this page.
  const elsewhere = pager.total > rows.length;
  const none = (title: string, body: string) => (elsewhere ? <Empty title="Nothing on This Page" body="Use the pager to see the other pages." /> : <Empty title={title} body={body} />);
  return (
    <>
      <ListToolbar
        filters={FILTERS}
        applied={Object.fromEntries(FILTERS.flatMap((f) => (list.filters[f.key] ? [[f.key, list.filters[f.key]]] : [])))}
        onApply={list.setFilters}
        onRemove={list.removeFilter}
      />
      <GoLiveHint goLive={page?.goLive} notActive={page?.notActive} />
      {linkedId && !page?.notActive && !linkedLoading && !linked ? (
        <Section title="Linked Allocation" note={linkedRow ? (decidedItem ? `Allocation ${linkedId} is already decided.` : "You cannot decide this allocation right now.") : undefined}>
          {linkedRow ? (
            <ApprovalRows label="Linked allocation" items={[linkedRow]} rowKey={approvalKey} onOpen={setDeciding} empty={null} showStatus />
          ) : linkedFailed ? (
            <Failed
              what="the linked allocation"
              error={linkedPending.error ?? linkedDecided.error}
              onRetry={() => void (linkedPending.isError ? linkedPending.refetch() : linkedDecided.refetch())}
              retrying={linkedPending.isFetching || linkedDecided.isFetching}
            />
          ) : (
            <Alert severity="info">This allocation is not in your list of approvals.</Alert>
          )}
        </Section>
      ) : null}
      {query.isError ? (
        <Failed what="the budget approvals" error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : page?.notActive ? (
        <Alert severity="info">Travel budgets are not active right now.</Alert>
      ) : decided ? (
        table("Decided budget approvals", rows, <Empty title="No Decisions Yet" body="Budgets you approved or rejected in the last 90 days appear here." />, true, true)
      ) : sections ? (
        <>
          <Section title="Travel Budget Owner Approval" note="Allocations waiting for a budget owner's approval.">
            {table("Allocations waiting for budget owner approval", owner, none("Nothing Waiting for Travel Budget Approval", "Allocations on your budget lines appear here for your approval."), false)}
          </Section>
          <Section title="Travel Budget Special Approval" note="The line has nothing left, so these allocations need a special approval from any one special approver.">
            {table("Allocations waiting for special approval", leadership, none("Nothing Waiting for Travel Budget Special Approval", "Allocations that go over budget appear here after the first approval."), false)}
          </Section>
          {pager.total > pager.pageSize ? (
            <TablePagination component="div" count={pager.total} page={pager.page} rowsPerPage={pager.pageSize} rowsPerPageOptions={[pager.pageSize]} onPageChange={(_, p) => pager.onPage(p)} />
          ) : null}
        </>
      ) : (
        table("Allocations waiting for budget approval", rows, nothing, true)
      )}
      {open ? <DecideBudgetDialog item={open} onClose={close} /> : null}
    </>
  );
}
