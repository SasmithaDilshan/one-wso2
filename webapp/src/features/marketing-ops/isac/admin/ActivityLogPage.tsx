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

import { useState, type ReactNode } from "react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from "recharts";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { ChevronDown, ChevronUp, Clock } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { CHART_ENTITY_SERIES, CHART_SERIES_1, chartChrome, seriesColor } from "@components/charts/chartPalette";
import { useLiveScheme } from "@components/charts/useLiveScheme";
import { Empty, Section } from "../dashboard/DashboardParts";
import { formatDateTime } from "../lib/leadFormat";
import { isacErrorMessage } from "../lib/isacError";
import { actionLabel, featureLabel, formatDuration, isNewUser, percentChange, sinceDate, trendPoints } from "./adminFormat";
import { IsacAdminPage } from "./AdminParts";
import type { ActivitySummary, ActivityUser } from "./adminTypes";
import { useActivitySummary, useUserActivity } from "./useIsacAdmin";

const PERIODS = [7, 14, 30, 60, 90];
const TOP_PEOPLE = 8;

export default function IsacActivityLogPage() {
  return (
    <IsacAdminPage title="ISAC Activity Log" subtitle="Who uses ISAC, for what, and how much: activity per person, with an estimate of the time spent.">
      <ActivityScreen />
    </IsacAdminPage>
  );
}

function Delta({ current, previous, days }: { current: number; previous: number; days: number }) {
  const pct = percentChange(current, previous);
  if (pct === null) {
    return (
      <Typography variant="caption" color="text.disabled">
        no activity in the previous {days} days
      </Typography>
    );
  }
  return (
    <Typography variant="caption" sx={{ color: pct === 0 ? "text.disabled" : pct > 0 ? "success.main" : "error.main", fontWeight: 600 }}>
      {pct === 0 ? "no change" : `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)}%`}
      <Box component="span" sx={{ color: "text.disabled", fontWeight: 400 }}>
        {" "}
        vs the previous {days} days
      </Box>
    </Typography>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="h6" noWrap sx={{ lineHeight: 1.3 }}>
        {value}
      </Typography>
      {sub && <Box>{sub}</Box>}
    </Paper>
  );
}

