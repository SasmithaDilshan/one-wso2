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
import type { FlightDeckCustomButton } from "./flightDeckTypes";

/** The buttons admins put on one content, in their order: all of them, hidden ones too (the readers filter those out). */
export function useContentButtons(contentId: number | null) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckCustomButton[]>({
    queryKey: [ROOT, userSub, "buttons", contentId],
    enabled: ready && contentId !== null,
    queryFn: async () => {
      const token = await getAccessToken();
      const raw = (await authedGet<FlightDeckCustomButton[]>(flightDeckServiceUrls.contentButtons(contentId as number), token)) ?? [];
      return (Array.isArray(raw) ? raw : [])
        .filter((b) => b && typeof b.id === "number" && typeof b.action === "string")
        .map((b) => ({ ...b, label: typeof b.label === "string" ? b.label : "", isVisible: b.isVisible !== false, order: typeof b.order === "number" ? b.order : 0 }))
        .sort((a, b) => a.order - b.order);
    },
    staleTime: 60 * 1000,
    retry: httpRetry,
  });
}
