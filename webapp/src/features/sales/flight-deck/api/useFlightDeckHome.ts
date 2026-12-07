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
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { useAsgardeo } from "@asgardeo/react";
import { authedDelete, authedGet, authedPost } from "@api/http";
import { httpRetry } from "@api/errors";
import { useAccessToken } from "@hooks/useAccessToken";
import { useAsgardeoSub } from "@hooks/useAsgardeoSub";
import { isSmartSearchBackendConfigured, flightDeckServiceUrls } from "@config/apiConfig";
import { usableContents } from "../util/contentLook";
import { eventBody, refreshInsights } from "./analyticsEvents";
import { ROOT, listOf } from "./flightDeckClient";
import type { FlightDeckContent, FlightDeckTestimonial } from "./flightDeckTypes";

interface BoardPage {
  items: FlightDeckContent[];
  hasMore: boolean;
}

/** Who is asking and whether Home can ask at all. Every key carries the account, so one person's data never reaches the next. */
export function useFlightDeckBasis() {
  const { isSignedIn } = useAsgardeo();
  const getAccessToken = useAccessToken();
  const { state: subState, retry: retryIdentity } = useAsgardeoSub();
  const userSub = subState.status === "ready" ? subState.sub : undefined;
  const configured = isSmartSearchBackendConfigured();
  return { getAccessToken, userSub, retryIdentity, subState, configured, ready: isSignedIn && configured && Boolean(userSub) };
}

export type FeedTab = "new" | "trending" | "you";

const FEED_URL: Record<FeedTab, () => string> = {
  new: flightDeckServiceUrls.whatsNew,
  trending: flightDeckServiceUrls.trending,
  you: flightDeckServiceUrls.forYou,
};

export function useFeed(tab: FeedTab, enabled: boolean) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckContent[]>({
    queryKey: [ROOT, userSub, "feed", tab],
    enabled: ready && enabled,
    queryFn: async () => {
      const token = await getAccessToken();
      return usableContents(await authedGet<FlightDeckContent[]>(FEED_URL[tab](), token));
    },
    staleTime: 60 * 1000,
    retry: httpRetry,
  });
}

export const RECENT_VIEWS_LIMIT = 3;

/** The items this person last opened and verified viewing, newest first, from Flight Deck's activity log. */
export function useRecentlyViewed() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckContent[]>({
    queryKey: [ROOT, userSub, "recent"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      return usableContents(await authedGet<FlightDeckContent[]>(flightDeckServiceUrls.recentlyViewed(RECENT_VIEWS_LIMIT), token)).slice(0, RECENT_VIEWS_LIMIT);
    },
    staleTime: 30 * 1000,
    retry: httpRetry,
  });
}

/** How many must-reads the card on Home lists: it fits as many rows as Recently viewed has thumbnails. */
export const MUST_READS_CARD_LIMIT = 3;

export function useMustReadsCard() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckContent[]>({
    queryKey: [ROOT, userSub, "must-reads", "card"],
    enabled: ready,
    // The app doesn't re-read on mount by default; another admin's change should show once this has gone stale.
    refetchOnMount: true,
    queryFn: async () => {
      const token = await getAccessToken();
      return usableContents(await authedGet<FlightDeckContent[]>(flightDeckServiceUrls.mustReads(MUST_READS_CARD_LIMIT, 0), token)).slice(0, MUST_READS_CARD_LIMIT);
    },
    staleTime: 30 * 1000,
    retry: httpRetry,
  });
}

/** How many must-reads the page behind "View all" shows at a time: three rows of its three columns. */
export const MUST_READS_PAGE_SIZE = 9;

export function useMustReadsPage() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useInfiniteQuery({
    queryKey: [ROOT, userSub, "must-reads", "page"],
    enabled: ready,
    refetchOnMount: true,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<BoardPage> => {
      const token = await getAccessToken();
      // One more than a page, to know whether there is another.
      const raw = listOf<FlightDeckContent>(await authedGet<FlightDeckContent[]>(flightDeckServiceUrls.mustReads(MUST_READS_PAGE_SIZE + 1, pageParam), token));
      return { items: usableContents(raw.slice(0, MUST_READS_PAGE_SIZE)), hasMore: raw.length > MUST_READS_PAGE_SIZE };
    },
    getNextPageParam: (last, _all, lastParam) => (last.hasMore ? lastParam + MUST_READS_PAGE_SIZE : undefined),
    staleTime: 30 * 1000,
    retry: httpRetry,
  });
}

