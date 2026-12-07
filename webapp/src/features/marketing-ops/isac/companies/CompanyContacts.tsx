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
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { Check } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { Section } from "../components/DetailParts";
import { SOURCE_LABEL } from "../leads/historyEvents";
import { leadPath } from "../leads/leadFilters";
import { stageMeta } from "../leads/leadStages";
import { isacErrorMessage } from "../lib/isacError";
import { httpUrl } from "../lib/leadFormat";
import type { IsacCompanyProfile, IsacContact, SourceRecord } from "./companyTypes";
import RevealContactsDialog from "./RevealContactsDialog";
import { useIsacCompanyContacts } from "./useCompanyActions";

const TOP_N = 10;
// Until ISAC's estimate says otherwise.
const DEFAULT_MAX_PER_RUN = 10;

const contactName = (c: Pick<IsacContact, "first_name" | "last_name">) =>
  [c.first_name, c.last_name].filter(Boolean).join(" ") || "—";
/** Revealed once any paid field is present. */
const isRevealed = (c: IsacContact) => Boolean(c.email || c.phone || c.mobile_phone);
/** Revealable when a provider reports a field it could sell. */
const isRevealable = (c: IsacContact) => c.has_email || c.has_direct_phone || c.has_mobile_phone;

export default function CompanyContacts({ profile }: { profile: IsacCompanyProfile }) {
  const contacts = useIsacCompanyContacts(profile.id);
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [maxPerRun, setMaxPerRun] = useState(DEFAULT_MAX_PER_RUN);
  const [revealing, setRevealing] = useState(false);

  const data = contacts.data;
  const rows = data?.contacts ?? [];
  // Only rows still worth revealing count as picked, so a reload that revealed one drops it.
  const selectable = rows.filter((c) => !isRevealed(c) && isRevealable(c));
  const selected = new Set([...picked].filter((id) => selectable.some((c) => c.id === id)));
  const atCap = selected.size >= maxPerRun;
  const visible = showAll ? rows : rows.slice(0, TOP_N);
  const more = data?.discovery.total_available != null ? Math.max(0, data.discovery.total_available - rows.length) : 0;
  const providerTotals = Object.entries(data?.discovery.provider_totals ?? {})
    .filter(([, n]) => n > 0)
    .map(([p, n]) => `${SOURCE_LABEL[p] ?? p}: ${n.toLocaleString()}`)
    .join(" · ");

  const toggle = (id: number) => {
    const next = new Set(selected);
    if (!next.delete(id) && next.size < maxPerRun) next.add(id);
    setPicked(next);
  };

  return (
    <Stack spacing={2}>
      {contacts.isPending ? (
        <CircularProgress size={22} />
      ) : contacts.isError && !data ? (
        <ErrorNotice onRetry={() => void contacts.refetch()} retrying={contacts.isFetching}>
          Couldn't load the contacts. {isacErrorMessage(contacts.error)}
        </ErrorNotice>
      ) : (
        data && (
          <Box>
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", mb: 1.5 }} useFlexGap>
              {rows.length > 0 && <Chip size="small" variant="outlined" label={`${rows.length.toLocaleString()} saved`} />}
              {more > 0 && (
                <Tooltip title={providerTotals ? `Provider totals: ${providerTotals}` : ""}>
                  <Chip size="small" variant="outlined" color="info" label={`${more.toLocaleString()} more available at providers`} />
                </Tooltip>
              )}
              {data.cooldown.cached && data.cooldown.days_ago != null && (
                <Tooltip title={data.cooldown.days_remaining != null ? `Rediscovery available in ${data.cooldown.days_remaining} days` : ""}>
                  <Chip size="small" variant="outlined" label={`Discovered ${data.cooldown.days_ago} days ago`} />
                </Tooltip>
              )}
              {data.credits.zoominfo_remaining != null && (
                <Chip size="small" variant="outlined" label={`ZoomInfo credits left: ${data.credits.zoominfo_remaining.toLocaleString()}`} />
              )}
            </Stack>

            {!data.has_domain ? (
              <Alert severity="info">This company has no domain, so its contacts can't be discovered.</Alert>
            ) : rows.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No contacts saved yet. Enrich the company to discover them.
              </Typography>
            ) : (
              <>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1, flexWrap: "wrap" }} useFlexGap>
                  <Typography variant="body2" color="text.secondary">
                    Ranked by match quality · {selected.size} of {maxPerRun} selected
                    {atCap && ` · max ${maxPerRun} per reveal`}
                  </Typography>
                  <Box sx={{ flex: 1 }} />
                  <Button size="small" disabled={selectable.length === 0} onClick={() => setPicked(new Set(selectable.slice(0, maxPerRun).map((c) => c.id)))}>
                    Select top {maxPerRun}
                  </Button>
                  {selected.size > 0 && (
                    <Button size="small" onClick={() => setPicked(new Set())}>
                      Clear
                    </Button>
                  )}
                  <Button size="small" variant="contained" disabled={selected.size === 0} onClick={() => setRevealing(true)}>
                    Reveal selected ({selected.size})
                  </Button>
                </Stack>
                <ContactTable rows={visible} selected={selected} atCap={atCap} maxPerRun={maxPerRun} onToggle={toggle} />
                {rows.length > TOP_N && (
                  <Button size="small" sx={{ mt: 1 }} onClick={() => setShowAll((v) => !v)}>
                    {showAll ? `Show the top ${TOP_N}` : `Show all ${rows.length}`}
                  </Button>
                )}
              </>
            )}
          </Box>
        )
      )}

      <CompanyLeads leads={profile.pardot_leads} />

      <RevealContactsDialog
        open={revealing}
        companyId={profile.id}
        contactIds={[...selected]}
        onEstimate={(e) => setMaxPerRun(e.max_per_run)}
        onClose={(revealed) => {
          setRevealing(false);
          if (revealed) setPicked(new Set());
        }}
      />
    </Stack>
  );
}

