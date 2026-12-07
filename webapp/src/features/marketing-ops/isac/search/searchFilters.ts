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

import { COMPANY_STAGES } from "../dashboard/dashboardFormat";
import type { ProspectCompany, ProspectPerson, SearchSource, SearchTab } from "./searchTypes";

export const EMPLOYEE_RANGES = [
  { label: "1–10", value: "1,10" },
  { label: "11–50", value: "11,50" },
  { label: "51–200", value: "51,200" },
  { label: "201–1,000", value: "201,1000" },
  { label: "1,001–5,000", value: "1001,5000" },
  { label: "5,001–10,000", value: "5001,10000" },
  { label: "10,001+", value: "10001,10000000" },
];
export const SENIORITIES = ["c_suite", "vp", "head", "director", "manager", "senior", "entry", "owner", "founder", "partner", "intern"];
/** ISAC scores leads on the first seven only. */
export const ISAC_SENIORITIES = SENIORITIES.slice(0, 7);
export const EMAIL_STATUSES = ["verified", "unverified", "likely to engage", "unavailable"];
export const FUNNEL_STAGES = Object.keys(COMPANY_STAGES);
export const BUYING_STAGES = ["awareness", "consideration", "decision"];
export const PIPELINES = [
  { value: "net_new", label: "Net new (not in Salesforce)" },
  { value: "in_salesforce", label: "In Salesforce" },
];
/** Apollo has no segment filter: each segment is a set of employee ranges. */
export const MARKET_SEGMENTS = [
  { label: "SMB (1–200)", ranges: ["1,10", "11,50", "51,200"] },
  { label: "Mid-market (201–1,000)", ranges: ["201,1000"] },
  { label: "Enterprise (1,001+)", ranges: ["1001,5000", "5001,10000", "10001,10000000"] },
];
export const LEAD_STAGES = ["subscriber", "lead", "mql", "sql", "opportunity"];
/** ISAC matches lead regions exactly, so these are the canonical names, not the facets'. */
export const WSO2_REGIONS = ["APAC", "Europe", "North America", "Latin America", "Middle East", "Africa"];
export const INDUSTRY_OPTIONS = [
  "Information Technology & Services", "Computer Software", "Financial Services", "Banking",
  "Insurance", "Telecommunications", "Hospital & Health Care", "Pharmaceuticals", "Retail",
  "E-commerce", "Manufacturing", "Automotive", "Energy", "Oil & Gas", "Utilities",
  "Government Administration", "Education", "Higher Education", "Logistics & Supply Chain",
  "Transportation", "Airlines/Aviation", "Media", "Entertainment", "Marketing & Advertising",
  "Real Estate", "Construction", "Consumer Goods", "Food & Beverages", "Hospitality",
  "Legal Services", "Management Consulting", "Nonprofit",
];
export const TECHNOLOGY_OPTIONS = [
  "kong", "apigee", "mulesoft", "boomi", "tibco", "software_ag", "okta", "auth0", "ping_identity",
  "forgerock", "keycloak", "amazon_aws", "microsoft_azure", "google_cloud", "kubernetes", "docker",
  "salesforce", "sap", "oracle", "workday", "servicenow", "snowflake", "databricks", "kafka",
  "rabbitmq", "redis", "mongodb", "postgresql", "graphql", "terraform",
];
export const TITLE_OPTIONS = [
  "CTO", "CIO", "Chief Digital Officer", "VP Engineering", "VP IT", "VP Platform",
  "Head of Engineering", "Head of Platform", "Head of Integration", "Head of Identity",
  "Director of Engineering", "Director of IT", "Enterprise Architect", "Solution Architect",
  "Integration Architect", "Platform Engineer", "DevOps Lead", "Engineering Manager",
  "Product Manager", "IT Manager",
];
export const REVENUE_BUCKETS = [
  { label: "Any", value: 0 },
  { label: "$1M", value: 1_000_000 },
  { label: "$10M", value: 10_000_000 },
  { label: "$50M", value: 50_000_000 },
  { label: "$100M", value: 100_000_000 },
  { label: "$500M", value: 500_000_000 },
  { label: "$1B", value: 1_000_000_000 },
  { label: "$5B", value: 5_000_000_000 },
];