export type BoardPanel = "essentials" | "pinned";

export const BOARD_PAGE_SIZE = 6;

export function useBoardSection(panel: BoardPanel, enabled: boolean) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useInfiniteQuery({
    queryKey: [ROOT, userSub, "board", panel],
    enabled: ready && enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<BoardPage> => {
      const token = await getAccessToken();
      // One more than a page, to know whether there is another.
      const url = (panel === "pinned" ? flightDeckServiceUrls.boardPinned : flightDeckServiceUrls.boardEssentials)(BOARD_PAGE_SIZE + 1, pageParam);
      const raw = listOf<FlightDeckContent>(await authedGet<FlightDeckContent[]>(url, token));
      return { items: usableContents(raw.slice(0, BOARD_PAGE_SIZE)), hasMore: raw.length > BOARD_PAGE_SIZE };
    },
    getNextPageParam: (last, _all, lastParam) => (last.hasMore ? lastParam + BOARD_PAGE_SIZE : undefined),
    staleTime: 30 * 1000,
    retry: httpRetry,
  });
}

export const RELATED_LIMIT = 3;

/** The other items in the same section as `item`. Only real sections: the backend's own lists (ids below 0 other than Essentials) aren't sections. */
export function useRelatedContents(item: FlightDeckContent | null) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  const sectionId = item?.sectionId ?? null;
  const real = sectionId !== null && (sectionId > 0 || sectionId === -4);
  return useQuery<FlightDeckContent[]>({
    queryKey: [ROOT, userSub, "section", sectionId],
    enabled: ready && real,
    queryFn: async () => {
      const token = await getAccessToken();
      // One more than needed, so the item itself can be dropped and still leave a full list.
      return usableContents(await authedGet<FlightDeckContent[]>(flightDeckServiceUrls.sectionContents(sectionId as number, RELATED_LIMIT + 8), token));
    },
    staleTime: 60 * 1000,
    retry: httpRetry,
  });
}

export function useTestimonials() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckTestimonial[]>({
    queryKey: [ROOT, userSub, "testimonials"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      const list = await authedGet<FlightDeckTestimonial[]>(flightDeckServiceUrls.testimonials(), token);
      return listOf<FlightDeckTestimonial>(list).filter((t) => t && typeof t.id === "number" && typeof t.name === "string" && t.name.trim() !== "");
    },
    staleTime: 5 * 60 * 1000,
    retry: httpRetry,
  });
}

const PINNED_PAGE_SIZE = 200;
/** A stop, in case the backend never answers short: 10,000 pins. */
const PINNED_MAX_PAGES = 50;

export function usePinnedIds() {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<number[]>({
    queryKey: [ROOT, userSub, "pinned"],
    enabled: ready,
    queryFn: async () => {
      const token = await getAccessToken();
      // Read page by page until one comes back short, so a person with many pins still sees every one of them as pinned.
      const ids = new Set<number>();
      for (let page = 0; page < PINNED_MAX_PAGES; page++) {
        const list = await authedGet<FlightDeckContent[]>(flightDeckServiceUrls.boardPinned(PINNED_PAGE_SIZE, page * PINNED_PAGE_SIZE), token);
        const items = Array.isArray(list) ? list : [];
        items.forEach((c) => typeof c?.contentId === "number" && ids.add(c.contentId));
        if (items.length < PINNED_PAGE_SIZE) break;
      }
      return [...ids];
    },
    staleTime: 60 * 1000,
    retry: httpRetry,
  });
}

