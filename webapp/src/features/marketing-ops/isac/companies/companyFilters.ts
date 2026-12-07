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

export const COMPANIES_PATH = "/marketing-ops/isac/companies";
export const COMPANY_PAGE_SIZE = 50;

export const COMPANY_SORTS: Record<string, string> = {
  intent_score: "Intent score (high to low)",
  awareness_score: "Awareness score (high to low)",
  canonical_name: "Company name (A to Z)",
};
const DEFAULT_SORT = "intent_score";

export interface CompanyFilters {
  search: string;
  stage: string;
  region: string;
  country: string;
  state: string;
  following: boolean;
  sort: string;
  page: number;
}

export type CompanyFilterKey = Exclude<keyof CompanyFilters, "page">;

/** A company's page. `listSearch` is the list's query string, carried as `?back=`. */
export function companyPath(companyId: number, listSearch = ""): string {
  const base = `${COMPANIES_PATH}/${companyId}`;
  return listSearch ? `${base}?${new URLSearchParams({ back: listSearch })}` : base;
}

/** The list to go back to. `back` is read as filters and written again, so only real filters survive. */
export function backToCompanies(back: string | null): string {
  if (!back) return COMPANIES_PATH;
  const qs = writeCompanyFilters(readCompanyFilters(new URLSearchParams(back))).toString();
  return qs ? `${COMPANIES_PATH}?${qs}` : COMPANIES_PATH;
}

export function readCompanyFilters(sp: URLSearchParams): CompanyFilters {
  const read = (k: string) => (sp.get(k) ?? "").trim();
  const page = Number(sp.get("page"));
  const stage = read("stage");
  const sort = read("sort");
  return {
    search: read("q"),
    stage: stage in COMPANY_STAGES ? stage : "",
    region: read("region"),
    country: read("country"),
    state: read("state"),
    following: sp.get("following") === "1",
    sort: sort in COMPANY_SORTS ? sort : DEFAULT_SORT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The URL for a set of filters: defaults are left out. */
export function writeCompanyFilters(f: CompanyFilters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.search) sp.set("q", f.search);
  if (f.stage) sp.set("stage", f.stage);
  if (f.region) sp.set("region", f.region);
  if (f.country) sp.set("country", f.country);
  if (f.state) sp.set("state", f.state);
  if (f.following) sp.set("following", "1");
  if (f.sort !== DEFAULT_SORT) sp.set("sort", f.sort);
  if (f.page > 1) sp.set("page", String(f.page));
  return sp;
}

export const hasAnyCompanyFilter = (f: CompanyFilters) =>
  Boolean(f.search || f.stage || f.region || f.country || f.state || f.following);

function scope(f: CompanyFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.search) p.set("search", f.search);
  if (f.stage) p.set("funnel_filter", f.stage);
  if (f.region) p.set("region", f.region);
  if (f.country) p.set("country", f.country);
  if (f.state) p.set("state", f.state);
  if (f.following) p.set("following", "true");
  return p;
}

/** GET /companies parameters. */
export function companyListParams(f: CompanyFilters): URLSearchParams {
  const p = scope(f);
  p.set("page", String(f.page));
  p.set("page_size", String(COMPANY_PAGE_SIZE));
  p.set("sort_by", f.sort);
  p.set("sort_dir", f.sort === "canonical_name" ? "asc" : "desc");
  return p;
}

/** GET /companies/export parameters: every matching company, not one page. */
export function companyExportParams(f: CompanyFilters, format: "isac" | "linkedin"): URLSearchParams {
  const p = scope(f);
  p.set("format", format);
  return p;
}

/** GET /companies/counts parameters. Only geography scopes the pipeline; a name search
 * is a lookup, and rescaling the pipeline to its handful of matches is noise. */
export function companyCountParams(f: CompanyFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.region) p.set("region", f.region);
  if (f.country) p.set("country", f.country);
  if (f.state) p.set("state", f.state);
  return p;
}
