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
import { Alert, Autocomplete, Box, Button, FormControlLabel, FormHelperText, MenuItem, Stack, Switch, TextField } from "@wso2/oxygen-ui";
import { PlusIcon } from "@wso2/oxygen-ui-icons-react";
import { describeError } from "@api/errors";
import { eaError } from "../api/engagementHttp";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { useBudgetLines, useBudgetSummary, useBudgetYears, useRetireBudgetLine, useSaveBudgetLine, useStartBudgetYear } from "../api/budgetApi";
import type { BudgetLine, EmployeeOption } from "../api/engagementTypes";
import { useIdempotencyKey } from "../api/useEngagementMutations";
import EaDialog, { ConfirmDialog } from "../components/EaDialog";
import { usePeopleFaces } from "../api/usePeopleFaces";
import BudgetHolders from "../budgets/BudgetHolders";
import { PersonChip } from "../components/PersonChip";
import PersonPicker from "../components/PersonPicker";
import EaTable, { type Column } from "../components/EaTable";
import { Empty, Failed } from "../components/ListCard";
import ListToolbar from "../components/ListToolbar";
import { n2 } from "../model/format";
import { yearParam } from "../budgets/budgetFormat";
import { columnAccessors, sortRows } from "../model/sorting";
import { useListView } from "../model/useListView";

const MAX_OWNERS = 10;

const columnsOf = (holderNames: (l: BudgetLine) => string): Column<BudgetLine>[] => [
  { key: "function", label: "Function", sortKey: "function", sortValue: (l) => l.functionName, render: (l) => l.functionName },
  { key: "line", label: "Sub Function", sortKey: "line", sortValue: (l) => l.subFunction, render: (l) => l.subFunction },
  { key: "holder", label: "Budget Owners", sortKey: "holder", sortValue: holderNames, render: (l) => <BudgetHolders emails={l.holderEmails} /> },
  { key: "approval", label: "Approval", sortKey: "approval", sortValue: (l) => (l.approvalRequired ? "Required" : "Not required"), render: (l) => (l.approvalRequired ? "Required" : "Not required") },
  { key: "budget", label: "Budget (USD)", align: "right", sortKey: "budget", sortValue: (l) => l.amountUsd, render: (l) => n2(l.amountUsd) },
  { key: "status", label: "Status", sortKey: "status", sortValue: (l) => l.status, render: (l) => l.status },
];

