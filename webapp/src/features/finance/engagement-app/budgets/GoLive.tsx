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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import type { JSX } from "react";
import { Link as RouterLink } from "react-router";
import { Alert, Box, Button, Skeleton, Typography } from "@wso2/oxygen-ui";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { useBudgetReadiness } from "../api/budgetApi";
import type { GoLive as GoLiveInfo, ReadinessCheck } from "../api/engagementTypes";
import { Failed } from "../components/ListCard";
import { engagementPaths } from "../engagementPaths";
import { fmtDate } from "../model/format";
import { beforeGoLive, gapText, goLiveText } from "./budgetFormat";

/** One calm hint wherever budgets appear, until budget approval starts. It disappears by itself after that, and shows nothing when budgets are not active. */
export function GoLiveHint({ goLive, notActive = false }: { readonly goLive?: GoLiveInfo; readonly notActive?: boolean }): JSX.Element | null {
  if (notActive || !beforeGoLive(goLive)) return null;
  return (
    <Alert severity="info" sx={{ mb: 1.5 }}>
      {goLiveText(goLive)}
    </Alert>
  );
}

/** The hint for the Settings budget sections and the Travel Budgets page: when approval starts, from what /user-info says. */
export function ServerGoLiveHint(): JSX.Element | null {
  const { budgetsInfo } = useEngagementAccess();
  return <GoLiveHint goLive={budgetsInfo ? { effectiveFrom: budgetsInfo.effectiveFrom, enforcing: budgetsInfo.enforcing } : undefined} />;
}

const FIX: Readonly<Record<string, { to: string; label: string }>> = {
  budget_year: { to: engagementPaths.settings("travel-budgets"), label: "Budget Lines" },
  types_without_line: { to: engagementPaths.settings("allocation-types", { budgetLine: "NONE" }), label: "Allocation Types" },
  lines_without_owner: { to: engagementPaths.settings("travel-budgets", { owner: "MISSING" }), label: "Budget Lines" },
  leadership_empty: { to: engagementPaths.settings("travel-budgets", undefined, "special-approvers"), label: "Special Approvers" },
};

function Gap({ check }: { readonly check: ReadinessCheck }): JSX.Element {
  const fix = FIX[check.code];
  return (
    <Box component="li" sx={{ mb: 0.5 }}>
      <Typography component="span" variant="body2">
        {gapText(check)}
      </Typography>
      {fix ? (
        <Button component={RouterLink} to={fix.to} size="small" sx={{ ml: 1, p: 0, minWidth: 0 }}>
          {`Open ${fix.label}`}
        </Button>
      ) : null}
    </Box>
  );
}

/**
 * Go-Live Readiness for super admins of both apps: what is still missing before budget approval starts, each with where it is fixed. All clear says so.
 * After go-live it shows only while something is outstanding. While it loads it keeps its height, and a failed read says so with a retry.
 */
export function GoLiveReadiness(): JSX.Element | null {
  const q = useBudgetReadiness();
  if (q.isPending) return <Skeleton variant="rounded" height={64} sx={{ mb: 1.5 }} aria-label="Loading go-live readiness" />;
  if (q.isError) return <Failed what="the go-live readiness" error={q.error} onRetry={() => void q.refetch()} retrying={q.isFetching} />;
  const r = q.data;
  if (!r.installed) return null;
  const gaps = r.checks.filter((c) => !c.ok);
  const before = beforeGoLive(r.goLive);
  if (gaps.length === 0 && !before) return null;
  return (
    <Alert severity={gaps.length ? "warning" : "success"} sx={{ mb: 1.5 }} role="region" aria-label="Go-Live Readiness">
      <Typography sx={{ fontWeight: 600, fontSize: 14 }}>Go-Live Readiness</Typography>
      {gaps.length ? (
        <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
          {gaps.map((c) => (
            <Gap key={c.code} check={c} />
          ))}
        </Box>
      ) : (
        <Typography variant="body2">{`Everything is ready for ${fmtDate(r.goLive.effectiveFrom)}.`}</Typography>
      )}
    </Alert>
  );
}
