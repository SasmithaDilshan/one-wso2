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

import { useState, type ReactNode } from "react";
import { Alert, Box, Button, CircularProgress, Paper, Typography } from "@wso2/oxygen-ui";
import { useIsacAskApi, useIsacBulkRun, useStartIsacBulkEnrich } from "../api/useIsac";
import { CompanyBulkProgress } from "../companies/CompanyBulkEnrich";
import { useCompanyBulkRun, useStartCompanyBulkEnrich } from "../companies/useCompanyActions";
import { BulkEnrichProgress } from "../leads/BulkEnrich";
import { isacErrorMessage } from "../lib/isacError";
import type { ProspectCompany } from "../search/searchTypes";
import { useSaveApolloList } from "../search/useSearch";
import type { ProposedAction } from "./askTypes";

/** The agent's proposals, each confirmed or declined on its own card. */
export default function ProposalCards({ actions }: { actions: ProposedAction[] }) {
  return (
    <>
      {actions.map((a, i) =>
        a.action === "save_apollo_list" ? <ApolloListProposal key={i} proposal={a} /> : a.action.startsWith("enrich_") ? <EnrichProposal key={i} proposal={a} /> : null,
      )}
    </>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ mt: 1.5, p: 1.5 }}>
      {children}
    </Paper>
  );
}

function Decide({ confirm, busy, onConfirm, onDecline }: { confirm: string; busy: boolean; onConfirm: () => void; onDecline: () => void }) {
  return (
    <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
      <Button size="small" variant="contained" disabled={busy} onClick={onConfirm}>
        {busy ? "Starting…" : confirm}
      </Button>
      <Button size="small" disabled={busy} onClick={onDecline}>
        Cancel
      </Button>
    </Box>
  );
}

/** Runs ISAC's own background enrichment for the proposed records: empty fields only, opt-outs skipped. */
function EnrichProposal({ proposal }: { proposal: ProposedAction }) {
  const leads = proposal.target === "leads";
  const ids = proposal.ids ?? [];
  const count = proposal.count ?? ids.length;
  const noun = (n: number) => (leads ? (n === 1 ? "lead" : "leads") : n === 1 ? "account" : "accounts");
  const [phase, setPhase] = useState<"pending" | "declined" | "started">("pending");
  const [runId, setRunId] = useState<string | null>(null);
  const startLeads = useStartIsacBulkEnrich();
  const startCompanies = useStartCompanyBulkEnrich();
  const leadRun = useIsacBulkRun(leads ? runId : null);
  const companyRun = useCompanyBulkRun(leads ? null : runId);
  const start = leads ? startLeads : startCompanies;

  const confirm = () =>
    start.mutate(ids, {
      onSuccess: (r) => {
        setRunId(r.run_id);
        setPhase("started");
      },
    });

  return (
    <Card>
      <Typography variant="body2">
        Enrich <strong>{count.toLocaleString()}</strong> {noun(count)}? Fills in <strong>empty fields only</strong> and saves to ISAC. Uses Apollo and
        ZoomInfo credits; anything enriched in the last 30 days is skipped.
      </Typography>
      {!!proposal.labels?.length && (
        <Typography variant="caption" color="text.secondary" component="p">
          {proposal.labels.join(", ")}
          {count > proposal.labels.length ? `, and ${(count - proposal.labels.length).toLocaleString()} more` : ""}
        </Typography>
      )}
      {!!proposal.skipped_optout && (
        <Typography variant="caption" color="text.secondary" component="p">
          {proposal.skipped_optout} opted-out {noun(proposal.skipped_optout)} will be skipped.
        </Typography>
      )}
      {phase === "pending" && (
        <Decide confirm={`Enrich ${count.toLocaleString()} ${noun(count)}`} busy={start.isPending} onConfirm={confirm} onDecline={() => setPhase("declined")} />
      )}
      {start.isError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          Couldn't start the enrichment. {isacErrorMessage(start.error)}
        </Alert>
      )}
      {phase === "declined" && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
          Not enriched.
        </Typography>
      )}
      {phase === "started" && runId && (
        <Box sx={{ mt: 1 }}>
          {leads ? (
            <BulkEnrichProgress run={leadRun.data} error={leadRun.error} retrying={leadRun.isFetching} onRetry={() => void leadRun.refetch()} onDismiss={() => setRunId(null)} />
          ) : (
            <CompanyBulkProgress run={companyRun.data} error={companyRun.error} retrying={companyRun.isFetching} onRetry={() => void companyRun.refetch()} onDismiss={() => setRunId(null)} />
          )}
        </Box>
      )}
    </Card>
  );
}

/** Saves the proposal's companies to a named Apollo list: the full set is re-read from its filters, then saved in chunks. Free. */
function ApolloListProposal({ proposal }: { proposal: ProposedAction }) {
  const api = useIsacAskApi();
  const saveList = useSaveApolloList();
  const [phase, setPhase] = useState<"pending" | "declined" | "saving" | "done" | "error">("pending");
  const [message, setMessage] = useState("");
  const n = proposal.will_save;

  const confirm = async () => {
    setPhase("saving");
    setMessage("Collecting the companies…");
    try {
      const r = await api.resolve("search_accounts", proposal.filters, n);
      const rows = r.items
        .map((c) => ({ name: String(c.name ?? "").trim(), domain: typeof c.domain === "string" ? c.domain : null }))
        .filter((c) => c.name) as ProspectCompany[];
      const saved = await saveList(proposal.name, rows, (done) => setMessage(`Saving to Apollo… ${done.toLocaleString()} of ${rows.length.toLocaleString()}`));
      if (saved.error) {
        setPhase("error");
        setMessage(saved.created ? `Saved ${saved.created.toLocaleString()} before it failed. ${saved.error}` : saved.error);
        return;
      }
      setPhase("done");
      setMessage(`Saved ${saved.created.toLocaleString()} companies to "${proposal.name}" in Apollo${saved.failed ? `; ${saved.failed.toLocaleString()} couldn't be saved.` : "."}`);
    } catch (e) {
      setPhase("error");
      setMessage(`Couldn't collect the companies. ${isacErrorMessage(e)}`);
    }
  };

  return (
    <Card>
      <Typography variant="body2">
        Save <strong>{n.toLocaleString()}</strong> {n === 1 ? "company" : "companies"} to the Apollo list <strong>“{proposal.name}”</strong>? It uses no credits.
        {proposal.total > n ? ` ${proposal.total.toLocaleString()} match; the first ${n.toLocaleString()} are saved.` : ""}
      </Typography>
      {phase === "pending" && <Decide confirm="Save to Apollo" busy={false} onConfirm={() => void confirm()} onDecline={() => setPhase("declined")} />}
      {phase === "declined" && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
          Not saved.
        </Typography>
      )}
      {(phase === "saving" || phase === "done") && (
        <Typography variant="caption" color="text.secondary" component="p" role="status" sx={{ mt: 0.5, display: "flex", alignItems: "center", gap: 1 }}>
          {phase === "saving" && <CircularProgress size={12} />}
          {message}
        </Typography>
      )}
      {phase === "error" && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {message}
        </Alert>
      )}
    </Card>
  );
}
