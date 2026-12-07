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

import { Fragment, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  LinearProgress,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronRight, ExternalLink } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { Metric, Section } from "../components/DetailParts";
import { isacErrorMessage } from "../lib/isacError";
import { formatDate, httpUrl } from "../lib/leadFormat";
import { humanizeEnum } from "./companyFormat";
import type { IsacCompanyEngagement, IsacEngagementCampaign } from "./companyTypes";
import { useIsacCompanyEngagement } from "./useCompanies";

const RANGE_ERROR = "From must be on or before To.";
const HOT_SIGNALS = new Set(["pricing", "comparison", "competitors"]);

export default function CompanyEngagement({ companyId }: { companyId: number }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const badRange = Boolean(from && to && from > to);
  // A reversed range is never sent: the last accepted period stays in use (adjusted during render).
  const [applied, setApplied] = useState({ from, to });
  if (!badRange && (applied.from !== from || applied.to !== to)) setApplied({ from, to });
  const engagement = useIsacCompanyEngagement(companyId, applied.from, applied.to);
  const ranged = Boolean(from || to);

  if (engagement.isPending) return <CircularProgress size={22} />;
  if (engagement.isError && !engagement.data) {
    return (
      <ErrorNotice onRetry={() => void engagement.refetch()} retrying={engagement.isFetching}>
        Couldn't load the engagement. {isacErrorMessage(engagement.error)}
      </ErrorNotice>
    );
  }

  const { g2, linkedin: li } = engagement.data;
  const hasG2 = g2.total_pageviews > 0 || g2.products.length > 0 || g2.top_pages.length > 0 || g2.signals.length > 0;
  const hasLi = li.total_impressions > 0 || li.campaigns.length > 0 || ranged;
  if (!hasG2 && !hasLi) {
    return (
      <Typography variant="body2" color="text.secondary">
        No G2 or LinkedIn engagement recorded for this company yet.
      </Typography>
    );
  }

  const period = (
    <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start", flexWrap: "wrap" }} useFlexGap>
      <TextField
        type="date"
        size="small"
        label="From"
        value={from}
        error={badRange}
        onChange={(e) => setFrom(e.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to || undefined } }}
      />
      <TextField
        type="date"
        size="small"
        label="To"
        value={to}
        error={badRange}
        helperText={badRange ? RANGE_ERROR : undefined}
        onChange={(e) => setTo(e.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || undefined } }}
      />
      {ranged && (
        <Button
          size="small"
          onClick={() => {
            setFrom("");
            setTo("");
          }}
        >
          All time
        </Button>
      )}
    </Stack>
  );

  return (
    <Stack spacing={2}>
      {hasG2 && <G2Research g2={g2} />}
      {hasLi && (
        <Section title="LinkedIn: campaigns that reached them">
          <Box sx={{ mb: 1.5 }}>{period}</Box>
          {badRange && (
            <Alert severity="warning" sx={{ mb: 1.5 }}>
              {RANGE_ERROR} The figures below are for the last valid period.
            </Alert>
          )}
          <Box sx={{ opacity: engagement.isPlaceholderData ? 0.6 : 1 }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 1.5, mb: 1.5 }}>
              <Metric label="Impressions" value={li.total_impressions.toLocaleString()} />
              <Metric label="Clicks" value={li.total_clicks.toLocaleString()} />
              <Metric label="CTR" value={`${li.ctr}%`} />
            </Box>
            {li.campaigns.length > 0 ? (
              <CampaignTable campaigns={li.campaigns} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                {ranged ? "No LinkedIn activity for this company in this period." : "Impressions recorded, but no per-campaign breakdown."}
              </Typography>
            )}
          </Box>
        </Section>
      )}
    </Stack>
  );
}

