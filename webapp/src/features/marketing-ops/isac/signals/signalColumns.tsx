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


import type { SignalColumn } from "./SignalTable";

export type SignalRow = { id: number } & Record<string, unknown>;
type Col = SignalColumn<SignalRow>;

const col = (key: string, header: string, source?: string): Col => ({ key, header, source });
const LEGACY = "Internal — legacy import field; not populated by the API feed";

export const SF_ACCOUNT_COLUMNS: Col[] = [
  col("raw_company_name", "Account Name", "Account.Name"),
  col("account_owner", "Account Owner", "Account.Owner.Name"),
  col("account_record_type", "Type", "Account.Type"),
  col("account_life_cycle", "Account Lifecycle", "Account_Status__c"),
  col("rating", "Rating", "Account.Rating"),
  col("arr_current", "ARR (Current)", "ARR_Now__c"),
  col("won_value", "Closed-Won Value", "Closed_Won_Opportunity_Value_New__c"),
  col("open_opps", "Open Opportunities", "Number_of_Open_Opps__c"),
  col("activation_date", "Customer Since", "Activation_Date__c"),
  col("customer_lifetime", "Customer Lifetime (yrs)", "Customer_Lifetime__c"),
  col("lost_date", "Lost Date", "Lost_Date__c"),
  col("lost_reason", "Lost Reason", "Lost_Reason__c"),
  col("products_use", "Products in Use", "Products_Use__c"),
  col("domain_list", "Domain List", "Domain_list__c"),
  col("naics_industry", "NAICS Industry", "NAICS_Industry__c"),
  col("region_bucket", "Sub-Region", "Sub_Region__c"),
  col("billing_state", "Billing State/Province", "Account.BillingState"),
  col("billing_country", "Billing Country", "Account.BillingCountry"),
  col("business_model", "Business Model", "Business_Model__c"),
  col("partner_type", "Partner Level", "Partner_Level__c"),
  col("partner_status", "Partner Status", "Partner_Status__c"),
  col("last_activity", "Last Activity", LEGACY),
  col("last_modified_date", "Last Modified Date", LEGACY),
];

export const CERTIFICATION_COLUMNS: Col[] = [
  col("token", "Certification Token", "Contact__r.Certification_ID__c"),
  col("cert_type", "Type", "Certification__c.Type__c"),
  col("raw_company_name", "Person / Account", "Derived — Contact__r.FirstName + Contact__r.LastName"),
  col("contact_email", "Contact Email", "Contact__r.Email"),
  col("is_awarded", "Awarded", "Certification_Awarded__c"),
  col("awarded_date", "Awarded Date", "Certification_Awarded_Date__c"),
];

export const PARDOT_LEAD_COLUMNS: Col[] = [
  col("email", "Email", "Lead.Email"),
  col("first_name", "First Name", "Lead.FirstName"),
  col("last_name", "Last Name", "Lead.LastName"),
  col("raw_company_name", "Company", "Lead.Company"),
  col("job_title", "Job Title", "Lead.Title"),
  col("job_role", "Job Role", "Job_Role__c"),
  col("pardot_score", "Pardot Score", "pi__score__c"),
  col("grade", "Grade", "pi__grade__c"),
  col("source", "Source", "Derived — resolved from Lead_Source_Details__c → Sub_Channel__c → LeadSource → Lead_Channel__c"),
  col("lead_source", "Lead Source (raw)", "Lead.LeadSource"),
  col("sub_channel", "Sub Channel (raw)", "Sub_Channel__c"),
  col("lead_source_details", "Source Details (raw)", "Lead_Source_Details__c"),
  col("lead_channel", "Lead Channel (raw)", "Lead_Channel__c"),
  col("lead_status", "Status", "Lead.Status"),
  col("lead_stage", "Funnel Stage", "Derived — from status, MQL/SQL dates and conversion"),
  col("lead_type", "Lead Type", "Lead_Type__c"),
  col("mql_at", "MQL Date", "MQL_Date__c"),
  col("sal_at", "SAL Date", "SAL_Date__c"),
  col("sql_at", "SQL Date", "SQL_Date__c"),
  col("is_converted", "Converted", "Lead.IsConverted"),
  col("last_responded_campaign", "Last Responded Campaign", "Last_Responded_Campaign__c"),
  col("country", "Country", "Lead.Country (fallback Geo_IP_Country__c)"),
  col("region", "Region", "Derived — from country"),
  col("city", "City", "Lead.City"),
  col("state", "State", "Lead.State"),
  col("zip", "Zip", "Lead.PostalCode"),
  col("phone", "Phone", "Lead.Phone (fallback MobilePhone)"),
  col("linkedin_url", "LinkedIn", "LinkedIn_Profile__c"),
  col("website", "Website", "Lead.Website"),
  col("industry", "Industry", "Lead.Industry"),
  col("annual_revenue", "Annual Revenue", "Lead.AnnualRevenue"),
  col("employees", "Employees", "Lead.NumberOfEmployees"),
  col("rating", "Rating", "Lead.Rating"),
  col("do_not_email", "Do Not Email", "Lead.HasOptedOutOfEmail"),
  col("created_date", "Created Date", "Lead.CreatedDate"),
  col("updated_date", "Updated Date", "Lead.LastModifiedDate"),
  col("last_activity_at", "Last Activity", "Lead.LastActivityDate"),
  col("assigned_user", "Owner", "Lead.Owner.Name"),
  col("campaign", "Campaign (legacy)", "Lead.Status (legacy back-compat mapping)"),
  col("crm_lead_fid", "SF Lead ID", "Lead.Id"),
  col("crm_contact_fid", "SF Contact ID", "SFDC_Existing_Contact__c"),
  col("prospect_id", "Prospect Id"),
  col("do_not_call", "Do Not Call"),
  col("opted_out", "Opted Out"),
  col("referrer", "Referrer"),
  col("first_assigned", "First Assigned"),
];