/** Preferences → Budget Lines: the lines of the year with their owners, approval and amounts. Retiring a line keeps it on the trips already on it. */
export default function BudgetLinesSettings(): JSX.Element {
  const list = useListView("budget-lines");
  const year = yearParam(list.filters.year);
  const setYear = (y: number) => list.setFilters({ ...list.filters, year: String(y) });
  const yearList = useBudgetYears();
  const startable = yearList.data?.startable ?? [];
  const copyYear = useStartBudgetYear();
  const [copyError, setCopyError] = useState<unknown>();
  // A year that has no lines yet is only offered for a copy: nothing is read or written for it until the button is pressed.
  const wanted = year;
  const starting = wanted !== undefined && startable.includes(wanted) && !(yearList.data?.years ?? []).includes(wanted);
  const lines = useBudgetLines(wanted, true, !starting);
  const summary = useBudgetSummary(starting ? undefined : wanted);
  const shown = wanted ?? summary.data?.year;
  const withLines = yearList.data?.years ?? summary.data?.years ?? [];
  // The years that have lines, the ones that can be started, and the one on screen, so the year being edited is always named.
  const years = [...new Set([...withLines, ...startable, ...(shown === undefined ? [] : [shown])])].sort((a, b) => a - b);
  const copyFrom = starting && shown !== undefined ? [...withLines].filter((y) => y < shown).sort((a, b) => b - a)[0] : undefined;
  const retire = useRetireBudgetLine();
  const save = useSaveBudgetLine();
  const notify = useNotifications();
  const [editing, setEditing] = useState<BudgetLine | "new" | null>(null);
  const [retiring, setRetiring] = useState<BudgetLine | null>(null);
  const reactivate = (l: BudgetLine) =>
    save.mutate(
      { id: l.id, body: { ...l, status: "Active" } },
      { onSuccess: () => notify.showSuccess("Budget line reactivated"), onError: (e) => notify.showError(describeError(eaError(e))) },
    );
  const faceOf = usePeopleFaces();
  const holderNames = (l: BudgetLine) => l.holderEmails.map((e) => faceOf(e).fullName ?? e).join(", ");
  const COLUMNS = columnsOf(holderNames);
  const q = list.search.toLowerCase();
  const needsOwner = list.filters.owner === "MISSING";
  const rows = (lines.data ?? []).filter((l) => (!needsOwner || (l.approvalRequired && l.holderEmails.length === 0)) && (!q || [l.functionName, l.subFunction, holderNames(l), ...l.holderEmails].some((v) => v.toLowerCase().includes(q))));
  return (
    <>
      <ListToolbar
        search={list.search}
        placeholder="Search budget lines"
        onSearch={list.setSearch}
        filters={[{ key: "owner", label: "Owner", type: "select", options: [["MISSING", "Approval needed, no owner"]] }]}
        applied={list.filters}
        onApply={(next) => list.setFilters(list.filters.year ? { ...next, year: list.filters.year } : next)}
        onRemove={list.removeFilter}
        right={
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <TextField
              select
              size="small"
              label="Year"
              value={shown === undefined ? "" : String(shown)}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setCopyError(undefined);
              }}
              sx={{ minWidth: 110 }}
            >
              {years.map((y) => (
                <MenuItem key={y} value={String(y)}>
                  {y}
                </MenuItem>
              ))}
            </TextField>
            {starting ? null : (
              <Button variant="contained" size="small" startIcon={<PlusIcon size={14} />} disabled={!lines.data} onClick={() => setEditing("new")}>
                Add Budget Line
              </Button>
            )}
          </Box>
        }
      />
      {starting && shown !== undefined ? (
        <>
          {copyError ? (
            <Alert severity="error" sx={{ mb: 1.5 }}>
              {describeError(eaError(copyError))}
            </Alert>
          ) : null}
          <Empty
            title={`No Budget Lines for ${shown} Yet`}
            body={copyFrom === undefined ? "There are no earlier budget lines to copy." : `Start with a copy of the ${copyFrom} budget lines, then update the amounts.`}
            action={
              copyFrom === undefined ? undefined : (
                <Button
                  variant="contained"
                  size="small"
                  disabled={copyYear.isPending}
                  onClick={() => {
                    setCopyError(undefined);
                    copyYear.mutate(
                      { year: shown },
                      {
                        onSuccess: () => notify.showSuccess(`Budget lines for ${shown} created`),
                        onError: setCopyError,
                      },
                    );
                  }}
                >
                  {copyYear.isPending ? "Copying…" : `Copy from ${copyFrom}`}
                </Button>
              )
            }
          />
        </>
      ) : lines.isError ? (
        <Failed what="the budget lines" error={lines.error} onRetry={() => void lines.refetch()} retrying={lines.isFetching} />
      ) : (
        <EaTable
          ariaLabel="Budget lines"
          columns={COLUMNS}
          rows={list.pageOf(sortRows(rows, list.sort, columnAccessors(COLUMNS)))}
          sorting={list.sorting}
          pagination={list.pager(rows.length)}
          rowKey={(l) => String(l.id)}
          loading={lines.isPending}
          actions={(l) => [{ label: "Edit", onClick: () => setEditing(l) }, ...(l.status === "Active" ? [{ label: "Retire", danger: true, onClick: () => setRetiring(l) }] : [{ label: "Reactivate", disabled: save.isPending, onClick: () => reactivate(l) }])]}
          empty={q || needsOwner ? <Empty title="No Budget Lines Match" body="Change the search or filters to see more." /> : <Empty title="No Budget Lines Yet" body="Add a budget line to count travel against it." />}
        />
      )}
      {editing && lines.data ? <BudgetLineDialog line={editing === "new" ? undefined : editing} year={shown} lines={lines.data} onClose={() => setEditing(null)} /> : null}
      {retiring ? (
        <ConfirmDialog
          title="Retire Budget Line"
          confirmLabel="Retire"
          busyLabel="Retiring…"
          text={`Retire ${retiring.name}? It stays on past trips but can't be chosen for new ones.`}
          danger
          run={() => retire.mutateAsync({ id: retiring.id })}
          onDone={() => notify.showSuccess("Budget line retired")}
          onClose={() => setRetiring(null)}
        />
      ) : null}
    </>
  );
}

/** A line's code is made once, from its function and name, and never changes. */
const codeOf = (fn: string, name: string): string =>
  `${fn}_${name}`
    .toUpperCase()
    .replace(/&/g, " AND ")
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);


