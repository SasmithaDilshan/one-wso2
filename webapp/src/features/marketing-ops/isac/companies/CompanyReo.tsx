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

import { useState } from "react";
import { Link as RouterLink } from "react-router";
import { Alert, Box, Button, Chip, Link, Stack, Tooltip, Typography } from "@wso2/oxygen-ui";
import { Section } from "../components/DetailParts";
import { leadPath } from "../leads/leadFilters";
import { isacErrorMessage } from "../lib/isacError";
import { httpUrl } from "../lib/leadFormat";
import type { IsacCompanyReo, IsacReoLead } from "./companyTypes";
import { usePromoteReoLead } from "./useCompanyActions";

/** Reo.dev's developer intent for a company: its accounts, and developers who can be made leads. */
export default function CompanyReo({ companyId, reo }: { companyId: number; reo: IsacCompanyReo }) {
  const accounts = [...reo.accounts].sort((a, b) => (b.reo_score ?? 0) - (a.reo_score ?? 0));
  const segments = [...new Set(reo.accounts.map((a) => a.segment_name).filter((s): s is string => Boolean(s)))];

  return (
    <Section title="Reo.dev developer intent">
      {accounts.map((a) => {
        const techs = [...new Set((a.preferred_technology || "").split(",").map((t) => t.trim()).filter(Boolean))];
        const link = httpUrl(a.reo_account_link);
        return (
          <Box key={a.id} sx={{ mb: 1.5 }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {link ? (
                  <Link href={link} target="_blank" rel="noopener noreferrer" underline="hover">
                    {a.account_domain || a.raw_company_name || a.reo_account_id}
                  </Link>
                ) : (
                  a.account_domain || a.raw_company_name || a.reo_account_id
                )}
              </Typography>
              {a.developer_funnel && (
                <Tooltip title="Reo's developer-adoption funnel: Exploring, Evaluating, Building, Deployed" describeChild>
                  <Chip size="small" color="secondary" variant="outlined" label={`Funnel: ${a.developer_funnel}`} />
                </Tooltip>
              )}
              {a.reo_score != null && <Chip size="small" variant="outlined" label={`Reo score: ${a.reo_score}`} />}
              {a.developer_activity && <Chip size="small" variant="outlined" label={`Dev activity: ${a.developer_activity}`} />}
              {a.customer_fit && <Chip size="small" variant="outlined" label={`Fit: ${a.customer_fit}`} />}
              {a.active_developers_count != null && <Chip size="small" variant="outlined" label={`${a.active_developers_count} active devs`} />}
            </Stack>
            {techs.length > 0 && (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.75 }}>
                {techs.map((t) => (
                  <Chip key={t} size="small" color={/wso2/i.test(t) ? "primary" : "default"} label={t} />
                ))}
              </Box>
            )}
          </Box>
        );
      })}
      {segments.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mb: 1.5, alignItems: "center" }}>
          <Typography variant="caption" color="text.secondary">
            Segments:
          </Typography>
          {segments.map((s) => (
            <Chip key={s} size="small" variant="outlined" label={s} />
          ))}
        </Box>
      )}
      <Typography variant="overline" color="text.secondary" component="div">
        Developers and buyers ({reo.leads.length})
      </Typography>
      {reo.leads.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No Reo.dev contacts for this company.
        </Typography>
      ) : (
        reo.leads.map((l) => <ReoLeadRow key={l.id} companyId={companyId} lead={l} />)
      )}
    </Section>
  );
}

function ReoLeadRow({ companyId, lead: l }: { companyId: number; lead: IsacReoLead }) {
  const promote = usePromoteReoLead(companyId);
  const [said, setSaid] = useState<string | null>(null);
  const name = [l.first_name, l.last_name].filter(Boolean).join(" ") || l.email || "—";
  const links = [
    ["LinkedIn", httpUrl(l.linkedin_url)],
    ["GitHub", httpUrl(l.github_url)],
    ["Reo.dev", httpUrl(l.reo_developer_link)],
  ].filter((x): x is [string, string] => Boolean(x[1]));

  return (
    <Box sx={{ py: 0.75, borderBottom: 1, borderColor: "divider" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {[l.job_title, l.email, l.activity_score && `Activity: ${l.activity_score}`].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        {l.reo_score != null && (
          <Tooltip title="Reo score" describeChild>
            <Chip size="small" color="secondary" variant="outlined" label={l.reo_score} />
          </Tooltip>
        )}
        {links.map(([label, href]) => (
          <Link key={label} href={href} target="_blank" rel="noopener noreferrer" underline="hover" variant="caption">
            {label}
          </Link>
        ))}
        {l.status === "promoted" ? (
          l.promoted_lead_id ? (
            <Link component={RouterLink} to={leadPath(l.promoted_lead_id)} variant="caption" underline="hover" color="success.main">
              Promoted · open lead
            </Link>
          ) : (
            <Typography variant="caption" color="success.main">
              Promoted
            </Typography>
          )
        ) : (
          <Tooltip title="Make this developer a first-party lead, or link them to an existing lead with the same email." describeChild>
            <Button
              size="small"
              variant="outlined"
              disabled={promote.isPending}
              onClick={() =>
                promote.mutate(l.id, {
                  onSuccess: (r) =>
                    setSaid(
                      r.status === "already_promoted"
                        ? "Already promoted."
                        : r.created
                          ? "Promoted: created a new lead."
                          : "Promoted: linked to an existing lead.",
                    ),
                })
              }
            >
              {promote.isPending ? "Promoting…" : "Promote to lead"}
            </Button>
          </Tooltip>
        )}
      </Box>
      {said && (
        <Typography variant="caption" color="success.main">
          {said}
        </Typography>
      )}
      {promote.isError && (
        <Alert severity="error" sx={{ mt: 0.5, py: 0 }}>
          Couldn't promote. {isacErrorMessage(promote.error)}
        </Alert>
      )}
    </Box>
  );
}