export function usePinToggle() {
  const getAccessToken = useAccessToken();
  const { userSub } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  const key = [ROOT, userSub, "pinned"];
  return useMutation<void, Error, { contentId: number; pin: boolean }, { before: number[] | undefined }>({
    retry: false,
    mutationFn: async ({ contentId, pin }) => {
      const token = await getAccessToken();
      if (pin) await authedPost(flightDeckServiceUrls.pin(), token, { contentId });
      else await authedDelete(flightDeckServiceUrls.unpin(contentId), token);
    },
    onMutate: async ({ contentId, pin }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<number[]>(key);
      const without = (before ?? []).filter((id) => id !== contentId);
      queryClient.setQueryData<number[]>(key, pin ? [contentId, ...without] : without);
      return { before };
    },
    onError: (_error, _vars, context) => {
      queryClient.setQueryData(key, context?.before);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "board"] });
      void queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "stats"] });
      return queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

/** Every kind of cached list that can hold the same item: the Home, Library, Board, Must-reads and Related lists. */
const LIKE_LISTS = ["feed", "library-search", "recent", "section", "board", "must-reads"] as const;

/** Moves one item's like in every cached list, so the heart and the count agree wherever the item shows. */
function setLikeEverywhere(queryClient: QueryClient, userSub: string | undefined, contentId: number, liked: boolean) {
  const moved = (c: FlightDeckContent): FlightDeckContent =>
    c.contentId !== contentId || Boolean(c.status) === liked ? c : { ...c, status: liked, likesCount: Math.max(0, c.likesCount + (liked ? 1 : -1)) };
  // A list is either a plain array of items or pages of them ("Show more").
  const patch = (data: unknown): unknown => {
    if (Array.isArray(data)) return data.map((c) => (c && typeof c === "object" ? moved(c as FlightDeckContent) : c));
    if (data && typeof data === "object" && Array.isArray((data as InfiniteData<BoardPage>).pages)) {
      const paged = data as InfiniteData<BoardPage>;
      return { ...paged, pages: paged.pages.map((page) => ({ ...page, items: page.items.map(moved) })) };
    }
    return data;
  };
  for (const part of LIKE_LISTS) queryClient.setQueriesData<unknown>({ queryKey: [ROOT, userSub, part] }, patch);
}

export function useLikeToggle() {
  const getAccessToken = useAccessToken();
  const { userSub } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useMutation<void, Error, { contentId: number; liked: boolean }, { snapshot: [readonly unknown[], unknown][] }>({
    retry: false,
    mutationFn: async ({ contentId }) => {
      const token = await getAccessToken();
      await authedPost(flightDeckServiceUrls.toggleLike(contentId), token, undefined);
    },
    onMutate: async ({ contentId, liked }) => {
      await Promise.all(LIKE_LISTS.map((part) => queryClient.cancelQueries({ queryKey: [ROOT, userSub, part] })));
      const snapshot = LIKE_LISTS.flatMap((part) => queryClient.getQueriesData<unknown>({ queryKey: [ROOT, userSub, part] }));
      setLikeEverywhere(queryClient, userSub, contentId, liked);
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      context?.snapshot.forEach(([k, data]) => queryClient.setQueryData(k, data));
    },
    // Settle on what the backend holds, whatever happened, so a stale heart can't stay.
    onSettled: () => Promise.all(LIKE_LISTS.map((part) => queryClient.invalidateQueries({ queryKey: [ROOT, userSub, part] }))).then(() => undefined),
  });
}

/** Where an item was opened from, so the activity log can tell the screens apart. */
export type ContentSurface = "home" | "library" | "board" | "must_reads" | "page";

/** Tells Flight Deck the person opened an item so trending and suggestions count it. Failures are ignored. */
export function useTrackView() {
  const getAccessToken = useAccessToken();
  const { userSub, ready } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useCallback(
    (item: FlightDeckContent, surface: ContentSurface = "home") => {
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
              activeDwellSeconds: 0,
              verifiedView: true,
              source: `${surface}_open_in_new_tab`,
            }),
          );
          await queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "recent"] });
          refreshInsights(queryClient, userSub);
        } catch {
          // Counting a view is never worth interrupting someone for.
        }
      })();
    },
    [getAccessToken, queryClient, userSub, ready],
  );
}