export const PAGE_SIZE = 25;

export interface SearchFilters {
  name: string;
  locations: string[];
  notLocations: string[];
  states: string[];
  ranges: string[];
  industries: string[];
  technologies: string[];
  keywords: string;
  revenueMin: number;
  revenueMax: number;
  funnelStages: string[];
  buyingStages: string[];
  naics: string[];
  marketSegments: string[];
  pipeline: string[];
  fundingLatestMin: number;
  fundingDateMin: string;
  jobTitles: string[];
  jobsMin: string;
  personName: string;
  titles: string[];
  similarTitles: boolean;
  seniorities: string[];
  personRegions: string[];
  personLocations: string[];
  personStates: string[];
  company: string;
  leadStages: string[];
  leadSources: string[];
  createdFrom: string;
  createdTo: string;
  enrichment: string;
  emailStatus: string[];
}

export type FilterKey = keyof SearchFilters;

/** The filters each rail shows. Only these are sent: ISAC and Apollo filter on different things. */
export const RAIL_FIELDS: Record<SearchTab, Record<SearchSource, FilterKey[]>> = {
  companies: {
    isac: ["name", "funnelStages", "buyingStages", "pipeline", "locations", "notLocations", "states", "ranges",
      "industries", "naics", "keywords", "technologies", "revenueMin", "revenueMax"],
    apollo: ["name", "locations", "notLocations", "marketSegments", "ranges", "industries", "keywords", "technologies",
      "revenueMin", "revenueMax", "fundingLatestMin", "fundingDateMin", "jobTitles", "jobsMin"],
  },
  people: {
    isac: ["personName", "titles", "leadStages", "leadSources", "seniorities", "personRegions", "personLocations",
      "personStates", "createdFrom", "createdTo", "enrichment", "company"],
    apollo: ["personName", "titles", "similarTitles", "seniorities", "personLocations", "company", "keywords", "ranges",
      "technologies", "emailStatus", "revenueMin", "revenueMax"],
  },
};

const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);

/** Every filter empty, except a People search's created range: the last two years. */
export function defaultFilters(now = new Date()): SearchFilters {
  const from = new Date(now);
  from.setFullYear(from.getFullYear() - 2);
  return {
    name: "", locations: [], notLocations: [], states: [], ranges: [], industries: [], technologies: [], keywords: "",
    revenueMin: 0, revenueMax: 0, funnelStages: [], buyingStages: [], naics: [], marketSegments: [], pipeline: [],
    fundingLatestMin: 0, fundingDateMin: "", jobTitles: [], jobsMin: "", personName: "", titles: [],
    similarTitles: true, seniorities: [], personRegions: [], personLocations: [], personStates: [], company: "",
    leadStages: [], leadSources: [], createdFrom: monthOf(from), createdTo: monthOf(now), enrichment: "", emailStatus: [],
  };
}

const isSet = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : typeof v === "number" ? v !== 0 : false);

/** True when the visible rail has something to search on. */
export function hasFilters(f: SearchFilters, tab: SearchTab, source: SearchSource): boolean {
  return RAIL_FIELDS[tab][source].some((k) => isSet(f[k]));
}

const trimmed = (s: string) => s.trim() || undefined;

/** "YYYY-MM" → its first day, its last day. */
export function monthBounds(m: string): { first?: string; last?: string } {
  if (!isMonth(m)) return {};
  const [y, mo] = m.split("-").map(Number);
  return { first: `${m}-01`, last: `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, "0")}` };
}

