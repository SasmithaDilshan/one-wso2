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

import { useState } from "react";
import { Grid, Skeleton } from "@wso2/oxygen-ui";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import type { InsightsFilters } from "./insightsFilters";
import { formatAverage, formatCount, formatDuration } from "./insightsMath";
import { StatCard } from "./kit";
import { useTotals } from "./useInsights";
import VisitorsDialog from "./VisitorsDialog";

export const KPI_INFO = {
  views: "Page visits: each time someone spent time on a Flight Deck page counts once, however long they stayed. Opening content is counted under Total actions.",
  visitors: "The people who spent time on at least one Flight Deck page in this period. Click to see who.",
  time: "Active time on Flight Deck pages, added up. Time while the tab is hidden, or after 5 minutes without any activity, is not counted.",
  actions: "Everything people did besides spending time on a page: opening content, searching, and opening a link in a new tab. Opening a content and then opening it in a new tab counts as 2.",
  average: "Total actions divided by visits. A visit ends after 30 minutes without any activity.",
} as const;

export default function KpiRow({ filters, showTime }: { filters: InsightsFilters; showTime: boolean }) {
  const q = useTotals(filters);
  const [open, setOpen] = useState(false);
  if (q.isPending) {
    return (
      <Grid container spacing={2} aria-label="Loading the headline numbers" role="status">
        {Array.from({ length: showTime ? 5 : 4 }, (_, i) => (
          <Grid key={i} size={{ xs: 12, sm: 6, md: showTime ? 2.4 : 3 }}><Skeleton variant="rectangular" height={104} sx={{ borderRadius: "14px" }} /></Grid>
        ))}
      </Grid>
    );
  }
  if (q.isError || !q.data) {
    return <ErrorNotice error={q.error} onRetry={() => void q.refetch()} retrying={q.isFetching}>Couldn&apos;t load the headline numbers.</ErrorNotice>;
  }
  const t = q.data;
  const md = showTime ? 2.4 : 3;
  return (
    <>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md }}><StatCard label="Total views" exportId="views" value={formatCount(t.totalViews)} hint="Page visits" info={KPI_INFO.views} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md }}>
          <StatCard label="Unique visitors" exportId="visitors" value={formatCount(t.uniqueVisitors)} hint={t.uniqueVisitors > 0 ? "See who" : "No one yet"} info={KPI_INFO.visitors} onClick={t.uniqueVisitors > 0 ? () => setOpen(true) : undefined} ariaLabel={`Unique visitors: ${t.uniqueVisitors}. See who`} />
        </Grid>
        {showTime && <Grid size={{ xs: 12, sm: 6, md }}><StatCard label="Time spent" exportId="time" value={formatDuration(t.timeSpentSeconds)} hint="On Flight Deck pages" info={KPI_INFO.time} /></Grid>}
        <Grid size={{ xs: 12, sm: 6, md }}><StatCard label="Total actions" exportId="actions" value={formatCount(t.actions)} hint="Opens, searches, links" info={KPI_INFO.actions} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md }}><StatCard label="Actions per visit" exportId="average" value={formatAverage(t.avgActionsPerVisit)} hint="Actions ÷ visits" info={KPI_INFO.average} /></Grid>
      </Grid>
      {open && <VisitorsDialog title="Unique visitors" subtitle="People who spent time on Flight Deck in this period" visitors={t.visitors} count={t.uniqueVisitors} onClose={() => setOpen(false)} />}
    </>
  );
}
