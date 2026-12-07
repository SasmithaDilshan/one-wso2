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

// Wire shapes of ISAC's /companies endpoints, snake_case as ISAC returns them.

/** One row of GET /companies. */
export interface IsacCompany {
  id: number;
  canonical_name: string;
  domain?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  employees?: number | null;
  employees_range?: string | null;
  annual_revenue?: number | null;
  sector?: string | null;
  industry_group?: string | null;
  industry?: string | null;
  sub_industry?: string | null;
  naics_industry?: string | null;
  region?: string | null;
  exclude_from_ads?: boolean;
  description?: string | null;
  founded_year?: number | null;
  tech_stack?: string[] | null;
  funding_stage?: string | null;
  linkedin_url?: string | null;
  enrichment_status?: string | null;
  updated_at?: string | null;
  intent_score?: number | null;
  awareness_score?: number | null;
  funnel_stage?: string | null;
  buying_stage?: string | null;
  score_trend?: "up" | "down" | "flat" | null;
  intent_delta?: number | null;
  g2_pageviews?: number | null;
  li_clicks?: number | null;
  li_impressions?: number | null;
  pardot_lead_count?: number | null;
  cert_count?: number | null;
  sf_account_count?: number | null;
}

export interface IsacCompanyPage {
  items: IsacCompany[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

/** GET /companies/counts — only the pipeline is used here. */
export interface IsacCompanyCounts {
  funnel?: Partial<Record<string, number>>;
}

/** A source record. Typed only where the page derives a value from it. */
export type SourceRecord = { id: number } & Record<string, unknown>;

export interface G2IntentRecord extends SourceRecord {
  last_seen?: string | null;
  buying_stage?: string | null;
  activity_level?: string | number | null;
  total_pageviews?: number | null;
  pricing_pageviews?: number | null;
  comparison_pageviews?: number | null;
  competitive_signals?: number | null;
  company_employees?: number | null;
  annual_revenue?: number | null;
}

export interface G2VisitRecord extends SourceRecord {
  last_seen?: string | null;
  total_pageviews?: number | null;
  company_employees?: number | null;
  annual_revenue?: number | null;
  company_industry?: string | null;
}

export interface SfAccountRecord extends SourceRecord {
  sf_account_id?: string | null;
  account_life_cycle?: string | null;
  rating?: string | null;
  region_bucket?: string | null;
}

/** GET /companies/{id}/profile. Each list holds at most `section_limit` newest rows; `source_counts` are the true totals. */
export interface IsacCompanyProfile extends IsacCompany {
  source_mappings: { id: number; source_system: string; source_company_name?: string | null }[];
  source_counts: {
    sf_accounts: number;
    certifications: number;
    pardot_leads: number;
    pardot_snapshots: number;
    linkedin: number;
    g2_visits: number;
    g2_intent: number;
    contacts: number;
  };
  section_limit?: number | null;
  sf_accounts: SfAccountRecord[];
  certifications: SourceRecord[];
  pardot_leads: SourceRecord[];
  pardot_snapshots: (SourceRecord & { snapshot_date?: string | null; prospects_count?: number | null })[];
  linkedin_stats: (SourceRecord & { impressions?: number | null; clicks?: number | null })[];
  g2_visits: G2VisitRecord[];
  g2_intent: G2IntentRecord[];
}

export interface IsacEngagementAd {
  name: string | null;
  status: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  ad_url: string | null;
}

export interface IsacEngagementCampaign {
  campaign_name: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  first_date: string | null;
  last_date: string | null;
  ad_format: string | null;
  objective_type: string | null;
  status: string | null;
  campaign_url: string | null;
  ads: IsacEngagementAd[];
}

/** GET /companies/{id}/engagement. */
export interface IsacCompanyEngagement {
  company_id: number;
  g2: {
    total_pageviews: number;
    buying_stage: string | null;
    activity_level: string | null;
    last_seen: string | null;
    products: { product: string; pageviews: number; buying_stage: string | null }[];
    signals: { key: string; label: string; views: number }[];
    top_pages: { title: string | null; type: string | null; url: string | null; views: number; date: string | null }[];
    intent_topics: string[];
  };
  linkedin: {
    total_impressions: number;
    total_clicks: number;
    ctr: number;
    campaigns: IsacEngagementCampaign[];
  };
}

/** GET /company-enrichment/company/{id}. */
export interface IsacCompanyEnrichment {
  enrichments: {
    id: number;
    source: string;
    status: string;
    provided_fields: string[];
    confidence: string;
    enriched_at?: string | null;
  }[];
  fields_filled: number;
  fields_total: number;
}

/** GET/POST/DELETE /companies/{id}/follow. */
export interface IsacFollowStatus {
  company_id: number;
  following: boolean;
  follower_count: number;
}

/** One field of POST /company-enrichment/preview. */
export interface IsacCompanyPreviewField {
  field: string;
  label: string;
  current_value: unknown;
  new_value: unknown;
  new_display: unknown;
  source: string | null;
  confidence: string | null;
  has_current: boolean;
  has_new: boolean;
  is_conflict: boolean;
  is_new_only: boolean;
  all_proposals?: { source: string; value: unknown; confidence?: string }[];
}

export interface IsacCompanyPreview {
  fields: IsacCompanyPreviewField[];
  source_errors: { source: string; status: string }[];
}

/** A contact as POST /contact-enrichment/discover finds it, before it is saved. */
export interface IsacDiscoveredContact {
  first_name: string;
  last_name?: string | null;
  job_title?: string | null;
  source: string;
  external_id?: string | null;
  has_email?: boolean;
  has_phone?: boolean;
  has_direct_phone?: boolean | null;
  has_mobile_phone?: boolean | null;
  seniority?: string | null;
  match_confidence?: number | null;
  email_status?: string | null;
  direct_phone_do_not_call?: boolean | null;
  mobile_phone_do_not_call?: boolean | null;
  last_refreshed_at?: string | null;
}

/** POST /contact-enrichment/discover. "cached" means a discovery ran recently and none was made. */
export interface IsacDiscoverResult {
  status: string;
  contacts: IsacDiscoveredContact[];
  total_available?: number | null;
  provider_totals?: Record<string, number>;
}

/** A saved contact, ranked best-first. Email and phones stay empty until revealed. */
export interface IsacContact {
  id: number;
  first_name: string | null;
  last_name: string | null;
  job_title: string | null;
  source: string | null;
  email: string | null;
  phone: string | null;
  mobile_phone: string | null;
  linkedin_url: string | null;
  has_email: boolean;
  has_direct_phone: boolean;
  has_mobile_phone: boolean;
  match_confidence: number | null;
  direct_phone_do_not_call: boolean | null;
  mobile_phone_do_not_call: boolean | null;
}

/** GET /contact-enrichment/company/{id}. */
export interface IsacCompanyContacts {
  has_domain: boolean;
  cooldown: { cached: boolean; days_ago?: number; days_remaining?: number };
  discovery: { total_available: number | null; provider_totals: Record<string, number> };
  credits: { zoominfo_remaining: number | null; as_of: string | null };
  contacts: IsacContact[];
  total: number;
}

export type RevealEstimateStatus = "ready" | "already_revealed" | "opted_out" | "no_provider" | "over_limit";

/** POST /contact-enrichment/reveal/estimate: what a reveal would cost, before anything is spent. */
export interface IsacRevealEstimate {
  items: {
    contact_id: number;
    name: string;
    provider: string | null;
    credits: number;
    status: RevealEstimateStatus | string;
    expect: { email: boolean; direct_phone: boolean; mobile_phone: boolean };
    do_not_call: boolean;
  }[];
  total_credits: number;
  by_provider: Record<string, number>;
  max_per_run: number;
  credits: { zoominfo_remaining: number | null; as_of: string | null };
  warnings: string[];
}

/** POST /contact-enrichment/reveal/bulk. */
export interface IsacRevealResult {
  run_id: string;
  results: {
    contact_id: number;
    status: string;
    provider: string | null;
    credits_used: number;
    message?: string | null;
    contact?: Pick<IsacContact, "email" | "phone" | "mobile_phone"> | null;
  }[];
  total_credits_used: number;
  revealed: number;
  credits: { zoominfo_remaining: number | null };
}

/** GET /company-enrichment/progressive/{run_id}. */
export interface IsacCompanyBulkRun {
  status: string;
  done?: number;
  total?: number;
  error?: string | null;
}

export interface IsacReoAccount {
  id: number;
  reo_account_id: string;
  raw_company_name: string | null;
  account_domain: string | null;
  active_developers_count: number | null;
  developer_activity: string | null;
  customer_fit: string | null;
  reo_score: number | null;
  segment_name: string | null;
  developer_funnel: string | null;
  preferred_technology: string | null;
  reo_account_link: string | null;
}

export interface IsacReoLead {
  id: number;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  job_title: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  activity_score: string | null;
  reo_score: number | null;
  reo_developer_link: string | null;
  status: string;
  promoted_lead_id: number | null;
}

/** GET /reo/company/{id}. */
export interface IsacCompanyReo {
  company_id: number;
  accounts: IsacReoAccount[];
  leads: IsacReoLead[];
}
