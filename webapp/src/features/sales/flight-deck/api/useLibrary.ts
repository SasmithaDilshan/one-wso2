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
import { useQuery } from "@tanstack/react-query";
import { authedGet, authedPost } from "@api/http";
import { httpRetry } from "@api/errors";
import { useAccessToken } from "@hooks/useAccessToken";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { usableContents } from "../util/contentLook";
import { ROOT, listOf } from "./flightDeckClient";
import { eventBody } from "./analyticsEvents";
import { useFlightDeckBasis } from "./useFlightDeckHome";
import type { FlightDeckContent, FlightDeckTag } from "./flightDeckTypes";

export interface LibraryQuery {
  tags: string[];
  text: string;
}

export function useTags() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckTag[]>({
    queryKey: [ROOT, userSub, "tags"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      const list = listOf<FlightDeckTag>(await authedGet<FlightDeckTag[]>(flightDeckServiceUrls.tags(), token));
      return list.filter((t) => t && typeof t.tagName === "string" && t.tagName.trim() !== "");
    },
    staleTime: 5 * 60 * 1000,
    retry: httpRetry,
  });
}

/** The Library search, as Flight Deck does it: by tag when there are tags, otherwise by the text in a title. Runs once a search is made. */
export function useLibrarySearch(search: LibraryQuery | null) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckContent[]>({
    queryKey: [ROOT, userSub, "library-search", search?.tags.join("\u0000") ?? "", search?.text ?? ""],
    enabled: ready && search !== null,
    queryFn: async () => {
      const token = await getAccessToken();
      const url = search && search.tags.length > 0 ? flightDeckServiceUrls.filterByTags(search.tags) : flightDeckServiceUrls.searchByText(search?.text ?? "");
      return usableContents(listOf<FlightDeckContent>(await authedPost<FlightDeckContent[]>(url, token, undefined)));
    },
    staleTime: 30 * 1000,
    retry: httpRetry,
  });
}

export function useTrackSearch() {
  const getAccessToken = useAccessToken();
  const { ready } = useFlightDeckBasis();
  return useCallback(
    (search: LibraryQuery) => {
      if (!ready) return;
      void (async () => {
        try {
          const token = await getAccessToken();
          await authedPost(
            flightDeckServiceUrls.events(),
            token,
            eventBody("SEARCH", null, {
              query: [search.text, ...search.tags].filter(Boolean).join(", "),
              rawText: search.text,
              tagsSelected: search.tags,
              source: "library_search",
            }),
          );
        } catch {
          // Counting a search is never worth interrupting someone for.
        }
      })();
    },
    [getAccessToken, ready],
  );
}