function G2Research({ g2 }: { g2: IsacCompanyEngagement["g2"] }) {
  const max = Math.max(1, ...g2.signals.map((s) => s.views));
  return (
    <Section title="G2: what they're researching">
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 1.5 }}>
        {g2.buying_stage && <Chip size="small" color="error" variant="outlined" label={`Stage: ${g2.buying_stage}`} />}
        {g2.activity_level && <Chip size="small" color="warning" variant="outlined" label={`Activity: ${g2.activity_level}`} />}
        <Chip size="small" variant="outlined" label={`${g2.total_pageviews.toLocaleString()} total views`} />
        {g2.last_seen && <Chip size="small" variant="outlined" label={`Last seen ${formatDate(g2.last_seen)}`} />}
      </Box>

      {g2.signals.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="overline" color="text.secondary">
            Intent signals
          </Typography>
          {g2.signals.map((s) => (
            <Box key={s.key} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.25 }}>
              <Typography variant="body2" sx={{ width: 140, flexShrink: 0 }}>
                {s.label}
              </Typography>
              <LinearProgress
                variant="determinate"
                color={HOT_SIGNALS.has(s.key) ? "error" : "warning"}
                value={(s.views / max) * 100}
                sx={{ flex: 1, height: 8, borderRadius: 4 }}
                aria-label={`${s.label}: ${s.views} views`}
              />
              <Typography variant="body2" color="text.secondary" sx={{ width: 48, textAlign: "right" }}>
                {s.views.toLocaleString()}
              </Typography>
            </Box>
          ))}
        </Box>
      )}

      {g2.products.length > 0 && (
        <SimpleTable
          label="Products researched"
          headers={["Product", "Views", "Stage"]}
          rows={g2.products.map((p) => [p.product, p.pageviews.toLocaleString(), p.buying_stage || "—"])}
        />
      )}

      {g2.intent_topics.length > 0 && (
        <Box sx={{ my: 2 }}>
          <Typography variant="overline" color="text.secondary">
            Intent topics
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
            {g2.intent_topics.map((t) => (
              <Chip key={t} size="small" variant="outlined" label={t} />
            ))}
          </Box>
        </Box>
      )}

      {g2.top_pages.length > 0 && (
        <SimpleTable
          label="Pages viewed"
          headers={["Date", "Page", "Type", "Views"]}
          rows={g2.top_pages.map((p) => [formatDate(p.date) ?? "—", p.title || "—", p.type || "—", p.views.toLocaleString()])}
        />
      )}
    </Section>
  );
}

