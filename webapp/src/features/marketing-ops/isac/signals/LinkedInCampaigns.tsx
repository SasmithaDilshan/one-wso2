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
import { Box, Chip, CircularProgress, IconButton, Stack, Tab, Tabs, Tooltip, Typography } from "@wso2/oxygen-ui";
import { ExternalLink } from "@wso2/oxygen-ui-icons-react";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { isacErrorMessage } from "../lib/isacError";
import SignalTable, { type SignalColumn } from "./SignalTable";
import { useCampaignAds, useSignalTotal, type LinkedInAd } from "./useSignals";

interface CampaignGroup {
  id: number;
  group_name: string | null;
  group_status: string | null;
  campaign_count: number;
  total_budget: number | null;
  budget_currency?: string | null;
  total_spent: number | null;
  total_impressions: number;
  total_clicks: number;
  avg_ctr: number;
  avg_cpc: number;
  first_report_date: string | null;
  last_report_date: string | null;
}

interface Campaign {
  id: number;
  campaign_name: string | null;
  campaign_status: string | null;
  objective_type?: string | null;
  ad_format?: string | null;
  daily_budget?: number | null;
  total_budget?: number | null;
  budget_currency?: string | null;
  total_spent: number | null;
  total_impressions: number;
  total_clicks: number;
  avg_ctr: number;
  avg_cpc: number;
  campaign_start_date?: string | null;
  campaign_end_date?: string | null;
}

const money = (v: number | null | undefined, currency?: string | null) =>
  v == null
    ? "—"
    : new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(v);
const humanize = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—");
const count = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString());
const pct = (n: number | null | undefined) => (n == null ? "—" : `${n.toFixed(2)}%`);
const usd = (n: number | null | undefined) => (n == null ? "—" : `$${n.toFixed(2)}`);
const day = (iso?: string | null) => iso?.split("T")[0];
const fixed = <T,>(c: SignalColumn<T>): SignalColumn<T> => ({ ...c, sortable: false, filterable: false });

const GROUP_COLUMNS: SignalColumn<CampaignGroup>[] = [
  { key: "group_name", header: "Campaign Group" },
  { key: "group_status", header: "Status" },
  fixed({ key: "campaign_count", header: "Campaigns" }),
  fixed({ key: "total_budget", header: "Budget", render: (r) => money(r.total_budget, r.budget_currency) }),
  fixed({ key: "total_spent", header: "Spend", render: (r) => money(r.total_spent) }),
  fixed({ key: "total_impressions", header: "Impressions", render: (r) => count(r.total_impressions) }),
  fixed({ key: "total_clicks", header: "Clicks", render: (r) => count(r.total_clicks) }),
  fixed({ key: "avg_ctr", header: "CTR", render: (r) => pct(r.avg_ctr) }),
  fixed({ key: "avg_cpc", header: "CPC", render: (r) => usd(r.avg_cpc) }),
  fixed({
    key: "date_range",
    header: "Active Period",
    render: (r) => (r.first_report_date && r.last_report_date ? `${r.first_report_date} — ${r.last_report_date}` : "—"),
  }),
];

const CAMPAIGN_COLUMNS: SignalColumn<Campaign>[] = [
  { key: "campaign_name", header: "Campaign" },
  { key: "campaign_status", header: "Status" },
  { key: "objective_type", header: "Objective", render: (r) => humanize(r.objective_type) },
  { key: "ad_format", header: "Format", render: (r) => humanize(r.ad_format) },
  fixed({
    key: "total_budget",
    header: "Budget",
    render: (r) =>
      r.daily_budget != null ? `${money(r.daily_budget, r.budget_currency)}/day` : money(r.total_budget, r.budget_currency),
  }),
  fixed({ key: "total_spent", header: "Spend", render: (r) => money(r.total_spent) }),
  fixed({ key: "total_impressions", header: "Impressions", render: (r) => count(r.total_impressions) }),
  fixed({ key: "total_clicks", header: "Clicks", render: (r) => count(r.total_clicks) }),
  fixed({ key: "avg_ctr", header: "CTR", render: (r) => pct(r.avg_ctr) }),
  fixed({ key: "avg_cpc", header: "CPC", render: (r) => usd(r.avg_cpc) }),
  { key: "campaign_start_date", header: "Start Date", render: (r) => day(r.campaign_start_date) ?? "—" },
  { key: "campaign_end_date", header: "End Date", render: (r) => day(r.campaign_end_date) ?? "Ongoing" },
];

