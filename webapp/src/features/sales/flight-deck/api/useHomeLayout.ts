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

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet, authedPut, HttpError } from "@api/http";
import { httpRetry } from "@api/errors";
import { useAccessToken } from "@hooks/useAccessToken";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { DEFAULT_HOME_LAYOUT, layoutPayload, readLayout, type HomeLayout } from "../layout/homeLayout";
import { ROOT } from "./flightDeckClient";
import { useFlightDeckBasis } from "./useFlightDeckHome";

export interface PublishedHomeLayout {
  layout: HomeLayout;
  publishedBy: string | null;
  publishedAt: string | null;
}

/** The Home layout an admin published, made safe to draw, or the default when none was published. */
export function useHomeLayout() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<PublishedHomeLayout>({
    queryKey: [ROOT, userSub, "home-layout"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      try {
        const answer = await authedGet<{ layout?: unknown; publishedBy?: string; publishedAt?: string }>(flightDeckServiceUrls.homeLayout(), token);
        if (!answer) return { layout: DEFAULT_HOME_LAYOUT, publishedBy: null, publishedAt: null };
        return { layout: readLayout(answer.layout), publishedBy: answer.publishedBy ?? null, publishedAt: answer.publishedAt ?? null };
      } catch (error) {
        // Nothing published yet is not a failure: the default layout is the answer.
        if (error instanceof HttpError && error.status === 404) return { layout: DEFAULT_HOME_LAYOUT, publishedBy: null, publishedAt: null };
        throw error;
      }
    },
    staleTime: 60 * 1000,
    retry: httpRetry,
  });
}

/** Publishes a layout for everyone, replacing the one before it. Admins only; the backend refuses anyone else. */
export function usePublishHomeLayout() {
  const getAccessToken = useAccessToken();
  const { userSub } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useMutation<void, Error, HomeLayout>({
    retry: false,
    mutationFn: async (layout) => {
      const token = await getAccessToken();
      await authedPut(flightDeckServiceUrls.publishHomeLayout(), token, layoutPayload(layout));
    },
    // "all": Home is not open while an admin publishes, and the app never re-reads a list when its screen opens again.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "home-layout"], refetchType: "all" }),
  });
}
