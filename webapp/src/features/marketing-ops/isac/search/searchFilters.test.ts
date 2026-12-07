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
import {
  clearFields,
  companyKey,
  companyPayload,
  creditEstimate,
  defaultFilters,
  filterChips,
  filtersFromAi,
  hasFilters,
  monthBounds,
  peoplePayload,
  personKey,
  readMode,
  readSearch,
  toCsv,
  writeSearch,
  type SearchFilters,
} from "./searchFilters";

const NOW = new Date(2026, 11, 3);
const f = (over: Partial<SearchFilters> = {}) => ({ ...defaultFilters(NOW), ...over });

describe("defaults", () => {
  it("scopes a People search to the last two years", () => {
    expect(defaultFilters(NOW)).toMatchObject({ createdFrom: "2024-12", createdTo: "2026-12", similarTitles: true });
  });

  it("needs a filter the visible rail has set", () => {
    expect(hasFilters(f(), "companies", "isac")).toBe(false);
    expect(hasFilters(f({ funnelStages: ["pursue"] }), "companies", "isac")).toBe(true);
    // Funnel stage is ISAC's; Apollo can't search on it.
    expect(hasFilters(f({ funnelStages: ["pursue"] }), "companies", "apollo")).toBe(false);
    expect(hasFilters(f({ name: "  " }), "companies", "apollo")).toBe(false);
    // The created range counts, as in ISAC.
    expect(hasFilters(f(), "people", "isac")).toBe(true);
  });
});

describe("request bodies", () => {
  it("sends ISAC company filters, and no Apollo ones", () => {
    const body = companyPayload(f({ name: " Acme ", funnelStages: ["pursue"], states: ["Texas"], jobTitles: ["CTO"], marketSegments: ["SMB (1–200)"] }), "isac", 2);
    expect(body).toMatchObject({ source: "isac", page: 2, per_page: 25, name: "Acme", funnel_stages: ["pursue"], states: ["Texas"], employee_ranges: [] });
    expect(body).not.toHaveProperty("job_titles");
  });

  it("expands Apollo market segments into employee ranges, and drops ISAC-only filters", () => {
    const body = companyPayload(f({ ranges: ["51,200"], marketSegments: ["SMB (1–200)"], states: ["Texas"], funnelStages: ["pursue"], jobsMin: "3" }), "apollo", 1, 100);
    expect(body.employee_ranges).toEqual(["51,200", "1,10", "11,50"]);
    expect(body).toMatchObject({ states: [], jobs_min: 3, per_page: 100 });
    expect(body).not.toHaveProperty("funnel_stages");
  });

  it("sends the created range as whole months, for ISAC people only", () => {
    const isac = peoplePayload(f({ createdFrom: "2024-02", createdTo: "2024-02", leadStages: ["mql"] }), "isac", 1);
    expect(isac).toMatchObject({ created_from: "2024-02-01", created_to: "2024-02-29", lead_stages: ["mql"] });
    const apollo = peoplePayload(f({ titles: ["CTO"], similarTitles: false, emailStatus: ["verified"] }), "apollo", 1);
    expect(apollo).toMatchObject({ include_similar_titles: false, email_status: ["verified"] });
    expect(apollo).not.toHaveProperty("created_from");
    expect(peoplePayload(f(), "apollo", 1)).toMatchObject({ include_similar_titles: undefined });
  });

  it("reads only real months", () => {
    expect(monthBounds("2026-13")).toEqual({});
    expect(monthBounds("")).toEqual({});
  });
});

describe("AI filters", () => {
  it("maps net_new and a lifecycle onto the pipeline", () => {
    const out = filtersFromAi("companies", { net_new: true, lifecycle: "Customer", locations: ["Europe"], revenue_min: 1e7 }, f());
    expect(out).toMatchObject({ pipeline: ["net_new", "in_salesforce"], locations: ["Europe"], revenueMin: 1e7 });
  });

  it("drops ill-typed values and keeps the default range unless given a real month", () => {
    const out = filtersFromAi("people", { titles: ["CTO", 5], created_from: "2025-03-14", created_to: "soon", name: 7 }, f());
    expect(out).toMatchObject({ titles: ["CTO"], createdFrom: "2025-03", createdTo: "2026-12", personName: "" });
  });

  it("starts from a clean slate", () => {
    expect(filtersFromAi("companies", {}, f()).name).toBe("");
  });
});

