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

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authedPost } from "@api/http";
import { useAccessToken } from "@hooks/useAccessToken";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { eventBody, refreshInsights } from "./analyticsEvents";
import { ROOT } from "./flightDeckClient";
import type { ContentSurface } from "./useFlightDeckHome";
import { useFlightDeckBasis } from "./useFlightDeckHome";
import type { FlightDeckContent } from "./flightDeckTypes";
import type { ViewReport } from "../util/viewTracker";

/** Sends what the viewer found out about a view to the activity log. Never interrupts anyone. `surface` is the screen it was opened from, kept beside the source and never in place of it. */
export function useReportView() {
  const getAccessToken = useAccessToken();
  const { userSub, ready } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useCallback(
    (item: FlightDeckContent, report: ViewReport, surface?: ContentSurface) => {
      if (!ready) return;
      void (async () => {
        try {
          const token = await getAccessToken();
          await authedPost(
            flightDeckServiceUrls.events(),
            token,
            eventBody("VIEW", item.contentId, {
              title: item.description,
              contentType: item.contentType,
              contentSubtype: item.contentSubtype,
              activeDwellSeconds: report.seconds,
              verifiedView: report.verified,
              source: report.source,
              ...(surface ? { surface } : {}),
            }),
          );
          if (report.verified) await queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "recent"] });
          refreshInsights(queryClient, userSub);
        } catch {
          // Counting a view is never worth interrupting someone for.
        }
      })();
    },
    [getAccessToken, queryClient, userSub, ready],
  );
}

/** Records that "Open in New Window" was used; `early` is whether it came within 10 seconds of a content showing. */
export function useReportEngagement() {
  const getAccessToken = useAccessToken();
  const { userSub, ready } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useCallback(
    (item: FlightDeckContent, early: boolean, surface?: ContentSurface) => {
      if (!ready) return;
      void (async () => {
        try {
          const token = await getAccessToken();
          await authedPost(
            flightDeckServiceUrls.events(),
            token,
            eventBody("ENGAGEMENT", item.contentId, {
              title: item.description,
              source: early ? "card_preview_open_in_new_tab" : "modal_open_in_new_tab",
              contentType: item.contentType || "unknown",
              contentSubtype: item.contentSubtype || "generic",
              verifiedView: true,
              ...(surface ? { surface } : {}),
            }),
          );
          refreshInsights(queryClient, userSub);
        } catch {
          // Counting is never worth interrupting someone for.
        }
      })();
    },
    [getAccessToken, queryClient, userSub, ready],
  );
}
