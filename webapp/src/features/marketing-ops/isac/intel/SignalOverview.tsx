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

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from "recharts";
import { Box, Chip, CircularProgress, LinearProgress, Stack, Tooltip, Typography } from "@wso2/oxygen-ui";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { CHART_ENTITY_SERIES, CHART_SERIES_1, chartChrome, seriesColor } from "@components/charts/chartPalette";
import { useLiveScheme } from "@components/charts/useLiveScheme";
import { Metric } from "../components/DetailParts";
import { Section } from "../dashboard/DashboardParts";
import { isacErrorMessage } from "../lib/isacError";
import { competitorsFor, monthLabel, shortProduct } from "./intelFormat";
import { useG2SignalAnalytics } from "./useIntel";

const TOP_SHOWN = 8;

/** How companies engage with WSO2, competitors and the category on G2. */
export default function SignalOverview({ product }: { product: string }) {
  const analytics = useG2SignalAnalytics(product);
  const mode = useLiveScheme();
  const chrome = chartChrome(mode);
  const wso2 = seriesColor(CHART_ENTITY_SERIES[0], mode);
  const competitor = seriesColor(CHART_ENTITY_SERIES[3], mode);
  const category = seriesColor(CHART_ENTITY_SERIES[2], mode);
  const decision = seriesColor(CHART_ENTITY_SERIES[3], mode);
  const consideration = seriesColor(CHART_SERIES_1, mode);
  const axis = { tick: { fill: chrome.tick, fontSize: 11 }, stroke: chrome.line };

  if (analytics.isPending) return <CircularProgress size={22} />;
  if (analytics.isError && !analytics.data) {
    return (
      <ErrorNotice onRetry={() => void analytics.refetch()} retrying={analytics.isFetching}>
        Couldn't load the G2 signals. {isacErrorMessage(analytics.error)}
      </ErrorNotice>
    );
  }

  const d = analytics.data;
  const s = d.summary;
  const months = d.monthly_trend.map((m) => ({ ...m, label: monthLabel(m.month) }));

  return (
    <Stack spacing={2} sx={{ opacity: analytics.isPlaceholderData ? 0.6 : 1 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 1.5 }}>
        <Metric
          label="WSO2 direct interest"
          value={s.wso2_interest.total.toLocaleString()}
          sub={`${s.wso2_interest.profile_views.toLocaleString()} profile + ${s.wso2_interest.pricing_views.toLocaleString()} pricing`}
        />
        <Metric
          label="Competitor evaluations"
          value={s.competitor_activity.total.toLocaleString()}
          sub={`${s.competitor_activity.competitive_signals.toLocaleString()} competitive signals`}
        />
        <Metric
          label="Category browsing"
          value={s.category_browsing.category_views.toLocaleString()}
          sub={`${s.category_browsing.total_pageviews.toLocaleString()} total page views`}
        />
        <Metric
          label="Companies tracked"
          value={s.unique_companies.toLocaleString()}
          sub={`${s.decision_companies.toLocaleString()} decision + ${s.consideration_companies.toLocaleString()} consideration`}
        />
      </Box>

      <Section title="Signal trends over time">
        {months.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No trend data.
          </Typography>
        ) : (
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={months}>
              <CartesianGrid stroke={chrome.line} vertical={false} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} />
              <ChartTooltip />
              <Legend />
              <Line type="monotone" dataKey="wso2_interest" stroke={wso2} strokeWidth={2} name="WSO2 interest" />
              <Line type="monotone" dataKey="competitor_activity" stroke={competitor} strokeWidth={2} name="Competitor evaluations" />
              <Line type="monotone" dataKey="category_browsing" stroke={category} strokeWidth={2} name="Category" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Section>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" }, gap: 2 }}>
        <Section title="WSO2 page interest">
          <Share label="Profile views" value={s.wso2_interest.profile_views} of={s.wso2_interest.total} />
          <Share label="Pricing views" value={s.wso2_interest.pricing_views} of={s.wso2_interest.total} />
          <Share label="Sponsored" value={s.wso2_interest.sponsored_views} of={s.wso2_interest.total} />
          <TopList title="Top companies by WSO2 interest" rows={d.top_wso2_interest.map((c) => [c.company, c.views])} />
        </Section>
        <Section title="Competitor evaluations">
          <Share label="Comparisons" value={s.competitor_activity.comparison_views} of={s.competitor_activity.total} />
          <Share label="Competitor pages" value={s.competitor_activity.competitor_views} of={s.competitor_activity.total} />
          <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1 }}>
            Known competitors ({product ? shortProduct(product) : "all products"})
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mb: 1 }}>
            {competitorsFor(product).map((c) => (
              <Chip key={c} size="small" variant="outlined" label={c} />
            ))}
          </Box>
          <TopList
            title="Top companies evaluating alternatives"
            rows={d.top_competitor_activity.map((c) => [c.company, c.competitor_views, `${c.signals} competitive signals, ${c.competitor_views} page views`])}
          />
        </Section>
        <Section title="Category and buying stage">
          <Share label="Category views" value={s.category_browsing.category_views} of={s.category_browsing.total_pageviews} />
          <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1 }}>
            Buying stage
          </Typography>
          {(
            [
              ["Decision", s.decision_companies, "Evaluating pricing, ready to buy"],
              ["Consideration", s.consideration_companies, "Comparing solutions"],
              ["Awareness", s.awareness_companies, "Browsing the category"],
            ] as const
          ).map(([label, n, tip]) => (
            <Tooltip key={label} title={tip} describeChild>
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.25 }}>
                <Typography variant="body2">{label}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {n.toLocaleString()}
                </Typography>
              </Box>
            </Tooltip>
          ))}
          <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1 }}>
            Companies per product
          </Typography>
          {d.by_product.map((p) => (
            <Box key={p.product} sx={{ display: "flex", justifyContent: "space-between", py: 0.25 }}>
              <Typography variant="body2">{shortProduct(p.product)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {p.unique_companies.toLocaleString()}
              </Typography>
            </Box>
          ))}
        </Section>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        <Section title="Signals by product">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={d.by_product.map((p) => ({
                product: shortProduct(p.product),
                wso2: p.wso2_interest,
                competitor: p.competitor_views,
                category: p.category_views,
              }))}
            >
              <CartesianGrid stroke={chrome.line} vertical={false} />
              <XAxis dataKey="product" {...axis} />
              <YAxis {...axis} />
              <ChartTooltip />
              <Legend />
              <Bar dataKey="wso2" fill={wso2} name="WSO2 interest" />
              <Bar dataKey="competitor" fill={competitor} name="Competitor activity" />
              <Bar dataKey="category" fill={category} name="Category browsing" />
            </BarChart>
          </ResponsiveContainer>
        </Section>
        <Section title="Buying intent over time">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={months}>
              <CartesianGrid stroke={chrome.line} vertical={false} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} />
              <ChartTooltip />
              <Legend />
              <Bar dataKey="decision" stackId="s" fill={decision} name="Decision" />
              <Bar dataKey="consideration" stackId="s" fill={consideration} name="Consideration" />
            </BarChart>
          </ResponsiveContainer>
        </Section>
      </Box>
    </Stack>
  );
}

function Share({ label, value, of }: { label: string; value: number; of: number }) {
  return (
    <Box sx={{ mb: 1 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
        <Typography variant="body2">{label}</Typography>
        <Typography variant="body2" color="text.secondary">
          {value.toLocaleString()}
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={of > 0 ? Math.min(100, (value / of) * 100) : 0}
        sx={{ height: 5, borderRadius: 3 }}
        aria-label={`${label}: ${value}`}
      />
    </Box>
  );
}

function TopList({ title, rows }: { title: string; rows: (readonly [string, number] | readonly [string, number, string])[] }) {
  if (rows.length === 0) return null;
  return (
    <>
      <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1 }}>
        {title}
      </Typography>
      {rows.slice(0, TOP_SHOWN).map(([name, n, tip], i) => (
        <Box key={name} title={tip} sx={{ display: "flex", gap: 1, py: 0.25 }}>
          <Typography variant="caption" color="text.secondary" sx={{ width: 16 }}>
            {i + 1}
          </Typography>
          <Typography variant="body2" noWrap sx={{ flex: 1 }}>
            {name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {n.toLocaleString()}
          </Typography>
        </Box>
      ))}
    </>
  );
}
