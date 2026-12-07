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

import { useEffect, type JSX } from "react";
import { Alert, Box, Skeleton, Typography } from "@wso2/oxygen-ui";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { useBudgetPreview } from "../api/budgetApi";
import type { BudgetPreview } from "../api/engagementTypes";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { usePeopleFaces } from "../api/usePeopleFaces";
import { DelayedSkeleton } from "../components/EaSkeletons";
import { PersonAvatar } from "../components/PersonChip";
import { HowLineIsChosen } from "./BudgetHelp";
import { InformTravelTeam } from "./InformTravelTeam";
import { fmtDate } from "../model/format";
import { beforeGoLive, isTight } from "./budgetFormat";
import { GoLiveHint } from "./GoLive";
import BudgetAnswer from "./BudgetAnswer";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HELP = "How does this work?";

const nameList = (names: string[]): string => new Intl.ListFormat("en", { style: "long", type: "conjunction" }).format(names);

/** Who has to approve, in words, with the owners' faces. Before budget approval starts nothing is asked, so it is not shown. */
function Approval({ p, creates, action }: { p: BudgetPreview; creates: boolean; action: "add" | "confirm" }): JSX.Element | null {
  const faceOf = usePeopleFaces();
  const owners = (p.line?.holderEmails ?? []).map((e) => ({ email: e, ...faceOf(e) }));
  const names = nameList(owners.map((o) => o.fullName ?? o.email));
  let title: string;
  let note: string;
  if (!creates && p.approvalRequired) {
    title = "Approval is requested when the allocation is confirmed.";
    note = "";
  } else if (!p.approvalRequired) {
    title = "No approval is needed.";
    note = `The travel request is created when you ${creates && action === "add" ? "add" : "confirm"} the allocation.`;
  } else if (p.needsSpecialApproval) {
    title = "Two approvals are needed";
    note = `First ${owners.length > 0 ? names : "the budget owner"}, then a special approval because the line has nothing left. The travel request is created after both.`;
  } else if (owners.length === 0) {
    title = "Approval is needed, but no owner is set on this line yet.";
    note = "The travel request is created once the budget is approved.";
  } else {
    title = `Approval will be requested from ${names}`;
    note = "The travel request is created once the budget is approved.";
  }
  const faces = creates && p.approvalRequired ? owners.slice(0, 3) : [];
  return (
    <Box sx={{ borderTop: 1, borderColor: "divider", pt: 1.75, display: "flex", alignItems: "flex-start", gap: 1.25 }}>
      {faces.length > 0 ? (
        <Box sx={{ display: "flex", flexShrink: 0, pt: 0.25 }}>
          {faces.map((o, i) => (
            <Box key={o.email} sx={{ ml: i === 0 ? 0 : -0.75, display: "flex" }}>
              <PersonAvatar name={o.fullName ?? o.email} photo={o.photo} size={24} />
            </Box>
          ))}
        </Box>
      ) : null}
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{title}</Typography>
        {note ? <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.25 }}>{note}</Typography> : null}
      </Box>
    </Box>
  );
}

/**
 * The travel budget under "Travel Required?": the answer first (what is left and what this trip does to it), one bar, the figures, and who approves. The
 * line comes from the allocation type and cannot be changed here. `creates` is whether saving now creates a travel request (a confirmed allocation), which is
 * when the budget is decided.
 */
