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
import { Link as RouterLink } from "react-router";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { Download } from "@wso2/oxygen-ui-icons-react";
import { saveBlob } from "@utils/saveFile";
import { useIsacAskApi } from "../api/useIsac";
import { companyPath } from "../companies/companyFilters";
import type { IsacRevealResult } from "../companies/companyTypes";
import RevealContactsDialog from "../companies/RevealContactsDialog";
import { isacErrorMessage } from "../lib/isacError";
import { toCsv } from "./askColumns";
import type { ContactChoice, QuestionOption, RowsBlock, UploadAccount } from "./askTypes";
import { discoverAnswer, REVEAL_MAX, toSavePayload } from "./askUpload";
import QuestionCard from "./QuestionCard";

type Item = Record<string, unknown>;
type Pick = "held" | "missing" | "all" | "no";

const FIND = "A free search for decision-makers. It shows who has an email, direct line or mobile; revealing them uses credits, and you see the cost first.";

/**
 * After an account-list upload: who ISAC holds is known (free), and the user picks what to see —
 * those people, a ZoomInfo and Apollo search at the accounts with no one, or at all of them. Each
 * pick adds its own table to the message.
 */
export function ContactSourceCard({ choice, onAddRows }: { choice: ContactChoice; onAddRows: (block: RowsBlock) => void }) {
  const api = useIsacAskApi();
  const [shownHeld, setShownHeld] = useState(false);
  const [searched, setSearched] = useState<{ missing?: boolean; all?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const empty = choice.accounts.filter((a) => a.people === 0);
  const n = choice.accounts.length;
  const base = choice.file.replace(/\.[^.]+$/, "");

  const search = async (accounts: UploadAccount[], scope: "missing" | "all") => {
    setSearched((s) => ({ ...s, [scope]: true }));
    setBusy(true);
    setNote({ text: `Searching ZoomInfo and Apollo at ${accounts.length} account${accounts.length === 1 ? "" : "s"}…` });
    try {
      const r = await api.discover(accounts.map((a) => ({ name: a.name || undefined, domain: a.domain || undefined })));
      if (r.error) throw new Error(r.error);
      const { text, filename } = discoverAnswer(choice.file, r);
      setNote({ text });
      const items = r.items ?? [];
      if (items.length) onAddRows({ tool: "account_contacts_discover", kind: "discovered_contacts", total: items.length, items, filename });
    } catch (e) {
      setSearched((s) => ({ ...s, [scope]: false }));
      setNote({ text: `The contact search failed. ${isacErrorMessage(e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };

  // Fill the gaps first when some accounts have people and some don't.
  const gaps = choice.total > 0 && empty.length > 0 && empty.length < n;
  const names = empty.map((a) => a.name || a.domain).filter(Boolean);
  const options: (QuestionOption & { key: Pick })[] = [];
  if (choice.total > 0) {
    options.push({
      key: "held",
      label: shownHeld ? "Shown below" : `Show the ${choice.total.toLocaleString()} we already hold`,
      description: "People we already know: free, and warmer to reach out to.",
      recommended: !gaps,
    });
  }
  if (gaps) {
    options.push({
      key: "missing",
      label: `Find new people at the ${empty.length} with no one`,
      description: `Fills the gaps at ${names.slice(0, 3).join(", ")}${names.length > 3 ? "…" : ""}. ${FIND}`,
      recommended: true,
    });
  }
  options.push({ key: "all", label: choice.total ? `Find new people at all ${n}` : "Yes, find people", description: FIND, recommended: choice.total === 0 });
  if (!choice.total) options.push({ key: "no", label: "No thanks" });
  options.sort((x, y) => Number(!!y.recommended) - Number(!!x.recommended));

  const keyOf = (o: QuestionOption) => (o as QuestionOption & { key: Pick }).key;
  const pick = (o: QuestionOption) => {
    const key = keyOf(o);
    if (key === "held") {
      setShownHeld(true);
      onAddRows({ tool: "account_contacts", kind: "contacts", total: choice.items.length, items: choice.items, filename: `${base}-known-contacts.csv` });
    } else if (key === "missing") void search(empty, "missing");
    else if (key === "all") void search(choice.accounts, "all");
    else setDeclined(true);
  };
  const isDisabled = (o: QuestionOption) => {
    const key = keyOf(o);
    if (key === "held") return shownHeld;
    if (key === "missing") return busy || !!searched.missing || !!searched.all;
    if (key === "all") return busy || !!searched.all;
    return busy || !!searched.all;
  };

  return (
    <Box sx={{ mt: 1.5 }}>
      {declined ? (
        <Typography variant="caption" color="text.secondary">
          Okay, no new search.
        </Typography>
      ) : (
        <QuestionCard question={{ question: "Where should the contacts come from?", options }} onPick={pick} isDisabled={isDisabled} />
      )}
      {note && (
        <Typography variant="caption" color={note.error ? "error.main" : "text.secondary"} component="p" role="status" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {busy && <CircularProgress size={12} />}
          {note.text}
        </Typography>
      )}
    </Box>
  );
}

const PROVIDERS: Record<string, string> = { apollo: "Apollo", zoominfo: "ZoomInfo" };

function Availability({ available, revealed, dnc }: { available: unknown; revealed: boolean; dnc?: unknown }) {
  if (revealed && available) return <Chip size="small" color="success" variant="outlined" label="Revealed" />;
  if (!available) return <>—</>;
  return (
    <Box sx={{ display: "inline-flex", gap: 0.5, alignItems: "center" }}>
      <Typography variant="body2">Available</Typography>
      {!!dnc && <Chip size="small" color="error" variant="outlined" label="Do not call" />}
    </Box>
  );
}

/**
 * People ZoomInfo and Apollo have at the uploaded accounts. Revealing spends credits, so the picked
 * people are saved to their accounts first, then the reveal dialog shows the exact cost before
 * anything is spent. Revealed details stay on each account's Contacts tab, not in the chat.
 */
export function DiscoveredContacts({ block }: { block: RowsBlock }) {
  const api = useIsacAskApi();
  const rows = block.items;
  const [picked, setPicked] = useState<Set<number>>(new Set());
  // Row → saved contact id. Rows from an earlier search may be saved already.
  const [savedIds, setSavedIds] = useState<Map<number, number>>(
    () => new Map(rows.flatMap((it, i) => (typeof it.contact_id === "number" ? [[i, it.contact_id] as [number, number]] : []))),
  );
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [dialog, setDialog] = useState<{ contactIds: number[]; companyIds: number[] } | null>(null);
  const [cap, setCap] = useState(REVEAL_MAX);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);

  const companyOf = (it: Item) => (typeof it.isac_company_id === "number" ? it.isac_company_id : null);
  const pickable = (i: number) => companyOf(rows[i]) !== null && !revealed.has(i);
  const toggle = (i: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(i) && next.size < cap) next.add(i);
      return next;
    });

  const startReveal = async () => {
    setSaving(true);
    setNote(null);
    const ids = new Map(savedIds);
    try {
      const byCompany = new Map<number, number[]>();
      for (const i of picked) {
        if (ids.has(i)) continue;
        const cid = companyOf(rows[i])!;
        byCompany.set(cid, [...(byCompany.get(cid) ?? []), i]);
      }
      for (const [cid, idx] of byCompany) {
        const r = await api.saveContacts(cid, idx.map((i) => toSavePayload(rows[i])), rows[idx[0]].total_available);
        // ISAC answers in the order sent.
        r.saved.forEach((s, k) => ids.set(idx[k], s.id));
      }
      setSavedIds(ids);
      const chosen = [...picked];
      setDialog({
        contactIds: chosen.map((i) => ids.get(i)).filter((x): x is number => x !== undefined),
        companyIds: [...new Set(chosen.map((i) => companyOf(rows[i])!))],
      });
    } catch (e) {
      setSavedIds(ids);
      setNote({ text: `Couldn't prepare those people for reveal. ${isacErrorMessage(e)}`, error: true });
    } finally {
      setSaving(false);
    }
  };

  const onRevealed = (r: IsacRevealResult) => {
    const rowOf = new Map([...savedIds].map(([row, id]) => [id, row]));
    const done = r.results.filter((x) => x.status === "revealed").map((x) => rowOf.get(x.contact_id)).filter((x): x is number => x !== undefined);
    setRevealed((prev) => new Set([...prev, ...done]));
    setPicked(new Set());
    setNote({ text: `Revealed ${r.revealed} of ${r.results.length}, using ${r.total_credits_used} credit${r.total_credits_used === 1 ? "" : "s"}. The details are on each account's Contacts tab.` });
  };

  const revealedCompanies = new Map<number, string>();
  for (const i of revealed) revealedCompanies.set(companyOf(rows[i])!, String(rows[i].account_name ?? "Account"));
  const name = (it: Item) => [it.first_name, it.last_name].filter(Boolean).join(" ") || "—";

  return (
    <Box sx={{ mt: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 0.5, flexWrap: "wrap" }}>
        <Typography variant="caption" color="text.secondary">
          {rows.length.toLocaleString()} new people, best first
        </Typography>
        <Box sx={{ display: "flex", gap: 0.5 }}>
          <Button size="small" variant="contained" disabled={!picked.size || saving} onClick={() => void startReveal()}>
            {saving ? "Preparing…" : picked.size ? `Reveal ${picked.size}: see the cost first` : `Tick up to ${cap} to reveal`}
          </Button>
          <Button
            size="small"
            startIcon={<Download size={14} />}
            onClick={() => saveBlob(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }), block.filename ?? `isac-ask-new-people-${Date.now()}.csv`)}
          >
            Download CSV
          </Button>
        </Box>
      </Box>
      {note && (
        <Alert severity={note.error ? "error" : "info"} sx={{ mb: 1 }} onClose={() => setNote(null)}>
          {note.text}
        </Alert>
      )}
      {revealedCompanies.size > 0 && (
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Full details:
          </Typography>
          {[...revealedCompanies].map(([cid, account]) => (
            <Link key={cid} component={RouterLink} to={`${companyPath(cid)}/contacts`} variant="caption" underline="hover">
              {account}, Contacts tab
            </Link>
          ))}
        </Box>
      )}
      <TableContainer sx={{ border: 1, borderColor: "divider", maxHeight: 440 }}>
        <Table size="small" stickyHeader aria-label="New people">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" />
              {["Account", "Name", "Title", "Quality", "Email", "Direct", "Mobile", "Found in"].map((h) => (
                <TableCell key={h} sx={{ whiteSpace: "nowrap" }}>
                  {h}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((it, i) => {
              const checked = picked.has(i);
              const can = pickable(i);
              const why = companyOf(it) === null
                ? "This account isn't in ISAC, so its people can't be saved or revealed here."
                : revealed.has(i)
                  ? "Already revealed."
                  : !checked && picked.size >= cap
                    ? `Up to ${cap} a reveal.`
                    : "";
              const cid = companyOf(it);
              const found = [String(it.provider ?? ""), ...((it.also_found_in as string[] | undefined) ?? [])].filter(Boolean);
              return (
                <TableRow key={i} hover selected={checked}>
                  <TableCell padding="checkbox">
                    <Tooltip title={why} arrow describeChild>
                      <span>
                        <Checkbox
                          size="small"
                          checked={checked}
                          disabled={!can || (!checked && picked.size >= cap)}
                          onChange={() => toggle(i)}
                          slotProps={{ input: { "aria-label": `Select ${name(it)}` } }}
                        />
                      </span>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    {cid !== null ? (
                      <Link component={RouterLink} to={companyPath(cid)} underline="hover" variant="body2">
                        {String(it.account_name ?? "—")}
                      </Link>
                    ) : (
                      String(it.account_name ?? "—")
                    )}
                  </TableCell>
                  <TableCell>{name(it)}</TableCell>
                  <TableCell>{String(it.job_title ?? "—")}</TableCell>
                  <TableCell>{typeof it.match_confidence === "number" ? Math.round(it.match_confidence) : "—"}</TableCell>
                  <TableCell>
                    <Availability available={it.has_email} revealed={revealed.has(i)} />
                  </TableCell>
                  <TableCell>
                    <Availability available={it.has_direct_phone} revealed={revealed.has(i)} dnc={it.direct_phone_do_not_call} />
                  </TableCell>
                  <TableCell>
                    <Availability available={it.has_mobile_phone} revealed={revealed.has(i)} dnc={it.mobile_phone_do_not_call} />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: "flex", gap: 0.5 }}>
                      {found.map((p) => (
                        <Chip key={p} size="small" variant="outlined" label={PROVIDERS[p] ?? p} />
                      ))}
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {dialog && (
        <RevealContactsDialog
          open
          companyId={dialog.companyIds}
          contactIds={dialog.contactIds}
          onEstimate={(e) => setCap(e.max_per_run ?? REVEAL_MAX)}
          onRevealed={onRevealed}
          onClose={() => setDialog(null)}
        />
      )}
    </Box>
  );
}