describe("the search in the URL", () => {
  it("round-trips, leaving defaults and the other rail's filters out", () => {
    const state = { tab: "people" as const, source: "apollo" as const, filters: f({ titles: ["CTO"], funnelStages: ["pursue"] }), page: 3 };
    const qs = writeSearch(state, NOW);
    expect(Object.fromEntries(qs)).toEqual({ tab: "people", source: "apollo", f: JSON.stringify({ titles: ["CTO"] }), page: "3" });
    expect(readSearch(qs, NOW)).toEqual({ ...state, filters: f({ titles: ["CTO"] }) });
  });

  it("keeps the tab and source picked before any search", () => {
    expect(readMode(new URLSearchParams("tab=people&source=apollo"))).toEqual({ tab: "people", source: "apollo" });
    expect(readMode(new URLSearchParams("tab=evil"))).toEqual({ tab: "companies", source: "isac" });
  });

  it("is null before a search, and ignores anything malformed", () => {
    expect(readSearch(new URLSearchParams("tab=people"), NOW)).toBeNull();
    const bad = readSearch(new URLSearchParams({ f: '{"name":5,"ranges":["1,10",2],"evil":"x"}', page: "-1" }), NOW);
    expect(bad).toEqual({ tab: "companies", source: "isac", filters: f(), page: 1 });
    expect(readSearch(new URLSearchParams({ f: "not json" }), NOW)?.filters).toEqual(f());
  });
});

describe("chips", () => {
  it("labels the set filters, and clears a location's states with it", () => {
    const chips = filterChips(f({ locations: ["Europe"], states: ["Bavaria"], revenueMin: 1e6, funnelStages: ["pursue"] }), "companies", "isac", NOW);
    expect(chips.map((c) => c.label)).toEqual(["Funnel: Pursue", "Location: Europe", "State: Bavaria", "Revenue ≥ $1,000,000"]);
    expect(chips.find((c) => c.key === "locations")?.clear).toEqual(["locations", "states"]);
  });

  it("shows a changed created range as one chip, and clearing it restores the default", () => {
    const filters = f({ createdFrom: "2025-01", enrichment: "none" });
    const chips = filterChips(filters, "people", "isac", NOW);
    expect(chips.map((c) => c.label)).toEqual(["Enrichment: Not enriched", "Created: 2025-01 – 2026-12"]);
    expect(clearFields(filters, ["createdFrom", "createdTo"], NOW).createdFrom).toBe("2024-12");
  });
});

describe("rows and export", () => {
  it("keys a row by ISAC's id, else by what Apollo gives", () => {
    const company = { name: "Acme", domain: "acme.com", city: null, state: null, country: null, employees: null, industry: null, linkedin_url: null, source: "apollo" };
    expect(companyKey(company)).toBe("acme.com");
    expect(companyKey({ ...company, id: 4 })).toBe("id:4");
    const person = { first_name: "Kim", last_name: "Lee", job_title: null, seniority: null, company_name: "Acme", city: null, state: null, country: null, source: "apollo" };
    expect(personKey({ ...person, external_id: "ap-1" })).toBe("ap-1");
    expect(personKey(person)).toBe("Kim-Lee-Acme");
  });

  it("quotes CSV cells that need it", () => {
    expect(toCsv([{ a: 'Say "hi", ok', b: null }], ["a", "b"])).toBe('a,b\n"Say ""hi"", ok",');
  });

  it("keeps a formula-like text cell as text, and numbers as they are", () => {
    expect(toCsv([{ a: '=HYPERLINK("http://x",A1)', b: -5 }], ["a", "b"])).toBe('a,b\n"\'=HYPERLINK(""http://x"",A1)",-5');
    expect(toCsv([{ a: "@sum", b: "+1" }], ["a", "b"])).toBe("a,b\n'@sum,'+1");
  });

  it("estimates credits per row", () => {
    expect([creditEstimate("companies", 5), creditEstimate("people", 5)]).toEqual([10, 15]);
  });
});