export default function BudgetPreviewCard({
  engagementId,
  travellerEmail,
  startDate,
  endDate,
  action = "add",
  creates = true,
  allocationTypeId,
  onBlockedChange,
}: {
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
  /** What the person can still do, as the dialog words it: add the allocation, or confirm it (a status change). */
  readonly action?: "add" | "confirm";
  /** False for a tentative allocation: no travel request, so no budget decision yet. */
  readonly creates?: boolean;
  /** The allocation type, so the Travel Team can be told when it has no budget line. */
  readonly allocationTypeId?: string;
  /** Called with true while the save must wait: the type has no budget line, or the budget is still being read (`checking` true). */
  readonly onBlockedChange?: (blocked: boolean, checking?: boolean) => void;
}): JSX.Element {
  const still = action === "confirm" ? "You can still confirm it." : "You can still add the allocation.";
  const dates = useDebouncedValue(`${startDate}|${endDate}`, 300);
  const [start, end] = dates.split("|");
  const isValidRange = (a: string, b: string) => DATE.test(a) && DATE.test(b) && b >= a;
  const preview = useBudgetPreview({ engagementId, travellerEmail, startDate: start, endDate: end }, isValidRange(start, end));
  const data = preview.data;
  const settling = dates !== `${startDate}|${endDate}`;
  // Once budget approval has started, an allocation that needs travel cannot be added while its type has no line.
  const noLine = Boolean(data && data.inScope && !data.notActive && data.noLine && !beforeGoLive(data.goLive) && creates);
  // While the budget is still being read (or the dates just changed), the save waits too: the answer decides whether it may go ahead.
  const checking = creates && isValidRange(start, end) && !preview.isError && (settling || (!data && Boolean(preview.isFetching)));
  const blocked = noLine || checking;
  useEffect(() => {
    onBlockedChange?.(blocked, checking && !noLine);
    return () => onBlockedChange?.(false);
  }, [blocked, checking, noLine, onBlockedChange]);
  const used = Boolean(data?.line && data.line.leftUsd <= 0 && !data.noLine && !data.notActive && data.inScope);
  return (
    <Box sx={{ gridColumn: "1 / -1", minWidth: 0, maxWidth: "100%", boxSizing: "border-box", overflowWrap: "anywhere", border: 1, borderColor: used ? "error.main" : "divider", borderRadius: 2, p: 2.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: 2, mb: 1.5 }}>
        <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>
          Travel Budget
        </Typography>
        {data?.inScope && !data.notActive && data.line ? (
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{data.line.name}</Typography>
        ) : null}
      </Box>
      {!isValidRange(startDate, endDate) ? (
        <Typography variant="body2" color="text.secondary">
          Choose valid dates to see the travel budget.
        </Typography>
      ) : preview.isError ? (
        <Typography variant="body2" color="text.secondary">
          {`Budget details could not be loaded. ${still}`}
        </Typography>
      ) : settling || !data ? (
        <DelayedSkeleton minHeight={196}>
          {[40, 20, 44, 44, 44].map((h, i) => (
            <Skeleton key={i} variant="text" height={h} sx={{ transform: "none", mb: i === 1 ? 1.5 : 0.5 }} />
          ))}
        </DelayedSkeleton>
      ) : data.notActive ? (
        <Typography variant="body2" color="text.secondary">
          Travel budgets are not active right now.
        </Typography>
      ) : !data.inScope ? (
        <Typography variant="body2" color="text.secondary">
          No travel budget applies to trips starting on this date.
        </Typography>
      ) : (
        <>
          <GoLiveHint goLive={data.goLive} />
          <Body p={data} still={still} creates={creates} action={action} engagementId={engagementId} allocationTypeId={allocationTypeId} />
        </>
      )}
    </Box>
  );
}

function Body({ p, still, creates, action, engagementId, allocationTypeId }: { p: BudgetPreview; still: string; creates: boolean; action: "add" | "confirm"; engagementId: string; allocationTypeId?: string }): JSX.Element {
  const docsUrl = useEngagementAccess().budgetsInfo?.docsUrl;
  // Before go-live the figures are information only: nothing is held and no owner is asked.
  const before = beforeGoLive(p.goLive);
  const startsOn = before ? fmtDate(p.goLive.effectiveFrom) : undefined;
  const help = <HowLineIsChosen docsUrl={docsUrl} startsOn={startsOn} label={HELP} />;
  const fig = p.line;
  if (p.noLine || !fig)
    return (
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1.5 }}>
        {before ? (
          <Alert severity="info">The allocation type has no budget line yet. Set one before budget approval starts.</Alert>
        ) : creates && action === "add" ? (
          <>
            <Alert severity="warning">This allocation type has no budget line yet, so an allocation that needs travel cannot be added.</Alert>
            {allocationTypeId ? <InformTravelTeam key={allocationTypeId} allocationTypeId={allocationTypeId} engagementId={engagementId} /> : null}
          </>
        ) : (
          <>
            <Alert severity="warning">This allocation type has no budget line yet, so this allocation cannot be confirmed until one is set.</Alert>
            {allocationTypeId ? <InformTravelTeam key={allocationTypeId} allocationTypeId={allocationTypeId} engagementId={engagementId} /> : null}
          </>
        )}
        <Box>{help}</Box>
      </Box>
    );
  const trip = p.typicalCost?.usd;
  const tight = isTight(fig.leftUsd, trip);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 2 }}>
      <BudgetAnswer budgetUsd={fig.budgetUsd} spentUsd={fig.spentUsd} upcomingUsd={fig.upcomingUsd} leftUsd={fig.leftUsd} tripUsd={trip} />
      {before ? null : <Approval p={p} creates={creates} action={action} />}
      <Box sx={{ fontSize: 12, color: "text.secondary", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: 2 }}>
        <span>{creates && tight ? `Trip cost is an estimate from past trips. ${still}` : "Trip cost is an estimate from past trips."}</span>
        {help}
      </Box>
    </Box>
  );
}
