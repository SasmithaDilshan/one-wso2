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
  backToCompanies,
  companyCountParams,
  companyExportParams,
  companyListParams,
  companyPath,
  readCompanyFilters,
  writeCompanyFilters,
} from "./companyFilters";

const read = (qs: string) => readCompanyFilters(new URLSearchParams(qs));

describe("company filters in the URL", () => {
  it("round-trips, leaving defaults out", () => {
    const f = read("q=acme&stage=pursue&region=APAC&country=India&following=1&sort=canonical_name&page=3");
    expect(f).toEqual({
      search: "acme",
      stage: "pursue",
      region: "APAC",
      country: "India",
      state: "",
      following: true,
      sort: "canonical_name",
      page: 3,
    });
    expect(writeCompanyFilters(f).toString()).toBe("q=acme&stage=pursue&region=APAC&country=India&following=1&sort=canonical_name&page=3");
    expect(writeCompanyFilters(read("")).toString()).toBe("");
  });

  it("drops a stage, sort or page it doesn't know", () => {
    expect(read("stage=hot&sort=evil&page=-2")).toMatchObject({ stage: "", sort: "intent_score", page: 1 });
  });
});

describe("ISAC parameters", () => {
  it("lists a page, sorting names A to Z and scores high to low", () => {
    const byName = Object.fromEntries(companyListParams(read("q=acme&stage=pursue&following=1&sort=canonical_name&page=2")));
    expect(byName).toEqual({
      search: "acme",
      funnel_filter: "pursue",
      following: "true",
      page: "2",
      page_size: "50",
      sort_by: "canonical_name",
      sort_dir: "asc",
    });
    expect(Object.fromEntries(companyListParams(read("")))).toMatchObject({ sort_by: "intent_score", sort_dir: "desc" });
  });

  it("exports every match, not one page", () => {
    const p = Object.fromEntries(companyExportParams(read("stage=engage&page=4"), "linkedin"));
    expect(p).toEqual({ funnel_filter: "engage", format: "linkedin" });
  });

  it("scopes the pipeline by geography only", () => {
    const p = Object.fromEntries(companyCountParams(read("q=acme&stage=pursue&region=Europe&state=Bavaria&following=1")));
    expect(p).toEqual({ region: "Europe", state: "Bavaria" });
  });
});

describe("company links", () => {
  it("carries the list it came from, and goes back only to real filters", () => {
    expect(companyPath(7)).toBe("/marketing-ops/isac/companies/7");
    expect(companyPath(7, "stage=pursue&page=2")).toBe("/marketing-ops/isac/companies/7?back=stage%3Dpursue%26page%3D2");
    expect(backToCompanies("stage=pursue&page=2&evil=https://x")).toBe("/marketing-ops/isac/companies?stage=pursue&page=2");
    expect(backToCompanies(null)).toBe("/marketing-ops/isac/companies");
  });
});