/** A failed refresh over figures still on screen: they stay, with a way to try again. */
function StaleNotice({ retrying, onRetry, children }: { retrying: boolean; onRetry: () => void; children: ReactNode }) {
  return (
    <Alert
      severity="warning"
      action={
        <Button color="inherit" size="small" disabled={retrying} onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {children}
    </Alert>
  );
}

function ShareBar({ share, label }: { share: number; label: string }) {
  return <LinearProgress variant="determinate" value={Math.max(2, Math.round(share * 100))} aria-label={label} sx={{ height: 6, borderRadius: 3 }} />;
}

function ActivityScreen() {
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");
  const summary = useActivitySummary(days);
  const s = summary.data;

  const q = search.trim().toLowerCase();
  const users = (s?.users ?? []).filter((u) => !q || (u.user_name ?? "").toLowerCase().includes(q) || (u.user_email ?? "").toLowerCase().includes(q));

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2 }}>
        <TextField select size="small" label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))} sx={{ minWidth: 130 }}>
          {PERIODS.map((d) => (
            <MenuItem key={d} value={d}>
              {d} days
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {summary.isError && !s ? (
        <ErrorNotice onRetry={() => void summary.refetch()} retrying={summary.isFetching}>
          Couldn't load the activity. {isacErrorMessage(summary.error)}
        </ErrorNotice>
      ) : !s ? (
        <CircularProgress size={22} />
      ) : (
        <Stack spacing={2} sx={{ opacity: summary.isPlaceholderData ? 0.6 : 1 }}>
          {summary.isError && (
            <StaleNotice retrying={summary.isFetching} onRetry={() => void summary.refetch()}>
              Couldn't refresh the activity, so these figures may be out of date. {isacErrorMessage(summary.error)}
            </StaleNotice>
          )}
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 1.5 }}>
            <StatCard label="Active users" value={s.unique_users.toLocaleString()} sub={<Delta current={s.unique_users} previous={s.previous.unique_users} days={s.period_days} />} />
            <StatCard
              label="Adoption"
              value={`${s.registered_users ? Math.round((s.unique_users / s.registered_users) * 100) : 0}%`}
              sub={
                <Typography variant="caption" color="text.disabled">
                  {s.unique_users} of {s.registered_users} registered users active, {s.retention.new} new
                </Typography>
              }
            />
            <StatCard label="Total actions" value={s.total_requests.toLocaleString()} sub={<Delta current={s.total_requests} previous={s.previous.total_requests} days={s.period_days} />} />
            <StatCard
              label="Time spent on ISAC"
              value={formatDuration(s.total_active_seconds)}
              sub={<Delta current={s.total_active_seconds} previous={s.previous.total_active_seconds} days={s.period_days} />}
            />
            <StatCard
              label="Top use case"
              value={s.use_cases[0]?.label ?? "—"}
              sub={
                s.use_cases[0] && (
                  <Typography variant="caption" color="text.disabled">
                    {s.use_cases[0].users} of {s.unique_users} users
                  </Typography>
                )
              }
            />
          </Box>

          <UsageTrend summary={s} />

          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
            <Section title="What ISAC is used for">
              {s.use_cases.length === 0 ? (
                <Empty>No activity in this period.</Empty>
              ) : (
                s.use_cases.map((u) => (
                  <Box key={u.key} sx={{ mb: 1.25 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.4 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {u.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {u.requests.toLocaleString()} actions · {u.users} of {s.unique_users} users · {Math.round(u.share * 100)}%
                      </Typography>
                    </Box>
                    <ShareBar share={u.share} label={`${u.label} share`} />
                  </Box>
                ))
              )}
            </Section>
            <Section title="Most active people">
              {s.users.length === 0 ? (
                <Empty>No activity in this period.</Empty>
              ) : (
                s.users.slice(0, TOP_PEOPLE).map((u) => (
                  <Box key={u.user_sub} sx={{ mb: 1.25 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.4 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                          {u.user_name || u.user_email || "Unknown user"}
                        </Typography>
                        {isNewUser(u.first_seen, s.period_days) && <Chip size="small" color="success" variant="outlined" label="new" />}
                      </Box>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {u.request_count.toLocaleString()} actions · {formatDuration(u.active_seconds)}
                        {u.top_feature ? ` · mostly ${featureLabel(u.top_feature)}` : ""}
                      </Typography>
                    </Box>
                    <ShareBar share={s.total_requests ? u.request_count / s.total_requests : 0} label={`${u.user_name ?? "User"} share`} />
                  </Box>
                ))
              )}
            </Section>
          </Box>

          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5, flexWrap: "wrap" }}>
              <Typography component="h2" variant="subtitle2">
                All users
              </Typography>
              <TextField
                size="small"
                placeholder="Search by name or email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                slotProps={{ htmlInput: { "aria-label": "Search users" } }}
                sx={{ minWidth: 240 }}
              />
              <Box sx={{ flex: 1 }} />
              <Typography variant="caption" color="text.secondary">
                {users.length} user{users.length === 1 ? "" : "s"}
              </Typography>
            </Box>
            {users.length === 0 ? (
              <Empty>{q ? "Nobody matches that search." : "No user activity in this period."}</Empty>
            ) : (
              users.map((u) => <UserRow key={u.user_sub} user={u} days={days} />)
            )}
          </Box>
        </Stack>
      )}
    </Box>
  );
}

function UsageTrend({ summary }: { summary: ActivitySummary }) {
  const mode = useLiveScheme();
  const chrome = chartChrome(mode);
  const daily = summary.period_days <= 14;
  const data = trendPoints(summary);
  const axis = { tick: { fill: chrome.tick, fontSize: 11 }, stroke: chrome.line };
  const r = summary.retention;
  return (
    <Section
      title="Usage trend"
      action={
        <Typography variant="caption" color="text.secondary">
          {daily ? "per day" : "per week"} · {r.new} new · {r.returning} returning · {r.churned} not back
        </Typography>
      }
    >
      {data.length === 0 ? (
        <Empty>No activity in this period.</Empty>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={data}>
            <CartesianGrid stroke={chrome.line} vertical={false} />
            <XAxis dataKey="label" {...axis} />
            <YAxis yAxisId="actions" {...axis} width={44} />
            <YAxis yAxisId="users" orientation="right" allowDecimals={false} {...axis} width={32} />
            <ChartTooltip />
            <Legend />
            <Bar yAxisId="actions" dataKey="actions" name="Actions" fill={seriesColor(CHART_SERIES_1, mode)} maxBarSize={38} />
            <Line yAxisId="users" type="monotone" dataKey="users" name="Active users" stroke={seriesColor(CHART_ENTITY_SERIES[0], mode)} strokeWidth={2} />
            {!daily && <Line yAxisId="users" type="monotone" dataKey="newUsers" name="New users" stroke={seriesColor(CHART_ENTITY_SERIES[2], mode)} strokeWidth={2} />}
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Section>
  );
}

/** A person's row; opening it loads their own actions, a page at a time. */
function UserRow({ user, days }: { user: ActivityUser; days: number }) {
  const [open, setOpen] = useState(false);
  const [paging, setPaging] = useState({ days, page: 1 });
  // A new period starts this person's list from its first page.
  if (paging.days !== days) setPaging({ days, page: 1 });
  const page = paging.days === days ? paging.page : 1;
  const logs = useUserActivity(user.user_sub, sinceDate(days), page, open);
  const name = user.user_name || user.user_email || "Unknown user";

  return (
    <Paper variant="outlined" sx={{ mb: 1, overflow: "hidden" }}>
      <Box
        component="button"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        sx={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 2,
          py: 1.25,
          border: 0,
          bgcolor: "transparent",
          color: "inherit",
          font: "inherit",
          textAlign: "left",
          cursor: "pointer",
          "&:hover": { bgcolor: "action.hover" },
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {name}
          </Typography>
          {user.user_email && user.user_name && (
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              {user.user_email}
            </Typography>
          )}
        </Box>
        <Chip size="small" label={`${user.request_count.toLocaleString()} actions`} />
        <Chip size="small" variant="outlined" icon={<Clock size={14} />} label={formatDuration(user.active_seconds)} />
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 110, textAlign: "right", display: { xs: "none", sm: "block" } }}>
          {formatDateTime(user.last_active)}
        </Typography>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </Box>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ borderTop: 1, borderColor: "divider" }}>
          {logs.isError && !logs.data ? (
            <Typography variant="body2" color="error.main" sx={{ p: 2, textAlign: "center" }}>
              Couldn't load this person's activity. {isacErrorMessage(logs.error)}
            </Typography>
          ) : !logs.data ? (
            <Box sx={{ p: 2, textAlign: "center" }}>
              <CircularProgress size={20} />
            </Box>
          ) : logs.data.items.length === 0 && !logs.isError ? (
            <Empty>No activity in this period.</Empty>
          ) : (
            <Table size="small" aria-label={`${name}'s activity`} sx={{ opacity: logs.isPlaceholderData ? 0.6 : 1 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Feature</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell align="right">When</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {logs.data.items.map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell>{featureLabel(r.route_tag)}</TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" label={actionLabel(r.action)} />
                    </TableCell>
                    <TableCell align="right">{formatDateTime(r.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {logs.isError && logs.data && (
            <Box sx={{ p: 1 }}>
              <StaleNotice retrying={logs.isFetching} onRetry={() => void logs.refetch()}>
                Couldn't refresh this person's activity, so this may be out of date. {isacErrorMessage(logs.error)}
              </StaleNotice>
            </Box>
          )}
          {logs.data && logs.data.pages > 1 && (
            <Box sx={{ display: "flex", gap: 2, justifyContent: "center", alignItems: "center", py: 1 }}>
              <Button size="small" disabled={page <= 1 || logs.isPlaceholderData} onClick={() => setPaging({ days, page: page - 1 })}>
                Previous
              </Button>
              <Typography variant="caption" color="text.secondary">
                Page {page} of {logs.data.pages}
              </Typography>
              <Button size="small" disabled={page >= logs.data.pages || logs.isPlaceholderData} onClick={() => setPaging({ days, page: page + 1 })}>
                Next
              </Button>
            </Box>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
}