const SNAPSHOT_ACTIVITIES: [string, string][] = [
  ["iam", "IAM Activities"],
  ["bfsi", "BFSI Activities"],
  ["oh", "OH Activities"],
  ["oem", "OEM Activities"],
  ["integration", "Integration Activities"],
  ["content_syndication", "Content Syndication"],
  ["external_events", "External Events"],
  ["webinar", "Webinar Activities"],
  ["drift_engagement", "Drift Engagement"],
  ["sdr_interaction", "SDR Interaction"],
  ["contact_us", "Contact Us Submission"],
  ["analyst_report", "Analyst Report"],
  ["content_wp_ebook", "Content (WP,ebook) Activity"],
  ["internal_events", "Internal Events"],
  ["choreo", "Choreo Activity"],
  ["asgardeo", "Asgardeo Activity"],
  ["ballerina", "Ballerina Activity"],
  ["pricing_request", "Pricing Request"],
  ["training_cert", "Training and Certification"],
  ["score_reset", "Score Reset"],
  ["high_intent_page_visit", "High Intent Page Visit"],
];

export const PARDOT_SNAPSHOT_COLUMNS: Col[] = [
  col("raw_account_name", "Name"),
  col("assigned_user", "Assigned User"),
  col("prospects_count", "Prospects"),
  col("last_activity_at", "Last Activity"),
  ...SNAPSHOT_ACTIVITIES.flatMap(([key, label]) => [col(`${key}_total`, `${label} Total`), col(`${key}_avg`, `${label} Average`)]),
];

export const G2_INTENT_COLUMNS: Col[] = [
  col("raw_company_name", "Company"),
  col("company_domain", "Domain"),
  col("company_country", "Country"),
  col("company_employees", "Employees"),
  col("buying_stage", "Stage"),
  col("activity_level", "Activity"),
  col("last_seen", "Last Seen"),
  col("total_pageviews", "Total PV"),
  col("product_profile_pageviews", "Profile PV"),
  col("pricing_pageviews", "Pricing PV"),
  col("comparison_pageviews", "Compare PV"),
  col("competitors_pageviews", "Competitor PV"),
  col("category_pageviews", "Category PV"),
  col("competitive_signals", "Comp. Signals"),
];

const STAT_METRICS: Col[] = [
  col("report_date", "Report Date"),
  col("campaign_status", "Status"),
  col("impressions", "Impressions"),
  col("clicks", "Clicks"),
  col("total_spent", "Spend"),
  col("cpc", "CPC"),
  col("ctr", "CTR"),
];

export const LINKEDIN_JOB_TITLE_COLUMNS: Col[] = [col("member_job_title", "Job Title"), col("campaign_name", "Campaign"), ...STAT_METRICS];
export const LINKEDIN_COMPANY_COLUMNS: Col[] = [col("raw_company_name", "Company"), col("campaign_name", "Campaign"), ...STAT_METRICS];
