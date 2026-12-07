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

import type { IsacReoLead } from "../companies/companyTypes";

/** One row of GET /reo/leads. */
export interface IsacReoLeadRow extends IsacReoLead {
  company_id: number | null;
  raw_company_name: string | null;
  account_domain: string | null;
  segment_name: string | null;
}

export interface IsacReoLeadPage {
  items: IsacReoLeadRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

/** A company comparing WSO2 with competitors on G2, from GET /g2/competitive-alerts. */
export interface CompetitiveAlert {
  company: string;
  domain: string | null;
  product: string | null;
  stage: string | null;
  compare_views: number;
  competitor_views: number;
  signals: number;
  activity_intensity: number;
  last_seen: string | null;
  also_viewing_wso2: boolean;
  is_customer: boolean;
  is_prospect: boolean;
  is_lost: boolean;
  sf_owner: string | null;
}

export interface CompetitiveAlerts {
  total_companies: number;
  days: number;
  customer_count: number;
  prospect_count: number;
  lost_count: number;
  alerts: CompetitiveAlert[];
}

/** GET /g2/competitive-trends. */
export interface CompetitiveTrends {
  days: number;
  by_product: { product: string; competitor_views: number; comparison_views: number; signals: number; companies: number }[];
  monthly_trend: { month: string; competitor_views: number; comparison_views: number; companies: number; wso2_also_count: number }[];
  competitor_vs_wso2: { both_viewing: number; competitor_only: number; total: number };
}

/** GET /g2/signals-analytics. */
export interface G2SignalAnalytics {
  summary: {
    wso2_interest: { profile_views: number; pricing_views: number; sponsored_views: number; total: number };
    competitor_activity: { comparison_views: number; competitor_views: number; competitive_signals: number; total: number };
    category_browsing: { category_views: number; total_pageviews: number };
    unique_companies: number;
    decision_companies: number;
    consideration_companies: number;
    awareness_companies: number;
  };
  by_product: { product: string; wso2_interest: number; competitor_views: number; category_views: number; unique_companies: number }[];
  monthly_trend: { month: string; wso2_interest: number; competitor_activity: number; category_browsing: number; decision: number; consideration: number }[];
  top_wso2_interest: { company: string; views: number }[];
  top_competitor_activity: { company: string; competitor_views: number; signals: number }[];
}
