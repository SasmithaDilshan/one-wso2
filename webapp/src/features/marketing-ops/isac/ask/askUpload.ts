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

import type { BackendColumn, ContactChoice, RowsBlock, UploadAccount } from "./askTypes";

/** ISAC enriches the first 20 rows of an upload. */
export const ENRICH_CAP = 20;
/** About one credit a provider a row; ISAC tries Apollo, then ZoomInfo. */
export const CREDITS_PER_ROW = 2;
/** People revealed in one go, unless ISAC's estimate says fewer. */
export const REVEAL_MAX = 10;

interface LineIssue {
  line: number;
  value: string;
  reason: string;
}

/** POST /ask/enrich-csv or /ask/account-contacts. A fixable problem comes back as `error`. */
export interface AskUploadResult {
  error?: string;
  kind?: string;
  total?: number;
  items?: Record<string, unknown>[];
  enriched?: number;
  note?: string | null;
  columns?: BackendColumn[];
  summary?: { enriched: number; no_match: number; skipped: number; values_added: number; fields_added: string[]; by_provider: Record<string, number> };
  accounts?: UploadAccount[];
  rejected?: LineIssue[];
  warnings?: LineIssue[];
}

/** POST /ask/account-contacts/discover. */
export interface DiscoverResult {
  error?: string;
  items?: Record<string, unknown>[];
  note?: string | null;
  accounts?: { name?: string | null; domain?: string | null; status: string; people: number; in_isac: boolean }[];
}

const baseName = (file: string) => file.replace(/\.[^.]+$/, "");
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const issues = (list: LineIssue[]) => list.slice(0, 5).map((r) => `line ${r.line} (${r.reason})`).join("; ") + (list.length > 5 ? "; …" : "");

/** A picked file's text. FileReader, as Blob.text() isn't everywhere yet. */
export function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the file."));
    reader.readAsText(file);
  });
}

/** Data rows in a CSV: non-blank lines after the header. A quoted line break may overcount, which only raises the estimate. */
export function csvDataRows(text: string): number {
  return Math.max(0, text.split(/\r?\n/).filter((l) => l.trim()).length - 1);
}

/** The most an upload of `rows` rows could cost. */
export function enrichCredits(rows: number): number {
  return Math.min(rows, ENRICH_CAP) * CREDITS_PER_ROW;
}

/** An enriched upload as the answer and its table. */
export function enrichAnswer(file: string, data: AskUploadResult): { text: string; block: RowsBlock } {
  const items = data.items ?? [];
  const sm = data.summary;
  const enriched = sm?.enriched ?? data.enriched ?? 0;
  let first = `Enriched **${enriched}** of ${plural(items.length, "row")} from **${file}**${sm?.values_added ? `, adding **${sm.values_added}** values.` : "."}`;
  const misses = [
    sm?.no_match ? `${sm.no_match} had no match` : "",
    sm?.skipped ? `${sm.skipped} skipped (no ${data.kind === "enriched_people" ? "email" : "domain or company"})` : "",
  ].filter(Boolean);
  if (misses.length) first += ` ${misses.join(", ")}.`;
  const lines = [first];
  if (sm?.fields_added?.length) {
    const by = Object.entries(sm.by_provider ?? {})
      .map(([p, n]) => `${p} (${plural(n, "row")})`)
      .join(", ");
    lines.push(`Filled in: ${sm.fields_added.slice(0, 8).join(", ")}${sm.fields_added.length > 8 ? " and more." : "."}${by ? ` Sources: ${by}.` : ""}`);
  }
  lines.push("Highlighted cells are the ones enrichment filled; the CSV has every field.");
  if (data.note) lines.push(`_${data.note}_`);
  return {
    text: lines.join("\n\n"),
    block: { tool: "enrich_csv", kind: data.kind, total: data.total ?? items.length, items, columns: data.columns, filename: `${baseName(file)}-enriched.csv` },
  };
}

/** An account-list upload as the answer, and the choice of where to look next. */
export function contactsAnswer(file: string, data: AskUploadResult): { text: string; choice: ContactChoice } {
  const items = data.items ?? [];
  const accounts = data.accounts ?? [];
  const total = data.total ?? items.length;
  const withPeople = accounts.filter((a) => a.people > 0).length;
  const empty = accounts.filter((a) => a.people === 0).map((a) => a.name || a.domain).filter(Boolean);
  const discovered = accounts.reduce((n, a) => n + (a.discovered ?? 0), 0);
  const held = discovered
    ? `**${(total - discovered).toLocaleString()}** in Salesforce and **${discovered.toLocaleString()}** found earlier in ZoomInfo or Apollo`
    : `**${plural(total, "person", "people")}** in Salesforce`;
  const lines = [
    total
      ? `We already have ${held} at **${withPeople}** of ${plural(accounts.length, "account")} from **${file}**.`
      : `We don't have anyone on record at the ${plural(accounts.length, "account")} in **${file}**.`,
  ];
  if (total && empty.length) lines.push(`No one on record at: ${empty.join(", ")}.`);
  const rejected = data.rejected ?? [];
  if (rejected.length) lines.push(`Skipped ${plural(rejected.length, "row")}: ${issues(rejected)}.`);
  const warnings = data.warnings ?? [];
  if (warnings.length) lines.push(`Matched ${plural(warnings.length, "account")} by name only, as the domain was unusable: ${issues(warnings)}.`);
  if (data.note) lines.push(`_${data.note}_`);
  return { text: lines.join("\n\n"), choice: { file, accounts, items, total } };
}

/** A people search at the uploaded accounts, in words, plus the table name. */
export function discoverAnswer(file: string, r: DiscoverResult): { text: string; filename: string } {
  const items = r.items ?? [];
  const missing = (r.accounts ?? []).filter((a) => a.people === 0 && a.status !== "over_budget").map((a) => a.name || a.domain).filter(Boolean);
  const notInIsac = (r.accounts ?? []).filter((a) => a.people > 0 && !a.in_isac).map((a) => a.name || a.domain).filter(Boolean);
  const text = [
    `Found ${plural(items.length, "person", "people")} in ZoomInfo and Apollo (decision-makers, the best 10 at each account).`,
    items.length ? `Tick up to ${REVEAL_MAX} and choose Reveal to see the exact credit cost first.` : "",
    missing.length ? `Nothing found for: ${missing.join(", ")}.` : "",
    notInIsac.length ? `Not in ISAC, so they can't be revealed here yet: ${notInIsac.join(", ")}.` : "",
    r.note ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  return { text, filename: `${baseName(file)}-new-contacts.csv` };
}

/** A discovered person as /contact-enrichment/save takes them, keeping their flags and provider id. */
export function toSavePayload(it: Record<string, unknown>) {
  return {
    first_name: it.first_name,
    last_name: it.last_name,
    job_title: it.job_title,
    source: it.provider,
    external_id: it.external_id,
    has_email: !!it.has_email,
    has_phone: !!it.has_phone,
    has_direct_phone: it.has_direct_phone ?? null,
    has_mobile_phone: it.has_mobile_phone ?? null,
    match_confidence: it.match_confidence ?? null,
    email_status: it.email_status ?? null,
    direct_phone_do_not_call: it.direct_phone_do_not_call ?? null,
    mobile_phone_do_not_call: it.mobile_phone_do_not_call ?? null,
    last_refreshed_at: it.last_refreshed_at ?? null,
    seniority: it.seniority ?? null,
    department: it.department ?? null,
    country: it.country ?? null,
    city: it.city ?? null,
    linkedin_url: it.linkedin_url ?? null,
  };
}