function SimpleTable({ label, headers, rows }: { label: string; headers: string[]; rows: string[][] }) {
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="overline" color="text.secondary">
        {label}
      </Typography>
      <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
        <Table size="small" aria-label={label}>
          <TableHead>
            <TableRow>
              {headers.map((h) => (
                <TableCell key={h} sx={{ fontWeight: 600 }}>
                  {h}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                {r.map((cell, j) => (
                  <TableCell key={j}>{cell}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

// Campaign rows open in place to show the running ads that reached this company.
function CampaignTable({ campaigns }: { campaigns: IsacEngagementCampaign[] }) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [query, setQuery] = useState("");
  const [liveOnly, setLiveOnly] = useState(false);
  const q = query.trim().toLowerCase();
  // A match in an ad's name opens its campaign, so the match is visible.
  const adMatch = (c: IsacEngagementCampaign) => q !== "" && c.ads.some((a) => (a.name || "").toLowerCase().includes(q));
  const visible = campaigns
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => (!liveOnly || c.ads.length > 0) && (!q || (c.campaign_name || "").toLowerCase().includes(q) || adMatch(c)));
  const liveCount = campaigns.filter((c) => c.ads.length > 0).length;
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1, flexWrap: "wrap" }} useFlexGap>
        <TextField
          size="small"
          placeholder="Filter campaigns or ads"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{ htmlInput: { "aria-label": "Filter campaigns or ads" } }}
        />
        <Chip
          size="small"
          label={`With live ads (${liveCount})`}
          color={liveOnly ? "success" : "default"}
          variant={liveOnly ? "filled" : "outlined"}
          onClick={() => setLiveOnly((v) => !v)}
          aria-pressed={liveOnly}
        />
        {(q || liveOnly) && (
          <Typography variant="caption" color="text.secondary">
            {visible.length} of {campaigns.length} campaigns
          </Typography>
        )}
      </Stack>
      {visible.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No campaigns match the filter.
        </Typography>
      ) : (
        <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
          <Table size="small" aria-label="LinkedIn campaigns">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" />
                {["Campaign / ad", "Ad type", "Impressions", "Clicks", "CTR %", "Spent"].map((h, i) => (
                  <TableCell key={h} align={i > 1 ? "right" : "left"} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map(({ c, i }) => {
                const expanded = open.has(i) || adMatch(c);
                const campaignUrl = httpUrl(c.campaign_url);
                return (
                  <Fragment key={i}>
                    <TableRow hover>
                      <TableCell padding="checkbox">
                        {c.ads.length > 0 && (
                          <IconButton
                            size="small"
                            aria-label={`${expanded ? "Hide" : "Show"} ads`}
                            aria-expanded={expanded}
                            onClick={() => toggle(i)}
                          >
                            <ChevronRight size={16} style={{ transform: expanded ? "rotate(90deg)" : undefined, transition: "transform 0.15s" }} />
                          </IconButton>
                        )}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 320 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                          {campaignUrl ? (
                            <Link href={campaignUrl} target="_blank" rel="noopener noreferrer" underline="hover" noWrap>
                              {c.campaign_name || "(unnamed)"}
                            </Link>
                          ) : (
                            <Typography variant="body2" noWrap>
                              {c.campaign_name || "(unnamed)"}
                            </Typography>
                          )}
                          {c.ads.length > 0 && <Chip size="small" color="success" variant="outlined" label={`${c.ads.length} live`} />}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Tooltip title={c.objective_type ? `Objective: ${humanizeEnum(c.objective_type)}` : ""} describeChild>
                          <span>{humanizeEnum(c.ad_format)}</span>
                        </Tooltip>
                      </TableCell>
                      <Numbers impressions={c.impressions} clicks={c.clicks} ctr={c.ctr} spent={c.spent} />
                    </TableRow>
                    {expanded &&
                      c.ads.map((a, ai) => {
                        const adUrl = httpUrl(a.ad_url);
                        return (
                          <TableRow key={ai}>
                            <TableCell padding="checkbox" />
                            <TableCell sx={{ pl: 4, maxWidth: 320 }}>
                              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
                                <Typography variant="body2" color="text.secondary" noWrap>
                                  {a.name || "(unnamed ad)"}
                                </Typography>
                                {adUrl && (
                                  <IconButton size="small" component="a" href={adUrl} target="_blank" rel="noopener noreferrer" aria-label="View ad on LinkedIn">
                                    <ExternalLink size={12} />
                                  </IconButton>
                                )}
                              </Box>
                            </TableCell>
                            <TableCell>{a.status || "—"}</TableCell>
                            <Numbers impressions={a.impressions} clicks={a.clicks} ctr={a.ctr} spent={a.spent} />
                          </TableRow>
                        );
                      })}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {campaigns.some((c) => c.ads.length > 0) && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
          Open a campaign to see the running ads that reached this company. Ad history starts where the ad-stats window starts.
        </Typography>
      )}
    </Box>
  );
}

function Numbers({ impressions, clicks, ctr, spent }: { impressions: number; clicks: number; ctr: number; spent: number }) {
  return (
    <>
      <TableCell align="right">{impressions.toLocaleString()}</TableCell>
      <TableCell align="right">{clicks.toLocaleString()}</TableCell>
      <TableCell align="right">{ctr}%</TableCell>
      <TableCell align="right">{spent.toLocaleString(undefined, { maximumFractionDigits: 0 })}</TableCell>
    </>
  );
}
