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

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronDown } from "@wso2/oxygen-ui-icons-react";
import { cellText } from "../signals/signalParams";
import type { IsacCompanyProfile, SourceRecord } from "./companyTypes";

type Columns = [key: string, header: string][];

const SF: Columns = [
  ["sf_account_id", "SF ID"],
  ["account_owner", "Owner"],
  ["account_record_type", "Type"],
  ["account_life_cycle", "Lifecycle"],
  ["rating", "Rating"],
  ["billing_state", "State"],
  ["last_activity", "Last activity"],
];
const CERTS: Columns = [
  ["token", "Token"],
  ["cert_type", "Type"],
  ["contact_email", "Email"],
  ["is_awarded", "Awarded"],
  ["awarded_date", "Date"],
];
const LEADS: Columns = [
  ["email", "Email"],
  ["job_title", "Title"],
  ["country", "Country"],
  ["source", "Source"],
  ["grade", "Grade"],
  ["last_activity_at", "Last activity"],
];
const SNAPSHOTS: Columns = [
  ["snapshot_date", "Date"],
  ["prospects_count", "Prospects"],
  ["integration_total", "Integration"],
  ["choreo_total", "Choreo"],
  ["asgardeo_total", "Asgardeo"],
  ["high_intent_page_visit_total", "High intent"],
];
const LINKEDIN: Columns = [
  ["report_date", "Date"],
  ["impressions", "Impressions"],
  ["clicks", "Clicks"],
  ["total_spent", "Spent"],
  ["cpc", "CPC"],
  ["ctr", "CTR"],
];
const G2_VISITS: Columns = [
  ["visit_date", "Date"],
  ["visit_title", "Page"],
  ["visit_type", "Type"],
  ["total_pageviews", "Views"],
  ["visitor_country", "Country"],
];
const G2_INTENT: Columns = [
  ["last_seen", "Last seen"],
  ["buying_stage", "Stage"],
  ["activity_level", "Activity"],
  ["total_pageviews", "Views"],
  ["pricing_pageviews", "Pricing"],
  ["comparison_pageviews", "Compare"],
];

export default function CompanySources({ profile: p }: { profile: IsacCompanyProfile }) {
  const sc = p.source_counts;
  const sections: [title: string, count: number, columns: Columns, rows: SourceRecord[]][] = [
    ["Salesforce accounts", sc.sf_accounts, SF, p.sf_accounts],
    ["Certifications", sc.certifications, CERTS, p.certifications],
    ["Pardot leads", sc.pardot_leads, LEADS, p.pardot_leads],
    ["Pardot snapshots", sc.pardot_snapshots, SNAPSHOTS, p.pardot_snapshots],
    ["LinkedIn analytics", sc.linkedin, LINKEDIN, p.linkedin_stats],
    ["G2 visits", sc.g2_visits, G2_VISITS, p.g2_visits],
    ["G2 intent", sc.g2_intent, G2_INTENT, p.g2_intent],
  ];

  return (
    <>
      {sections.map(([title, count, columns, rows]) => (
        <SourceSection key={title} title={title} count={count} columns={columns} rows={rows} />
      ))}
    </>
  );
}

function SourceSection({
  title,
  count,
  columns,
  rows,
}: {
  title: string;
  count: number;
  columns: Columns;
  rows: SourceRecord[];
}) {
  // The count is the true total, so fewer rows than that means ISAC sent only the newest.
  const truncated = count > rows.length;
  return (
    <Accordion variant="outlined" disableGutters defaultExpanded={count > 0} sx={{ mb: 1 }}>
      <AccordionSummary expandIcon={<ChevronDown size={18} />}>
        <Typography variant="subtitle2" component="h3">
          {title}
        </Typography>
        <Chip size="small" label={count.toLocaleString()} sx={{ ml: 1 }} />
      </AccordionSummary>
      <AccordionDetails>
        {truncated && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
            Showing the newest {rows.length.toLocaleString()} of {count.toLocaleString()}.
          </Typography>
        )}
        {rows.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No records.
          </Typography>
        ) : (
          <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
            <Table size="small" aria-label={title}>
              <TableHead>
                <TableRow>
                  {columns.map(([key, header]) => (
                    <TableCell key={key} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                      {header}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    {columns.map(([key]) => (
                      <TableCell key={key} sx={{ whiteSpace: "nowrap" }}>
                        {cellText(r[key])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </AccordionDetails>
    </Accordion>
  );
}
