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

import type { CycleStep, G2SyncState, SourceRun, SourceSyncState } from "./ingestionTypes";

export interface SyncSource {
  source: string;
  label: string;
  unit: string;
  group: string;
  /** Offers the admin-only full re-pull (POST /sync/{source}/full). */
  full?: boolean;
  /** ISAC relaunches an interrupted run itself (backend/app/sync/retry_sweeper.py). */
  autoRetry?: boolean;
}

export const SYNC_SOURCES: readonly SyncSource[] = [
  { source: "sf-accounts", label: "Accounts", unit: "accounts", group: "Salesforce" },
  { source: "sf-leads", label: "Leads", unit: "leads", group: "Salesforce", full: true, autoRetry: true },
  { source: "certifications", label: "Certifications", unit: "certs", group: "Salesforce" },
  { source: "g2", label: "G2 signals", unit: "signals", group: "G2 intent", autoRetry: true },
  { source: "linkedin-job-title", label: "By job title", unit: "rows", group: "LinkedIn" },
  { source: "linkedin-company", label: "By company", unit: "rows", group: "LinkedIn" },
  { source: "linkedin-campaigns", label: "Campaigns", unit: "campaigns", group: "LinkedIn" },
  { source: "reo", label: "Reo intent", unit: "records", group: "Reo.dev" },
];

/** The run type /sync/active-runs and /sync/{type}/reset key on. */
export const syncType = (source: string) => source.replace(/-/g, "_");

export const G2_PRODUCTS = ["WSO2 API Platform", "WSO2 Identity Platform", "WSO2 Integration Platform"];

export interface CsvSource {
  key: string;
  label: string;
  endpoint: string;
  columns: string[];
}

export const CSV_SOURCES: readonly CsvSource[] = [
  {
    key: "sf-customers",
    label: "SF accounts (customers)",
    endpoint: "sf-customers",
    columns: ["Account Name", "Account Owner", "Account Life Cycle", "Rating", "Billing State/Province (text only)", "Type", "Last Activity", "Last Modified Date", "NAICS Industry"],
  },
  {
    key: "sf-partners",
    label: "SF partners",
    endpoint: "sf-partners",
    columns: ["Account Name", "Account Owner", "Account Record Type", "Rating", "Partner Type", "Partner Status", "Business Model", "Sub Category", "Partner Start Date", "Region Bucket"],
  },
  {
    key: "sf-leads",
    label: "SF leads",
    endpoint: "pardot-leads",
    columns: ["Prospect Id", "Email", "Company", "Job Title", "Country", "City", "State", "Zip", "Phone", "Source", "Industry", "Annual Revenue", "Employees", "Campaign", "Grade", "Website", "Referrer", "Do Not Email", "Do Not Call", "Opted Out", "User", "CRM Contact FID", "CRM Lead FID", "Last Activity At", "First Assigned", "Created Date", "Updated Date"],
  },
  {
    key: "certifications",
    label: "Certifications",
    endpoint: "certifications",
    columns: ["Certification: Token", "Type", "Contact: Account Name", "Certification Awarded", "Certification Awarded Date", "Contact Email"],
  },
  {
    key: "pardot-snapshots",
    label: "Engagement snapshots",
    endpoint: "pardot-snapshots",
    columns: ["Name", "Assigned User", "Prospects", "Last Activity", "IAM activities Total", "IAM activities Average", "BFSI activities Total", "BFSI activities Average", "Integration-activities Total", "Integration-activities Average", "Content Syndication Total", "External events Total", "Webinar activities Total", "Drift Engagement Total", "SDR interaction Total", "Contact Us submission Total", "High intent page visit Total"],
  },
  {
    key: "g2-intent",
    label: "G2 account intent",
    endpoint: "g2-account-intent",
    columns: ["company_id", "company_name", "company_domain", "company_state", "company_country", "company_employees", "bombora_intent_topics", "annual_revenue", "total_pageviews", "direct_pageviews", "product_profile_pageviews", "activity_level", "buying_stage", "last_seen", "sponsored_content_pageviews", "comparison_pageviews", "category_pageviews", "pricing_pageviews", "competitors_pageviews", "visitor_locations", "competitive_signals", "subject_product_id", "subject_product_slug", "subject_product_name"],
  },
  {
    key: "li-job-title",
    label: "LinkedIn by job title",
    endpoint: "linkedin-stats-job-title",
    columns: ["Campaign name", "Date", "Month", "Campaign status", "Member job title", "Clicks", "Impressions", "Total spent", "CPC", "CTR", "Region", "BU", "Budget Allocation"],
  },
  {
    key: "li-company",
    label: "LinkedIn by company",
    endpoint: "linkedin-stats-company",
    columns: ["Campaign name", "Date", "Month", "Campaign status", "Member company name", "Clicks", "Impressions", "Total spent", "CPC", "CTR", "Region", "BU", "Budget Allocation"],
  },
];