/** The companies body. Search, export and the Apollo list all send this, so they see the same rows. */
export function companyPayload(f: SearchFilters, source: SearchSource, page: number, perPage = PAGE_SIZE) {
  const isac = source === "isac";
  const segmentRanges = isac ? [] : MARKET_SEGMENTS.filter((m) => f.marketSegments.includes(m.label)).flatMap((m) => m.ranges);
  return {
    source, page, per_page: perPage,
    name: trimmed(f.name),
    locations: f.locations,
    not_locations: f.notLocations,
    states: isac ? f.states : [],
    employee_ranges: [...new Set([...f.ranges, ...segmentRanges])],
    industries: f.industries,
    technologies: f.technologies,
    keywords: trimmed(f.keywords),
    revenue_min: f.revenueMin,
    revenue_max: f.revenueMax,
    ...(isac
      ? { funnel_stages: f.funnelStages, buying_stages: f.buyingStages, naics: f.naics, pipeline: f.pipeline }
      : {
          funding_latest_min: f.fundingLatestMin,
          funding_date_min: f.fundingDateMin || undefined,
          job_titles: f.jobTitles,
          jobs_min: Number(f.jobsMin) || 0,
        }),
  };
}

/** The people body, for search and export. */
export function peoplePayload(f: SearchFilters, source: SearchSource, page: number, perPage = PAGE_SIZE) {
  const common = {
    source, page, per_page: perPage,
    name: trimmed(f.personName),
    titles: f.titles,
    seniorities: f.seniorities,
    person_locations: f.personLocations,
    company: trimmed(f.company),
  };
  if (source === "isac") {
    return {
      ...common,
      person_states: f.personStates,
      regions: f.personRegions,
      lead_stages: f.leadStages,
      lead_sources: f.leadSources,
      created_from: monthBounds(f.createdFrom).first,
      created_to: monthBounds(f.createdTo).last,
      enrichment: f.enrichment || undefined,
    };
  }
  return {
    ...common,
    include_similar_titles: f.titles.length ? f.similarTitles : undefined,
    keywords: trimmed(f.keywords),
    employee_ranges: f.ranges,
    technologies: f.technologies,
    email_status: f.emailStatus,
    revenue_min: f.revenueMin,
    revenue_max: f.revenueMax,
  };
}

/** The filters ISAC's AI derived, on a clean slate. Unknown or ill-typed values are dropped. */
export function filtersFromAi(tab: SearchTab, raw: Record<string, unknown>, base: SearchFilters): SearchFilters {
  const strs = (k: string) => (Array.isArray(raw[k]) ? (raw[k] as unknown[]).filter((v): v is string => typeof v === "string") : []);
  const str = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : "");
  const num = (k: string) => (typeof raw[k] === "number" ? (raw[k] as number) : 0);
  const f = { ...base };
  f.keywords = str("keywords");
  f.ranges = strs("employee_ranges");
  f.technologies = strs("technologies");
  f.revenueMin = num("revenue_min");
  f.revenueMax = num("revenue_max");
  if (tab === "companies") {
    f.name = str("name");
    f.locations = strs("locations");
    f.notLocations = strs("not_locations");
    f.states = strs("states");
    f.industries = strs("industries");
    f.funnelStages = strs("funnel_stages");
    f.buyingStages = strs("buying_stages");
    f.naics = strs("naics");
    // net_new and a lifecycle both map onto the Pipeline buckets.
    const pipeline = new Set<string>();
    if (raw.net_new === true) pipeline.add("net_new");
    if (raw.net_new === false || str("lifecycle")) pipeline.add("in_salesforce");
    f.pipeline = [...pipeline];
    f.fundingLatestMin = num("funding_latest_min");
    f.fundingDateMin = str("funding_date_min");
    f.jobTitles = strs("job_titles");
    f.jobsMin = num("jobs_min") ? String(num("jobs_min")) : "";
  } else {
    f.personName = str("name");
    f.titles = strs("titles");
    if (typeof raw.include_similar_titles === "boolean") f.similarTitles = raw.include_similar_titles;
    f.seniorities = strs("seniorities");
    f.personLocations = strs("person_locations");
    f.personStates = strs("person_states");
    f.personRegions = strs("regions");
    f.company = str("company");
    f.leadStages = strs("lead_stages");
    f.leadSources = strs("lead_sources");
    f.enrichment = str("enrichment");
    f.emailStatus = strs("email_status");
    // The AI may answer full dates; keep the two-year default unless it gave a real month.
    const from = str("created_from").slice(0, 7);
    const to = str("created_to").slice(0, 7);
    if (isMonth(from)) f.createdFrom = from;
    if (isMonth(to)) f.createdTo = to;
  }
  return f;
}

