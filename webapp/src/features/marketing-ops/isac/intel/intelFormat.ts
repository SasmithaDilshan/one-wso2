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

import type { CompetitiveAlert } from "./intelTypes";

export const G2_INTEL_PRODUCTS = [
  { value: "", label: "All products" },
  { value: "WSO2 API Platform", label: "API Platform" },
  { value: "WSO2 Identity Platform", label: "Identity Platform" },
  { value: "WSO2 Integration Platform", label: "Integration Platform" },
];

export const TIME_WINDOWS = [7, 14, 30, 60, 90];

export const COMPETITORS: Record<string, string[]> = {
  "WSO2 API Platform": ["Kong", "MuleSoft", "Apigee (Google)", "Postman", "AWS API Gateway", "Azure API Mgmt"],
  "WSO2 Identity Platform": ["Ping Identity", "Okta", "Auth0", "ForgeRock", "OneLogin", "Microsoft Entra"],
  "WSO2 Integration Platform": ["Boomi", "MuleSoft", "Informatica", "Workato", "Celigo", "SnapLogic"],
};

/** The competitors to list for a product, or the first eight across all of them. */
export function competitorsFor(product: string): string[] {
  return product ? (COMPETITORS[product] ?? []) : [...new Set(Object.values(COMPETITORS).flat())].slice(0, 8);
}

export const shortProduct = (p: string | null | undefined) => (p ? p.replace("WSO2 ", "") : "Unknown");

const DAY = 86_400_000;

