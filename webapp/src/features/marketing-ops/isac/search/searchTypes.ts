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

export type SearchTab = "companies" | "people";
export type SearchSource = "isac" | "apollo";

/** A company from POST /prospect-search/companies. ISAC rows carry an id and intent. */
export interface ProspectCompany {
  id?: number;
  name: string;
  domain: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  employees: number | null;
  industry: string | null;
  linkedin_url: string | null;
  source: string;
  intent_score?: number;
  funnel_stage?: string | null;
}

/** A person from POST /prospect-search/people. ISAC rows carry the lead id. */
export interface ProspectPerson {
  id?: number;
  first_name: string | null;
  last_name: string | null;
  email?: string | null;
  job_title: string | null;
  seniority: string | null;
  company_name: string | null;
  company_id?: number | null;
  company_domain?: string | null;
  company_employees?: number | null;
  city: string | null;
  state: string | null;
  country: string | null;
  linkedin_url?: string | null;
  external_id?: string | null;
  source: string;
}

export interface ProspectPage<T> {
  source: string;
  total: number;
  page: number;
  per_page: number;
  items: T[];
}

export interface ProspectFacets {
  regions: string[];
  industries: string[];
  lead_sources: string[];
  naics: string[];
}

export interface ProspectAiParse {
  tab: SearchTab;
  source: SearchSource;
  filters: Record<string, unknown>;
  explanation: string | null;
}

export interface ProspectImported {
  imported: boolean;
  company_id: number;
  name: string;
  enriching?: boolean;
}

export interface ProspectPromoted {
  created: boolean;
  lead_id: number | null;
  sf_lead_id: number | null;
  name: string;
  email: string;
  company_id: number | null;
}

export interface ApolloListSaved {
  list_name: string;
  created: number;
  failed: { name?: string }[];
}