// ---- the search in the URL ---------------------------------------------------

export interface SearchState {
  tab: SearchTab;
  source: SearchSource;
  filters: SearchFilters;
  page: number;
}

/** What the URL holds: the last search run, or null before one. Filters equal to the defaults are left out. */
export function writeSearch(s: SearchState, now = new Date()): URLSearchParams {
  const base = defaultFilters(now);
  const diff = Object.fromEntries(
    RAIL_FIELDS[s.tab][s.source].filter((k) => JSON.stringify(s.filters[k]) !== JSON.stringify(base[k])).map((k) => [k, s.filters[k]]),
  );
  const out = new URLSearchParams();
  if (s.tab !== "companies") out.set("tab", s.tab);
  if (s.source !== "isac") out.set("source", s.source);
  out.set("f", JSON.stringify(diff));
  if (s.page > 1) out.set("page", String(s.page));
  return out;
}

/** The search in the URL, or null when none has been run. Anything malformed falls back to the default. */
/** The tab and source in the URL, whether or not a search has run. */
export function readMode(params: URLSearchParams): { tab: SearchTab; source: SearchSource } {
  return {
    tab: params.get("tab") === "people" ? "people" : "companies",
    source: params.get("source") === "apollo" ? "apollo" : "isac",
  };
}

export function readSearch(params: URLSearchParams, now = new Date()): SearchState | null {
  const { tab, source } = readMode(params);
  const raw = params.get("f");
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }
  const filters = defaultFilters(now);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const given = parsed as Record<string, unknown>;
    for (const k of RAIL_FIELDS[tab][source]) {
      const v = given[k];
      const d = filters[k];
      if (Array.isArray(d) ? Array.isArray(v) && v.every((x) => typeof x === "string") : typeof v === typeof d) {
        (filters as unknown as Record<string, unknown>)[k] = v;
      }
    }
  }
  const page = Number(params.get("page"));
  return { tab, source, filters, page: Number.isInteger(page) && page > 1 ? page : 1 };
}

// ---- chips -------------------------------------------------------------------

export interface FilterChip {
  key: string;
  label: string;
  /** The fields removing the chip resets. */
  clear: FilterKey[];
}

const pretty = (v: string) => v.replace(/_/g, " ");
const money = (n: number) => `$${n.toLocaleString()}`;
const rangeLabel = (v: string) => EMPLOYEE_RANGES.find((r) => r.value === v)?.label ?? v;
const LABELS: Partial<Record<FilterKey, [string, (v: string) => string]>> = {
  name: ["Name", String],
  personName: ["Name", String],
  locations: ["Location", String],
  states: ["State", String],
  notLocations: ["Exclude", String],
  funnelStages: ["Funnel", (v) => COMPANY_STAGES[v]?.label ?? v],
  buyingStages: ["Buying stage", String],
  pipeline: ["Pipeline", (v) => (v === "net_new" ? "Net new" : "In Salesforce")],
  marketSegments: ["Segment", String],
  ranges: ["Employees", rangeLabel],
  industries: ["Industry", String],
  naics: ["NAICS", String],
  technologies: ["Tech", String],
  keywords: ["Keywords", String],
  fundingDateMin: ["Funded since", String],
  jobTitles: ["Hiring", String],
  jobsMin: ["Min postings", String],
  titles: ["Title", String],
  seniorities: ["Seniority", pretty],
  personRegions: ["Region", String],
  personLocations: ["Country", String],
  personStates: ["State", String],
  company: ["Company", String],
  leadStages: ["Lead stage", (v) => v.toUpperCase()],
  leadSources: ["Lead source", String],
  enrichment: ["Enrichment", (v) => (v === "none" ? "Not enriched" : "Enriched")],
  emailStatus: ["Email", String],
};

