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

import type { IsacCompany } from "./companyTypes";

/** What each pipeline stage requires, as ISAC scores it. */
export const STAGE_TIPS: Record<string, string> = {
  activate:
    "Sales-ready. Needs all of: recent G2 intent (decision or consideration in 90 days), 1st-party engagement (ad clicks, leads or certifications), a Salesforce account, and 3+ signal sources.",
  pursue:
    "Multi-source qualified. Has G2 intent or 1st-party signals from 2+ sources, with CRM or direct engagement. One condition short of Activate.",
  research:
    "3rd-party intent only. G2 buying stage is decision or consideration (last 90 days), with no 1st-party engagement yet.",
  engage: "1st-party signals only: LinkedIn ad clicks, Pardot leads or certifications, with no recent G2 buying intent.",
  known: "In our ecosystem but not buying: a Salesforce account, LinkedIn impressions or firmographic data, with no buying signals.",
  unqualified: "No signals and no firmographic data: not enough to act on.",
  restricted: "A lost or churned account, excluded from pipeline activity.",
};

export function formatRevenue(v: number | null | undefined): string | null {
  if (!v) return null;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v}`;
}

export function formatEmployees(n: number | null | undefined, range?: string | null): string | null {
  return n ? n.toLocaleString() : range || null;
}

export function intentLevel(score: number): "High" | "Medium" | "Low" {
  return score >= 40 ? "High" : score >= 15 ? "Medium" : "Low";
}

/** The four signal sources a company row reports, and whether each has activity. */
export function sourceSignals(c: IsacCompany): { label: string; active: boolean }[] {
  return [
    { label: "G2", active: (c.g2_pageviews ?? 0) > 0 },
    { label: "LinkedIn", active: (c.li_clicks ?? 0) > 0 || (c.li_impressions ?? 0) > 0 },
    { label: "Pardot", active: (c.pardot_lead_count ?? 0) > 0 },
    { label: "Certifications", active: (c.cert_count ?? 0) > 0 },
  ];
}

/** "21%" from part/whole, or "—" when there is no whole. */
export function conversion(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—";
}

/** The record with the latest value of `key`, by string order (ISO dates). */
export function latestBy<T>(rows: T[], key: keyof T): T | undefined {
  return rows.reduce<T | undefined>((best, r) => (!best || String(r[key] ?? "") > String(best[key] ?? "") ? r : best), undefined);
}

/** "SPONSORED_UPDATE" → "Sponsored Update". */
export function humanizeEnum(v: string | null | undefined): string {
  return v ? v.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—";
}

/** Source aliases, collapsing repeats of the same name from the same source into "×N". */
export function aliasLabels(mappings: { source_system: string; source_company_name?: string | null }[]): string[] {
  const counts = new Map<string, number>();
  for (const m of mappings) {
    const label = `${m.source_system}: ${m.source_company_name ?? "—"}`;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts].map(([label, n]) => (n > 1 ? `${label} ×${n}` : label));
}