const AD_COLUMNS: SignalColumn<LinkedInAd>[] = [
  fixed({
    key: "name",
    header: "Ad",
    render: (r) => (
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
        {r.name || "(unnamed ad)"}
        <AdLink url={r.ad_url} />
      </Box>
    ),
  }),
  fixed({ key: "campaign_name", header: "Campaign", render: (r) => r.campaign_name || "—" }),
  fixed({ key: "status", header: "Status", render: (r) => <AdStatus ad={r} /> }),
  fixed({ key: "impressions", header: "Impressions", render: (r) => count(r.impressions) }),
  fixed({ key: "clicks", header: "Clicks", render: (r) => count(r.clicks) }),
  fixed({ key: "ctr", header: "CTR %", render: (r) => `${r.ctr}%` }),
  fixed({ key: "spent", header: "Spent", render: (r) => r.spent.toLocaleString(undefined, { maximumFractionDigits: 0 }) }),
];

function AdStatus({ ad }: { ad: LinkedInAd }) {
  return <Chip size="small" variant="outlined" color={ad.is_serving ? "success" : "default"} label={ad.is_serving ? "LIVE" : ad.status || "—"} />;
}

// Only a real web link; anything else from the feed is not rendered as a link.
function AdLink({ url }: { url: string | null }) {
  if (!url || !/^https:\/\//i.test(url)) return null;
  return (
    <Tooltip title="View this ad's post on LinkedIn">
      <IconButton size="small" component="a" href={url} target="_blank" rel="noopener noreferrer" aria-label="View ad on LinkedIn">
        <ExternalLink size={12} />
      </IconButton>
    </Tooltip>
  );
}

function CampaignAds({ campaignId }: { campaignId: number }) {
  const ads = useCampaignAds(campaignId);
  if (ads.isPending) return <CircularProgress size={16} />;
  if (ads.isError) {
    return (
      <Typography variant="body2" color="error.main">
        Couldn't load the ads. {isacErrorMessage(ads.error)}
      </Typography>
    );
  }
  const items = ads.data.items;
  const total = ads.data.total;
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No ads captured for this campaign yet. The ad-level sync covers campaigns that are running now.
      </Typography>
    );
  }
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">
        Ads in this campaign ({total.toLocaleString()})
      </Typography>
      {total > items.length && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          Showing the first {items.length.toLocaleString()} of {total.toLocaleString()}.
        </Typography>
      )}
      {items.map((a) => (
        <Stack key={a.id} direction="row" spacing={1} sx={{ alignItems: "center", py: 0.5, borderBottom: 1, borderColor: "divider" }}>
          <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
            {a.name || "(unnamed ad)"}
          </Typography>
          <AdStatus ad={a} />
          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
            {count(a.impressions)} impr · {count(a.clicks)} clicks · {a.ctr}% · {a.spent.toLocaleString(undefined, { maximumFractionDigits: 0 })} spent
          </Typography>
          <AdLink url={a.ad_url} />
        </Stack>
      ))}
    </Box>
  );
}

const VIEWS = ["Campaign groups", "Campaigns", "Ads"] as const;

export default function LinkedInCampaigns() {
  const [view, setView] = useState(0);
  const totals = [
    useSignalTotal(urls.signals.linkedinCampaignGroups),
    useSignalTotal(urls.signals.linkedinCampaigns),
    useSignalTotal(urls.signals.linkedinAds),
  ];

  return (
    <Box>
      <Tabs value={view} onChange={(_e, v: number) => setView(v)} sx={{ mb: 2 }}>
        {VIEWS.map((label, i) => (
          <Tab
            key={label}
            label={
              <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                <span>{label}</span>
                {totals[i] !== undefined && <Chip size="small" label={totals[i]!.toLocaleString()} />}
              </Stack>
            }
          />
        ))}
      </Tabs>
      {view === 0 && (
        <SignalTable<CampaignGroup>
          label="LinkedIn campaign groups"
          url={urls.signals.linkedinCampaignGroups}
          columns={GROUP_COLUMNS}
          defaultSort={{ field: "group_status", dir: "asc" }}
        />
      )}
      {view === 1 && (
        <SignalTable<Campaign>
          label="LinkedIn campaigns"
          url={urls.signals.linkedinCampaigns}
          columns={CAMPAIGN_COLUMNS}
          defaultSort={{ field: "campaign_start_date", dir: "desc" }}
          expand={(r) => <CampaignAds campaignId={r.id} />}
          expandLabel="ads"
        />
      )}
      {view === 2 && <SignalTable<LinkedInAd> label="LinkedIn ads" url={urls.signals.linkedinAds} columns={AD_COLUMNS} />}
    </Box>
  );
}
