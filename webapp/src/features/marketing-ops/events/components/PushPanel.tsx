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

// An approved list on its way to Salesforce: sending, done, or what went wrong.
//
// The push runs on the server once the list is approved — every lead found or created,
// then added to the event's campaign (or its membership updated). This shows how it
// went, and offers Retry when some leads failed or Salesforce couldn't be reached.
// Retry is safe: what is already in Salesforce is found, not added twice. A list approved
// before the push existed was never sent: it says so and offers to send it.

import { useState } from "react";
import { Alert, Box, Button, CircularProgress, LinearProgress, Stack, Typography } from "@wso2/oxygen-ui";
import { CheckCircle2, Download, RefreshCwIcon } from "@wso2/oxygen-ui-icons-react";
import { useDownloadFailedLeads, usePushResult, useRetryPush } from "../../api/useEvents";
import { describeEventsError } from "../lib/serverError";
import { FAILED_SHOWN, nothingWentIn, plural, pushSteps, pushSummary } from "../lib/push";
import type { PushProgress } from "../eventsTypes";
import { quietBtn } from "./eventsStyles";

export default function PushPanel({
  id,
  approved,
  admin = false,
  eventName = "",
}: {
  id: string;
  /** For the downloaded file's name. */
  eventName?: string;
  /** The list is approved and not yet fully pushed, so it can be sent (again). */
  approved: boolean;
  /** The admin's view (review routes) rather than the list owner's. */
  admin?: boolean;
}) {
  const push = usePushResult(id, { admin });
  const retry = useRetryPush(admin);
  const download = useDownloadFailedLeads(admin);
  const [showAll, setShowAll] = useState(false);
  const r = push.data;

  if (push.isError) {
    return (
      <Alert severity="error" sx={{ mt: 2, fontSize: 13 }}>
        Couldn't load how the push to Salesforce went. {describeEventsError(push.error)}
      </Alert>
    );
  }
  if (!r) return null;
  // An imported list from before the push existed: nothing to say. While a cached
  // answer is being refreshed (the list was just approved), wait for the fresh one.
  if (!r.status && (!approved || push.isFetching)) return null;

  const retryButton = (
    <Button
      size="small"
      sx={quietBtn}
      disabled={retry.isPending}
      startIcon={retry.isPending ? <CircularProgress size={14} /> : <RefreshCwIcon size={15} />}
      onClick={() => retry.mutate(id)}
    >
      Retry
    </Button>
  );
  // The refused leads as a file, with the reason for each — to collect what's missing
  // separately and send them again in a new list.
  const actions = (
    <Stack direction="row" spacing={0.5}>
      {r && r.failed.length > 0 && (
        <Button
          size="small"
          sx={quietBtn}
          disabled={download.isPending}
          startIcon={download.isPending ? <CircularProgress size={14} /> : <Download size={15} />}
          onClick={() =>
            download.mutate({ id, filename: `${eventName || "event"} - not in Salesforce.csv` })
          }
        >
          Download
        </Button>
      )}
      {retryButton}
    </Stack>
  );

  if (!r.status) {
    return (
      <Box sx={{ mt: 2 }}>
        <Alert
          severity="info"
          sx={{ fontSize: 13 }}
          action={
            <Button
              size="small"
              sx={quietBtn}
              disabled={retry.isPending}
              startIcon={retry.isPending ? <CircularProgress size={14} /> : undefined}
              onClick={() => retry.mutate(id)}
            >
              Send to Salesforce
            </Button>
          }
        >
          <b>Not sent to Salesforce.</b> This list was approved before lists went to
          Salesforce on their own.
        </Alert>
        {retry.isError && (
          <Alert severity="error" sx={{ fontSize: 12.5, mt: 1 }}>
            {describeEventsError(retry.error)}
          </Alert>
        )}
      </Box>
    );
  }

  if (r.status === "pushing") return <Pushing progress={r.summary.progress} />;

  const failedCount = r.summary.failed ?? r.failed.length;
  const ownerNote =
    r.summary.owner_found === false && (r.summary.leads_created ?? 0) > 0
      ? " The Lead Owner isn't a Salesforce user, so new leads kept Salesforce's default owner."
      : "";

  return (
    <Box sx={{ mt: 2 }}>
      {r.status === "pushed" && (
        <Alert severity="success" sx={{ fontSize: 13 }}>
          <b>In Salesforce.</b> {pushSummary(r.summary)}
          {ownerNote}
        </Alert>
      )}
      {r.status === "partial" &&
        (nothingWentIn(r.summary) ? (
          <Alert severity="warning" sx={{ fontSize: 13 }} action={actions}>
            <b>None of the {plural(failedCount, "lead")} went into Salesforce.</b> Nothing was
            written; the reason for each is below.
          </Alert>
        ) : (
          <Alert severity="warning" sx={{ fontSize: 13 }} action={actions}>
            <b>{plural(failedCount, "lead")} didn't go into Salesforce.</b> {pushSummary(r.summary)}
            {ownerNote}
          </Alert>
        ))}
      {r.status === "failed" && (
        <Alert severity="error" sx={{ fontSize: 13 }} action={retryButton}>
          <b>The list couldn't be sent to Salesforce.</b> {r.error}
        </Alert>
      )}
      {download.isError && (
        <Alert severity="error" sx={{ fontSize: 12.5, mt: 1 }}>
          Couldn't download the leads. {describeEventsError(download.error)}
        </Alert>
      )}
      {retry.isError && (
        <Alert severity="error" sx={{ fontSize: 12.5, mt: 1 }}>
          {describeEventsError(retry.error)}
        </Alert>
      )}
      {r.failed.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Box component="ul" aria-label="Leads that failed" sx={{ m: 0, pl: 2.5 }}>
            {(showAll ? r.failed : r.failed.slice(0, FAILED_SHOWN)).map((f) => (
              <Typography component="li" key={f.email} sx={{ fontSize: 12.5, mb: 0.25 }}>
                <b>{f.tab}</b> · row {f.row_number} · {f.email} — {f.error}
              </Typography>
            ))}
          </Box>
          {/* The server sends at most a couple of hundred; Download has every one. */}
          {showAll && failedCount > r.failed.length && (
            <Typography sx={{ fontSize: 12.5, color: "text.secondary", pl: 2.5 }}>
              …and {failedCount - r.failed.length} more. Download has every one.
            </Typography>
          )}
          {r.failed.length > FAILED_SHOWN && (
            <Button
              size="small"
              sx={{ ...quietBtn, fontSize: 12, ml: 1.5, mt: 0.25 }}
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Show fewer" : `Show all ${failedCount}`}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}

/** A push under way: each step, the batch it's on and how far overall. The page asks
 *  the server every few seconds. The push runs on the server, so leaving the page,
 *  reloading or closing it doesn't stop it. */
function Pushing({ progress }: { progress?: PushProgress }) {
  const { steps, percent } = pushSteps(progress);
  const leads = progress?.leads;
  const current = steps.find((s) => s.state === "current");
  return (
    <Box sx={{ mt: 2, p: 1.75, border: 1, borderColor: "divider", borderRadius: 1.5, maxWidth: 560 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }} role="status" aria-live="polite">
        <CircularProgress size={16} />
        <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
          Sending {leads ? plural(leads, "lead") : "the leads"} to Salesforce…
          {percent !== null && ` ${percent}%`}
          {/* The step under way and its batch, for screen readers: the list below shows
              them, but outside this live region a new batch wouldn't be announced. */}
          {current && (
            <Box component="span" sx={visuallyHidden}>
              {` ${current.label}${current.detail ? `, ${current.detail}` : ""}.`}
            </Box>
          )}
        </Typography>
      </Stack>
      <LinearProgress
        variant={percent === null ? "indeterminate" : "determinate"}
        value={percent ?? undefined}
        aria-label="Sent to Salesforce so far"
        sx={{ mt: 1.25, mb: 1.5, height: 6, borderRadius: 3 }}
      />
      <Box component="ol" aria-label="Steps" sx={{ m: 0, p: 0, listStyle: "none" }}>
        {steps.map((step) => (
          <Stack
            component="li"
            key={step.label}
            direction="row"
            spacing={1}
            aria-current={step.state === "current" ? "step" : undefined}
            sx={{ alignItems: "center", py: 0.35 }}
          >
            <Box sx={{ width: 16, display: "flex", justifyContent: "center", flexShrink: 0, color: "success.main" }}>
              {step.state === "done" ? (
                <CheckCircle2 size={15} />
              ) : step.state === "current" ? (
                <CircularProgress size={12} />
              ) : (
                <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "action.disabled" }} />
              )}
            </Box>
            <Typography
              sx={{
                fontSize: 13,
                fontWeight: step.state === "current" ? 700 : 400,
                color: step.state === "todo" ? "text.disabled" : "text.primary",
              }}
            >
              {step.label}
              {step.detail && (
                <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}>
                  {" "}
                  · {step.detail}
                </Box>
              )}
            </Typography>
          </Stack>
        ))}
      </Box>
      <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 1.25 }}>
        This carries on in Salesforce even if you leave or close this page. Come back to this
        list to see how it went.
      </Typography>
    </Box>
  );
}

/** Read by screen readers, not shown. */
const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  p: 0,
  m: -1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;