// Must match LEAD_SYNC_STEPS in ISAC's backend/app/sync/scheduled_sync.py.
const LEAD_STEPS = ["SF Leads", "Enrich New Leads", "Push Enriched Leads to Salesforce"];
export const isLeadStep = (name: string) => LEAD_STEPS.includes(name);

/** ISAC writes naive UTC timestamps; read one without a zone as UTC, not local time. */
export function parseUtcMs(iso?: string | null): number | null {
  if (!iso) return null;
  const s = /^\d{4}-\d{2}-\d{2}$/.test(iso) || /(?:z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`;
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? null : ms;
}

// A live run beats every ~30 s and ISAC fails a silent one after ~2 min, so past
// 5 min it is dead. Runs from builds without heartbeats get ISAC's 2 h backstop.
const HEARTBEAT_DEAD_MS = 5 * 60_000;
const NO_HEARTBEAT_DEAD_MS = (2 * 60 + 15) * 60_000;

/** A run ISAC still calls "running" that has stopped beating. */
export function looksDead(
  run: { status: string; last_heartbeat?: string | null; started_at?: string | null },
  now = Date.now(),
): boolean {
  if (run.status !== "running") return false;
  const beat = parseUtcMs(run.last_heartbeat);
  if (beat !== null) return now - beat > HEARTBEAT_DEAD_MS;
  const started = parseUtcMs(run.started_at);
  return started !== null && now - started > NO_HEARTBEAT_DEAD_MS;
}

export function formatWhen(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }
  const ms = parseUtcMs(iso);
  if (ms === null) return iso;
  return new Date(ms).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** The schedule's own zone, whatever the viewer's. */
export function formatIst(iso: string): string {
  const ms = parseUtcMs(iso);
  if (ms === null) return iso;
  return new Date(ms).toLocaleString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  });
}

export function formatElapsed(seconds: number): string {
  const s = Math.round(seconds);
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
}

/** The most recent account-intent sync across G2 products. */
export function g2LastSync(state: G2SyncState): SourceSyncState {
  let last: SourceSyncState = { last_sync: null, last_sync_at: null };
  for (const info of Object.values(state)) {
    if (info?.account_intent && (!last.last_sync || info.account_intent > last.last_sync)) {
      last = { last_sync: info.account_intent, last_sync_at: info.account_intent_at ?? null };
    }
  }
  return last;
}

/** Rows a run or cycle step brought in; G2 counts them per product. */
export function rowsOf(run: Pick<SourceRun, "rows" | "products"> | CycleStep): number | null {
  if (run.rows != null) return run.rows;
  if (!run.products) return null;
  return Object.values(run.products).reduce((sum, p) => sum + (p.account_intent?.rows ?? 0), 0);
}

export type Tone = "success" | "error" | "warning" | "info" | "default";

/** How a cycle step reads. In a cycle that died, the step still "running" is where it died. */
export function stepState(outcome: string, cycleDied: boolean): { label: string; tone: Tone; muted: boolean } {
  if (outcome === "running") {
    return cycleDied ? { label: "died here", tone: "error", muted: false } : { label: "running", tone: "info", muted: false };
  }
  if (outcome === "done") return { label: "done", tone: "success", muted: false };
  if (outcome === "failed" || outcome === "error") return { label: outcome, tone: "error", muted: false };
  if (outcome === "timeout" || outcome === "partial") return { label: outcome, tone: "warning", muted: false };
  if (outcome === "pending") return { label: "waiting", tone: "default", muted: true };
  return { label: outcome, tone: "default", muted: outcome === "skipped" };
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
