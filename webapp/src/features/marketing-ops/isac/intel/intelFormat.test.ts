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

import { describe, expect, it } from "vitest";
import { MAX_EMAIL_ALERTS, alertEmail, assessRisk, byRisk, competitorsFor, gmailDraftUrl, monthLabel, relativeDate } from "./intelFormat";
import type { CompetitiveAlert } from "./intelTypes";

const NOW = Date.parse("2026-12-03T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

const alert = (over: Partial<CompetitiveAlert> = {}): CompetitiveAlert => ({
  company: "Acme",
  domain: "acme.com",
  product: "WSO2 API Platform",
  stage: "awareness",
  compare_views: 0,
  competitor_views: 1,
  signals: 0,
  activity_intensity: 5,
  last_seen: daysAgo(20),
  also_viewing_wso2: false,
  is_customer: true,
  is_prospect: false,
  is_lost: false,
  sf_owner: null,
  ...over,
});

describe("assessRisk", () => {
  it("rates a decision-stage company with many views, not looking at WSO2, as high", () => {
    const r = assessRisk(alert({ stage: "decision", compare_views: 3, competitor_views: 3, signals: 3, last_seen: daysAgo(1) }), NOW);
    expect(r.level).toBe("high");
    expect(r.score).toBe(40 + 30 + 20 + 10 + 10);
    expect(r.reasons).toEqual(["Decision stage", "6 competitor page views", "3 competitive signals", "Not viewing WSO2", "Active in the last 3 days"]);
  });

  it("lowers the risk while they still look at WSO2", () => {
    const viewing = assessRisk(alert({ stage: "consideration", competitor_views: 3, also_viewing_wso2: true }), NOW);
    expect(viewing.reasons).toContain("Still viewing WSO2");
    expect(viewing.score).toBe(20 + 15 - 15);
    expect(viewing.level).toBe("low");
  });

  it("ranks the riskiest first", () => {
    const quiet = alert({ company: "Quiet" });
    const loud = alert({ company: "Loud", stage: "decision", competitor_views: 6 });
    expect(byRisk([quiet, loud]).map((r) => r.alert.company)).toEqual(["Loud", "Quiet"]);
  });
});

describe("alert email", () => {
  it("drafts a subject and body for a group, riskiest first", () => {
    const e = alertEmail(
      [alert({ company: "Quiet" }), alert({ company: "Loud", stage: "decision", competitor_views: 6, sf_owner: "Kim" })],
      30,
      "churn",
      "https://one.example/marketing-ops/isac/g2-intelligence",
    );
    expect(e.subject).toBe("[ISAC Alert] 2 WSO2 Churn Risks: Competitor Activity Detected");
    expect(e.body).toContain("2 of your existing WSO2 customers have been actively evaluating competitor products on G2 in the last 30 days.");
    expect(e.body.indexOf("1. Loud")).toBeLessThan(e.body.indexOf("2. Quiet"));
    expect(e.body).toContain("Full dashboard: https://one.example/marketing-ops/isac/g2-intelligence");
  });

  it("lists at most the riskiest few, says how many more, and keeps the Gmail link short", () => {
    const many = [
      ...Array.from({ length: 39 }, (_, i) => alert({ company: `Co ${i}`, domain: `co${i}.example.com`, competitor_views: i })),
      alert({ company: "Top", stage: "decision", competitor_views: 9, signals: 4 }),
    ];
    const e = alertEmail(many, 30, "churn", "https://one.example/g2");
    expect(e.subject).toContain("40 WSO2 Churn Risks");
    expect(e.body).toContain("40 of your existing WSO2 customers");
    expect(e.body).toContain(`${MAX_EMAIL_ALERTS}. Co`);
    expect(e.body).not.toContain(`${MAX_EMAIL_ALERTS + 1}. Co`);
    expect(e.body).toContain(`...and ${40 - MAX_EMAIL_ALERTS} more, listed on the dashboard: https://one.example/g2`);
    expect(e.body).toContain("1. Top");
    expect(gmailDraftUrl(e.subject, e.body).length).toBeLessThan(8000);
  });

  it("only opens a Gmail compose window, with the draft encoded", () => {
    const url = gmailDraftUrl("A & B", "line 1\nline 2");
    expect(url).toBe("https://mail.google.com/mail/?view=cm&fs=1&su=A%20%26%20B&body=line%201%0Aline%202");
  });
});

describe("labels", () => {
  it("names months and recent times", () => {
    expect(monthLabel("2026-03")).toBe("Mar '26");
    expect(monthLabel("bad")).toBe("bad");
    expect(relativeDate(daysAgo(1), NOW)).toBe("yesterday");
    expect(relativeDate(daysAgo(3), NOW)).toBe("3 days ago");
    expect(relativeDate(null, NOW)).toBe("—");
  });

  it("lists a product's competitors, or eight distinct ones across products", () => {
    expect(competitorsFor("WSO2 Identity Platform")).toContain("Okta");
    const all = competitorsFor("");
    expect(all).toHaveLength(8);
    expect(new Set(all).size).toBe(8);
  });
});