function BudgetLineDialog({ line, year: shown, lines, onClose }: { line?: BudgetLine; year?: number; lines: readonly BudgetLine[]; onClose: () => void }): JSX.Element {
  const save = useSaveBudgetLine();
  const idem = useIdempotencyKey();
  const notify = useNotifications();
  // A year with no lines yet takes its year from the summary.
  const summary = useBudgetSummary(undefined, !line && lines.length === 0);
  const [f, setF] = useState({
    functionName: line?.functionName ?? "",
    subFunction: line?.subFunction ?? "",
    amount: line ? String(line.amountUsd) : "",
  });
  const [approval, setApproval] = useState(line?.approvalRequired ?? false);
  const faceOf = usePeopleFaces();
  const [holders, setHolders] = useState<string[]>([...(line?.holderEmails ?? [])]);
  // Names of the people picked here, for their chips until the directory has them.
  const [names, setNames] = useState<Record<string, string>>({});
  const addHolder = (p: EmployeeOption | null) => {
    if (!p) return;
    const email = p.email.trim().toLowerCase();
    setError(undefined);
    setNames((n) => ({ ...n, [email]: p.name }));
    if (holders.length >= MAX_OWNERS && !holders.includes(email)) return setError(`A budget line holds up to ${MAX_OWNERS} owners.`);
    setHolders((h) => (h.length >= MAX_OWNERS || h.includes(email) ? h : [...h, email]));
  };
  const [error, setError] = useState<unknown>();
  // A line never requires approval without an owner: the last owner cannot be removed while it is on.
  const removeHolder = (e: string) => {
    if (approval && holders.length === 1) return setError("Add another owner or turn off approval first.");
    setError(undefined);
    setHolders((h) => h.filter((x) => x !== e));
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const year = line?.year ?? lines[0]?.year ?? shown ?? summary.data?.year;
  return (
    <EaDialog
      title={line ? "Edit Budget Line" : "Add Budget Line"}
      confirmLabel={line ? "Save Changes" : "Add Budget Line"}
      busy={save.isPending}
      error={error}
      onClose={onClose}
      onConfirm={() => {
        const amount = Number(f.amount);
        if (!f.functionName.trim() || !f.subFunction.trim() || f.amount.trim() === "" || !Number.isFinite(amount) || amount < 0) return setError("Function, Sub Function and a Budget of 0 or more are required.");
        if (approval && holders.length === 0) return setError("Add an owner before turning approval on.");
        if (year === undefined) return setError("The budget year is still loading. Try again in a moment.");
        setError(undefined);
        const body = {
          year,
          code: line?.code ?? codeOf(f.functionName, f.subFunction),
          functionName: f.functionName.trim(),
          subFunction: f.subFunction.trim(),
          holderEmails: holders,
          approvalRequired: approval && holders.length > 0,
          amountUsd: amount,
          sortOrder: line?.sortOrder ?? Math.max(0, ...lines.map((l) => l.sortOrder)) + 10,
          status: line?.status,
        };
        save.mutate(
          { id: line?.id, body, idempotencyKey: line ? undefined : idem.key },
          {
            onSuccess: () => {
              notify.showSuccess(`Budget line ${line ? "updated" : "added"}`);
              onClose();
            },
            onError: setError,
          },
        );
      }}
    >
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, pt: 1 }}>
        <Autocomplete
          freeSolo
          size="small"
          options={[...new Set(lines.map((l) => l.functionName))]}
          value={f.functionName}
          onInputChange={(_, v) => setF((x) => ({ ...x, functionName: v }))}
          renderInput={(params) => <TextField {...params} required label="Function" slotProps={{ htmlInput: { ...params.inputProps, maxLength: 100 } }} />}
        />
        <TextField size="small" required label="Sub Function" value={f.subFunction} onChange={set("subFunction")} slotProps={{ htmlInput: { maxLength: 150 } }} />
        <TextField size="small" required type="number" label="Budget (USD)" value={f.amount} onChange={set("amount")} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} />
        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <PersonPicker label="Budget Owners" value={null} onChange={addHolder} clearOnPick />
          <Stack direction="row" spacing={0.75} sx={{ mt: 1, flexWrap: "wrap", rowGap: 0.75 }}>
            {holders.map((e) => (
              <PersonChip key={e} email={e} name={names[e]} face={faceOf(e)} onDelete={() => removeHolder(e)} />
            ))}
          </Stack>
          <FormControlLabel
            sx={{ mt: 1 }}
            control={<Switch checked={approval} disabled={holders.length === 0 && !approval} onChange={(e) => {
                setApproval(e.target.checked);
                setError(undefined);
              }} />}
            label="Approval required"
          />
          <FormHelperText>
            {holders.length === 0 ? "Add an owner to turn approval on." : "Allocations on this line wait until any one owner approves. The travel request is created after that."}
          </FormHelperText>
        </Box>
      </Box>
    </EaDialog>
  );
}