/** One chip per filter the current rail has set. */
export function filterChips(f: SearchFilters, tab: SearchTab, source: SearchSource, now = new Date()): FilterChip[] {
  const base = defaultFilters(now);
  const fields = RAIL_FIELDS[tab][source];
  const out: FilterChip[] = [];
  for (const k of fields) {
    const v = f[k];
    if (!isSet(v)) continue;
    if (k === "revenueMin") out.push({ key: k, label: `Revenue ≥ ${money(f.revenueMin)}`, clear: [k] });
    else if (k === "revenueMax") out.push({ key: k, label: `Revenue ≤ ${money(f.revenueMax)}`, clear: [k] });
    else if (k === "fundingLatestMin") out.push({ key: k, label: `Funding ≥ ${money(f.fundingLatestMin)}`, clear: [k] });
    else if (k === "createdFrom" || k === "createdTo") continue;
    else {
      const [group, fmt] = LABELS[k] ?? [k, String];
      const text = Array.isArray(v) ? v.map(fmt).join(", ") : fmt(String(v).trim());
      const clear: FilterKey[] = k === "locations" ? ["locations", "states"] : k === "personLocations" ? ["personLocations", "personStates"] : [k];
      out.push({ key: k, label: `${tab === "people" && k === "ranges" ? "Company size" : group}: ${text}`, clear });
    }
  }
  if (fields.includes("createdFrom") && (f.createdFrom !== base.createdFrom || f.createdTo !== base.createdTo)) {
    out.push({ key: "created", label: `Created: ${f.createdFrom || "any"} – ${f.createdTo || "now"}`, clear: ["createdFrom", "createdTo"] });
  }
  return out;
}

/** The filters with these fields back at their defaults. */
export function clearFields(f: SearchFilters, keys: FilterKey[], now = new Date()): SearchFilters {
  const base = defaultFilters(now);
  const out = { ...f };
  for (const k of keys) (out as unknown as Record<string, unknown>)[k] = base[k];
  return out;
}

// ---- rows --------------------------------------------------------------------

/** A stable key for a result row: ISAC's id, else the domain or name (companies) or Apollo's id (people). */
export function companyKey(c: ProspectCompany): string {
  return c.id != null ? `id:${c.id}` : c.domain ?? c.name;
}

export function personKey(p: ProspectPerson): string {
  return p.id != null
    ? `id:${p.id}`
    : p.external_id ?? p.linkedin_url ?? `${p.first_name ?? ""}-${p.last_name ?? ""}-${p.company_name ?? ""}`;
}

export function importBody(c: ProspectCompany) {
  return {
    name: c.name, domain: c.domain, city: c.city, state: c.state, country: c.country,
    employees: c.employees, industry: c.industry, linkedin_url: c.linkedin_url,
  };
}

export function promoteBody(p: ProspectPerson) {
  return {
    external_id: p.external_id, first_name: p.first_name, last_name: p.last_name, job_title: p.job_title,
    company_name: p.company_name, company_domain: p.company_domain, company_employees: p.company_employees,
    linkedin_url: p.linkedin_url, city: p.city, state: p.state, country: p.country,
  };
}

// ---- export --------------------------------------------------------------------

/** Exports and the Apollo list fetch every page, 100 at a time, up to this many rows. */
export const EXPORT_CAP = 1000;
export const EXPORT_PAGE = 100;

// A text cell starting like a formula is prefixed with ' so a spreadsheet shows it as text.
const FORMULA_START = /^[=+\-@\t\r]/;
const csvCell = (v: unknown) => {
  const raw = v == null ? "" : String(v);
  const s = typeof v === "string" && FORMULA_START.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv<T extends object>(rows: T[], cols: (keyof T)[]): string {
  return [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
}

export const COMPANY_CSV: (keyof ProspectCompany)[] = ["name", "domain", "city", "state", "country", "employees", "industry", "linkedin_url"];
export const ISAC_COMPANY_CSV: (keyof ProspectCompany)[] = [...COMPANY_CSV, "intent_score", "funnel_stage"];
export const PERSON_CSV: (keyof ProspectPerson)[] = [
  "first_name", "last_name", "job_title", "seniority", "company_name", "city", "state", "country", "email", "linkedin_url",
];

/** A rough ceiling on Apollo and ZoomInfo credits: enrich ≈ 2 a company; a person adds a reveal. */
export function creditEstimate(tab: SearchTab, count: number): number {
  return count * (tab === "companies" ? 2 : 3);
}