export function relativeDate(iso: string | null, now = Date.now()): string {
  if (!iso) return "—";
  const d = new Date(iso);
  const diff = now - d.getTime();
  if (diff < 3_600_000) return "under an hour ago";
  if (diff < DAY) return `${Math.floor(diff / 3_600_000)}h ago`;
  const days = Math.floor(diff / DAY);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "2026-03" → "Mar '26". */
export function monthLabel(m: string): string {
  const [y, mo] = m.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const name = names[Number(mo) - 1];
  return name && y ? `${name} '${y.slice(2)}` : m;
}

export type RiskLevel = "high" | "medium" | "low";

export interface Risk {
  level: RiskLevel;
  score: number;
  reasons: string[];
}

/** ISAC's risk score for a competitor evaluation: stage, volume, signals, WSO2 engagement, recency. */
export function assessRisk(a: CompetitiveAlert, now = Date.now()): Risk {
  const reasons: string[] = [];
  let score = 0;
  const views = a.compare_views + a.competitor_views;

  if (a.stage === "decision") {
    score += 40;
    reasons.push("Decision stage");
  } else if (a.stage === "consideration") {
    score += 20;
    reasons.push("Consideration stage");
  } else if (a.stage === "awareness") score += 5;

  if (views >= 5) {
    score += 30;
    reasons.push(`${views} competitor page views`);
  } else if (views >= 3) {
    score += 15;
    reasons.push(`${views} competitor views`);
  } else score += 5;

  if (a.signals >= 3) {
    score += 20;
    reasons.push(`${a.signals} competitive signals`);
  } else if (a.signals >= 1) score += 10;

  // Still looking at WSO2 lowers the risk: they're comparing, not gone.
  if (a.also_viewing_wso2) {
    score -= 15;
    reasons.push("Still viewing WSO2");
  } else if (views >= 2) {
    score += 10;
    reasons.push("Not viewing WSO2");
  }

  if (a.last_seen) {
    const daysSince = (now - new Date(a.last_seen).getTime()) / DAY;
    if (daysSince <= 3) {
      score += 10;
      reasons.push("Active in the last 3 days");
    } else if (daysSince <= 7) score += 5;
  }

  return { level: score >= 50 ? "high" : score >= 25 ? "medium" : "low", score, reasons };
}

export const byRisk = (alerts: CompetitiveAlert[]) =>
  alerts.map((a) => ({ alert: a, risk: assessRisk(a) })).sort((x, y) => y.risk.score - x.risk.score);

export type AlertCategory = "churn" | "prospect" | "winback";

const EMAIL: Record<AlertCategory, { tag: string; noun: string; intro: string; tone: string; actions: string[] }> = {
  churn: {
    tag: "Churn Risk",
    noun: "existing WSO2 customer",
    intro: "actively evaluating competitor products on G2",
    tone: "This doesn't necessarily mean they're leaving, but it's worth a proactive check-in to understand if there are any unmet needs or concerns.",
    actions: [
      "Schedule a call with the customer to understand their current experience and if anything is falling short",
      "Check for any open support tickets or unresolved issues that might be driving them to look elsewhere",
      "Proactively share recent product updates, roadmap items, or success stories relevant to their use case",
      "If they're comparing specific competitors, prepare talking points on how WSO2 differentiates in those areas",
    ],
  },
  prospect: {
    tag: "Prospect Risk",
    noun: "active prospect",
    intro: "comparing WSO2 against competitors on G2",
    tone: "These prospects are actively in evaluation mode. Timely engagement can make the difference before they shortlist.",
    actions: [
      "Reach out to the prospect to understand their evaluation timeline and decision criteria",
      "Share relevant case studies, competitive battlecards, or technical differentiators",
      "Offer a personalised demo or proof-of-concept focused on their specific use case",
      "If they're viewing specific competitor pages, tailor your messaging to address those comparisons",
    ],
  },
  winback: {
    tag: "Win-Back Signal",
    noun: "lost account",
    intro: "back in market and browsing solutions on G2",
    tone: "These are former customers or lost deals who are actively evaluating again, a strong signal that their current solution may not be meeting expectations.",
    actions: [
      "Review the original reasons for churn or loss and assess whether those issues have since been addressed",
      "Reach out with a personalised message acknowledging the history and highlighting what's changed since they left",
      "Offer a re-evaluation call or updated demo showcasing new capabilities relevant to their needs",
      "Consider a special win-back offer or executive-sponsored engagement to re-open the conversation",
    ],
  },
};

// The whole draft travels in Gmail's compose URL, which fails when too long.
export const MAX_EMAIL_ALERTS = 15;

/** The subject and body ISAC drafts for a group of alerts, riskiest first, listing at most MAX_EMAIL_ALERTS. */
export function alertEmail(alerts: CompetitiveAlert[], days: number, category: AlertCategory, pageUrl: string) {
  const cfg = EMAIL[category];
  const plural = alerts.length > 1;
  const lines = [
    "Hi,",
    "",
    `We noticed that ${alerts.length} of your ${cfg.noun}${plural ? "s" : ""} ${plural ? "have" : "has"} been ${cfg.intro} in the last ${days} days.`,
    "",
    cfg.tone,
    "",
    "Here are the details:",
    "",
  ];
  const ranked = byRisk(alerts);
  ranked.slice(0, MAX_EMAIL_ALERTS).forEach(({ alert: c, risk }, i) => {
    const views = c.compare_views + c.competitor_views;
    lines.push(`${i + 1}. ${c.company}${c.domain ? ` (${c.domain})` : ""}`);
    lines.push(`   Risk level: ${risk.level.toUpperCase()} | Product: ${shortProduct(c.product)} | Buying stage: ${c.stage || "N/A"}`);
    lines.push(`   Activity: ${views} competitor page view${views === 1 ? "" : "s"}, ${c.signals} competitive signal${c.signals === 1 ? "" : "s"}`);
    lines.push(`   WSO2 engagement: ${c.also_viewing_wso2 ? "Yes, still comparing with WSO2 (positive signal)" : "No, viewing competitors only"}`);
    if (c.last_seen) {
      lines.push(`   Last seen: ${new Date(c.last_seen).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`);
    }
    lines.push("");
  });
  if (ranked.length > MAX_EMAIL_ALERTS) {
    lines.push(`...and ${ranked.length - MAX_EMAIL_ALERTS} more, listed on the dashboard: ${pageUrl}`, "");
  }
  lines.push("What we'd suggest:", ...cfg.actions.map((a) => `- ${a}`), "");
  lines.push("Let us know if you need any competitive battlecards, talking points, or additional context for these conversations.", "");
  lines.push("Best,", "WSO2 Marketing Intelligence", "", "---", "Source: G2 Buyer Intent Signals via ISAC", `Full dashboard: ${pageUrl}`);
  return {
    subject: `[ISAC Alert] ${alerts.length} WSO2 ${cfg.tag}${plural ? "s" : ""}: Competitor Activity Detected`,
    body: lines.join("\n"),
  };
}

/** A Gmail compose window with the draft; nothing is sent until the user sends it. */
export function gmailDraftUrl(subject: string, body: string): string {
  return `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
