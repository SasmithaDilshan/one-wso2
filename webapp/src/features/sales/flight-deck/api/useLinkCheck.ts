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

import { useQuery } from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { ROOT } from "./flightDeckClient";
import { useFlightDeckBasis } from "./useFlightDeckHome";

/** The addresses the backend knows can't be shown in a frame. When it can't be read, none: the link check still runs. */
export function useBlockedFrames() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<string[]>({
    queryKey: [ROOT, userSub, "blocked-frames"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      const info = await authedGet<{ blockedIframeUrls?: unknown }>(flightDeckServiceUrls.appInfo(), token);
      return Array.isArray(info?.blockedIframeUrls) ? info.blockedIframeUrls.filter((u): u is string => typeof u === "string") : [];
    },
    staleTime: 60 * 60 * 1000,
    retry: httpRetry,
  });
}

export interface LinkCheck {
  status: "SUCCESS" | "RESTRICTED" | "BROKEN";
  reason?: string;
}

/** The backend's check of one address (null to skip it): SUCCESS, or RESTRICTED (the site refuses frames) or BROKEN. */
export function useLinkCheck(link: string | null) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<LinkCheck>({
    queryKey: [ROOT, userSub, "link-check", link],
    enabled: ready && link !== null,
    queryFn: async () => {
      const token = await getAccessToken();
      const answer = await authedGet<Partial<LinkCheck>>(flightDeckServiceUrls.verifyPreview(link as string), token);
      const status = answer?.status === "SUCCESS" || answer?.status === "RESTRICTED" ? answer.status : "BROKEN";
      return { status, reason: typeof answer?.reason === "string" ? answer.reason : undefined };
    },
    staleTime: 5 * 60 * 1000,
    // A site that is down is told once; asking again straight away would only make the person wait.
    retry: false,
  });
}