function ContactTable({
  rows,
  selected,
  atCap,
  maxPerRun,
  onToggle,
}: {
  rows: IsacContact[];
  selected: ReadonlySet<number>;
  atCap: boolean;
  maxPerRun: number;
  onToggle: (id: number) => void;
}) {
  return (
    <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
      <Table size="small" aria-label="Contacts">
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox" />
            {["Name", "Title", "Quality", "Email", "Direct", "Mobile", "Source"].map((h) => (
              <TableCell key={h} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((c) => {
            const revealed = isRevealed(c);
            const revealable = isRevealable(c);
            const checked = selected.has(c.id);
            const why = revealed ? "Revealed" : !revealable ? "Nothing to reveal" : !checked && atCap ? `At most ${maxPerRun} per reveal` : "";
            const linkedin = httpUrl(c.linkedin_url);
            return (
              <TableRow key={c.id} selected={checked}>
                <TableCell padding="checkbox">
                  {revealed ? (
                    <Tooltip title="Revealed">
                      <Box component="span" sx={{ display: "inline-flex", color: "success.main", pl: 1.25 }}>
                        <Check size={16} aria-label="Revealed" />
                      </Box>
                    </Tooltip>
                  ) : (
                    <Tooltip title={why}>
                      <span>
                        <Checkbox
                          size="small"
                          checked={checked}
                          disabled={!revealable || (!checked && atCap)}
                          onChange={() => onToggle(c.id)}
                          slotProps={{ input: { "aria-label": `Select ${contactName(c)}` } }}
                        />
                      </span>
                    </Tooltip>
                  )}
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {linkedin ? (
                    <Link href={linkedin} target="_blank" rel="noopener noreferrer" underline="hover">
                      {contactName(c)}
                    </Link>
                  ) : (
                    contactName(c)
                  )}
                </TableCell>
                <TableCell sx={{ maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {c.job_title || "—"}
                </TableCell>
                <TableCell>
                  <Quality value={c.match_confidence} />
                </TableCell>
                <TableCell>{c.email || (c.has_email ? <Chip size="small" variant="outlined" label="Available" /> : "—")}</TableCell>
                <Phone value={c.phone} available={c.has_direct_phone} doNotCall={c.direct_phone_do_not_call} />
                <Phone value={c.mobile_phone} available={c.has_mobile_phone} doNotCall={c.mobile_phone_do_not_call} />
                <TableCell>{c.source ? (SOURCE_LABEL[c.source] ?? c.source) : "—"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// ISAC's match confidence, 0 to 100.
function Quality({ value }: { value: number | null }) {
  if (value == null) return <>—</>;
  const v = Math.round(value);
  return <Chip size="small" variant="outlined" color={v >= 80 ? "success" : v >= 60 ? "warning" : "default"} label={v} title={`Match confidence ${v}`} />;
}

function Phone({ value, available, doNotCall }: { value: string | null; available: boolean; doNotCall: boolean | null }) {
  return (
    <TableCell sx={{ whiteSpace: "nowrap" }}>
      {value ?? (available ? <Chip size="small" variant="outlined" label="Available" /> : "—")}
      {doNotCall && <Chip size="small" color="error" variant="outlined" label="Do not call" sx={{ ml: 0.5 }} />}
    </TableCell>
  );
}

function CompanyLeads({ leads }: { leads: SourceRecord[] }) {
  if (leads.length === 0) return null;
  const text = (v: unknown) => (typeof v === "string" && v ? v : null);
  return (
    <Section title={`Leads (${leads.length})`}>
      <TableContainer>
        <Table size="small" aria-label="Leads">
          <TableHead>
            <TableRow>
              {["Name", "Title", "Email", "Stage"].map((h) => (
                <TableCell key={h} sx={{ fontWeight: 600 }}>
                  {h}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {leads.map((l) => {
              const name = [text(l.first_name), text(l.last_name)].filter(Boolean).join(" ") || text(l.email) || `Lead #${l.id}`;
              const stage = text(l.lead_stage);
              return (
                <TableRow key={l.id}>
                  <TableCell>
                    <Link component={RouterLink} to={leadPath(l.id)} underline="hover">
                      {name}
                    </Link>
                  </TableCell>
                  <TableCell>{text(l.job_title) ?? "—"}</TableCell>
                  <TableCell>{text(l.email) ?? "—"}</TableCell>
                  <TableCell>{stage ? <Chip size="small" variant="outlined" color={stageMeta(stage).color} label={stageMeta(stage).label} /> : "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Section>
  );
}
