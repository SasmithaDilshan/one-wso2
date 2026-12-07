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

import { Link as RouterLink } from "react-router";
import { Box, Chip, LinearProgress, Stack, Typography } from "@wso2/oxygen-ui";
import { Metric, Row, Section } from "../components/DetailParts";
import { SOURCE_LABEL } from "../leads/historyEvents";
import { leadPath } from "../leads/leadFilters";
import { STAGE_ORDER, stageMeta } from "../leads/leadStages";
import { formatDate, leadName } from "../lib/leadFormat";
import { aliasLabels, formatEmployees, formatRevenue, intentLevel, latestBy } from "./companyFormat";
import type { IsacCompanyProfile } from "./companyTypes";
import { useIsacCompanyEnrichment, useIsacCompanyLeads } from "./useCompanies";

const TECH_SHOWN = 12;

export default function CompanyOverview({ profile: p }: { profile: IsacCompanyProfile }) {
  const enrichment = useIsacCompanyEnrichment(p.id);
  const leads = useIsacCompanyLeads(p.id);
  const sc = p.source_counts;

  const succeeded = (enrichment.data?.enrichments ?? []).filter((e) => e.status === "success");
  // Which provider filled a field, shown beside it.
  const source = (...fields: string[]) => {
    const hit = succeeded.find((e) => fields.some((f) => e.provided_fields.includes(f)));
    return hit ? <Chip size="small" variant="outlined" label={SOURCE_LABEL[hit.source] ?? hit.source} /> : undefined;
  };

  const intent = latestBy(p.g2_intent, "last_seen");
  const visit = latestBy(p.g2_visits, "last_seen");
  const snapshot = latestBy(p.pardot_snapshots, "snapshot_date");
  const sf = p.sf_accounts[0];
  const liImpressions = p.linkedin_stats.reduce((s, r) => s + (r.impressions ?? 0), 0) || (p.li_impressions ?? 0);
  const liClicks = p.linkedin_stats.reduce((s, r) => s + (r.clicks ?? 0), 0) || (p.li_clicks ?? 0);
  const g2Views = p.g2_visits.reduce((s, r) => s + (r.total_pageviews ?? 0), 0) || (p.g2_pageviews ?? 0);
  // ISAC falls back to what G2 reports when the company record has no value.
  const employees = formatEmployees(p.employees ?? visit?.company_employees ?? intent?.company_employees, p.employees_range);
  const revenue = formatRevenue(p.annual_revenue ?? visit?.annual_revenue ?? intent?.annual_revenue);
  const intentScore = p.intent_score ?? 0;

  return (
    <Stack spacing={2}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 1.5 }}>
        <Metric label="Intent score" value={intentScore} sub={intentLevel(intentScore)} />
        <Metric label="Awareness" value={p.awareness_score ?? 0} />
        <Metric label="Revenue" value={revenue} />
        <Metric label="Employees" value={employees} />
        <Metric label="LinkedIn impressions" value={liImpressions.toLocaleString()} sub={`${liClicks.toLocaleString()} clicks`} />
        <Metric label="G2 views" value={g2Views.toLocaleString()} />
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        <Section title="Company details">
          <Row label="Revenue" value={revenue} extra={source("annual_revenue")} />
          <Row label="Employees" value={employees} extra={source("employees", "employees_range")} />
          <Row label="Industry" value={p.industry ?? visit?.company_industry} extra={source("industry")} />
          <Row label="Industry group" value={p.industry_group} extra={source("industry_group")} />
          <Row label="Sub-industry" value={p.sub_industry} extra={source("sub_industry")} />
          <Row label="Sector" value={p.sector} extra={source("sector")} />
          <Row label="NAICS" value={p.naics_industry} extra={source("naics_industry")} />
          <Row label="Founded" value={p.founded_year} extra={source("founded_year")} />
          <Row label="Funding" value={p.funding_stage} extra={source("funding_stage")} />
          <Row label="Region" value={p.region} />
          {!!p.tech_stack?.length && (
            <Box sx={{ mt: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Tech stack
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
                {p.tech_stack.slice(0, TECH_SHOWN).map((t) => (
                  <Chip key={t} size="small" label={t} />
                ))}
                {p.tech_stack.length > TECH_SHOWN && <Chip size="small" variant="outlined" label={`+${p.tech_stack.length - TECH_SHOWN}`} />}
              </Box>
            </Box>
          )}
        </Section>

        <Section title="Buying signals">
          {intent ? (
            <>
              <Box sx={{ display: "flex", gap: 0.5, mb: 1, flexWrap: "wrap" }}>
                {intent.buying_stage && <Chip size="small" color="error" variant="outlined" label={intent.buying_stage} />}
                {intent.activity_level != null && <Chip size="small" variant="outlined" label={`Activity: ${intent.activity_level}`} />}
              </Box>
              <Row label="Last seen" value={formatDate(intent.last_seen)} />
              <Row label="Total views" value={intent.total_pageviews} empty="0" />
              <Row label="Pricing views" value={intent.pricing_pageviews} empty="0" />
              <Row label="Compare views" value={intent.comparison_pageviews} empty="0" />
              <Row label="Competitive" value={intent.competitive_signals} empty="0" />
            </>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No G2 buying intent recorded.
            </Typography>
          )}
          <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
            Engagement
          </Typography>
          <Row label="LinkedIn impr." value={liImpressions > 0 ? liImpressions.toLocaleString() : null} empty="—" />
          <Row label="LinkedIn clicks" value={liClicks > 0 ? liClicks.toLocaleString() : null} empty="—" />
          <Row label="Pardot leads" value={sc.pardot_leads || null} empty="—" />
          <Row label="Certifications" value={sc.certifications || null} empty="—" />
          {snapshot && <Row label="Prospects" value={snapshot.prospects_count} />}
          {sc.sf_accounts > 0 && sf && (
            <>
              <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
                Salesforce
              </Typography>
              <Row label="Lifecycle" value={sf.account_life_cycle} />
              <Row label="Rating" value={sf.rating} />
              <Row label="Region" value={sf.region_bucket} />
            </>
          )}
        </Section>
      </Box>

      {enrichment.data && succeeded.length > 0 && (
        <Section title="Enrichment">
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
            <LinearProgress
              variant="determinate"
              value={enrichment.data.fields_total > 0 ? (enrichment.data.fields_filled / enrichment.data.fields_total) * 100 : 0}
              sx={{ flex: 1, maxWidth: 200, height: 6, borderRadius: 3 }}
              aria-label="Profile fields filled"
            />
            <Typography variant="caption" color="text.secondary">
              {enrichment.data.fields_filled} of {enrichment.data.fields_total} fields filled
            </Typography>
          </Box>
          {succeeded.map((e) => (
            <Box key={e.id} sx={{ display: "flex", gap: 1, py: 0.75, borderTop: 1, borderColor: "divider", alignItems: "flex-start" }}>
              <Chip size="small" label={SOURCE_LABEL[e.source] ?? e.source} />
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, flex: 1, minWidth: 0 }}>
                {e.provided_fields.map((f) => (
                  <Chip key={f} size="small" variant="outlined" label={f.replace(/_/g, " ")} />
                ))}
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                {[e.confidence, formatDate(e.enriched_at)].filter(Boolean).join(" · ")}
              </Typography>
            </Box>
          ))}
        </Section>
      )}

      {p.source_mappings.length > 0 && (
        <Section title="Source aliases">
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
            {aliasLabels(p.source_mappings).map((label) => (
              <Chip key={label} size="small" variant="outlined" label={label} />
            ))}
          </Box>
        </Section>
      )}

      {!!leads.data?.items.length && (
        <Section title="Leads and journey">
          <Stack spacing={1}>
            {STAGE_ORDER.filter((stage) => leads.data.items.some((l) => l.lead_stage === stage)).map((stage) => {
              const inStage = leads.data.items.filter((l) => l.lead_stage === stage);
              return (
                <Box key={stage}>
                  <Typography variant="caption" color="text.secondary">
                    {stageMeta(stage).label} · {inStage.length}
                  </Typography>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
                    {inStage.map((l) => (
                      <Chip
                        key={l.id}
                        size="small"
                        variant="outlined"
                        color={stageMeta(stage).color}
                        label={leadName(l)}
                        component={RouterLink}
                        to={leadPath(l.id)}
                        clickable
                      />
                    ))}
                  </Box>
                </Box>
              );
            })}
          </Stack>
        </Section>
      )}
    </Stack>
  );
}
