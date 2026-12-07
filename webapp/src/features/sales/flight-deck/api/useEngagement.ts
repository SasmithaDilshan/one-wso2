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


import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { authedDeleteJson, authedGet, authedPatch, authedPost } from "@api/http";
import { httpRetry } from "@api/errors";
import { useAccessToken } from "@hooks/useAccessToken";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { ROOT, listOf } from "./flightDeckClient";
import { useFlightDeckBasis } from "./useFlightDeckHome";
import type { FlightDeckComment, FlightDeckLiker, FlightDeckPerson } from "./flightDeckTypes";

export const COMMENT_MAX_LENGTH = 500;
/** How long the author can change or delete a comment, as the backend allows. */
export const COMMENT_EDIT_WINDOW_MS = 60 * 60 * 1000;

export function useComments(contentId: number, enabled: boolean) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckComment[]>({
    queryKey: [ROOT, userSub, "comments", contentId],
    enabled: ready && enabled,
    queryFn: async () => {
      const token = await getAccessToken();
      const list = listOf<FlightDeckComment>(await authedGet<FlightDeckComment[]>(flightDeckServiceUrls.comments(contentId), token));
      return list.filter((c) => c && typeof c.commentId === "number" && typeof c.comment === "string");
    },
    staleTime: 0,
    retry: httpRetry,
  });
}

/** Item lists show comment counts, so they are refetched whenever a comment is added, changed or removed. */
function refreshCounts(queryClient: QueryClient, userSub: string | undefined, contentId: number) {
  void queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "comments", contentId] });
  for (const part of ["feed", "board", "recent", "section", "must-reads"]) void queryClient.invalidateQueries({ queryKey: [ROOT, userSub, part] });
}

/** Adds a comment; people named in `mentionedEmails` get an email from the backend. */
export function useAddComment(contentId: number) {
  const getAccessToken = useAccessToken();
  const { userSub } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useMutation<void, Error, { comment: string; mentionedEmails: string[] }>({
    retry: false,
    mutationFn: async ({ comment, mentionedEmails }) => {
      const token = await getAccessToken();
      await authedPost(flightDeckServiceUrls.postComment(), token, { contentId, comment, mentionedEmails });
    },
    onSettled: () => refreshCounts(queryClient, userSub, contentId),
  });
}

export function useEditComment(contentId: number) {
  const getAccessToken = useAccessToken();
  const { userSub } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useMutation<void, Error, { commentId: number; comment: string }>({
    retry: false,
    mutationFn: async ({ commentId, comment }) => {
      const token = await getAccessToken();
      await authedPatch(flightDeckServiceUrls.comment(commentId), token, { commentId, contentId, comment });
    },
    onSettled: () => refreshCounts(queryClient, userSub, contentId),
  });
}

/** Removes a comment. The backend wants the comment's id and text in the body. */
export function useDeleteComment(contentId: number) {
  const getAccessToken = useAccessToken();
  const { userSub } = useFlightDeckBasis();
  const queryClient = useQueryClient();
  return useMutation<void, Error, { commentId: number; comment: string }>({
    retry: false,
    mutationFn: async ({ commentId, comment }) => {
      const token = await getAccessToken();
      await authedDeleteJson(flightDeckServiceUrls.comment(commentId), token, { commentId, contentId, comment });
    },
    onSettled: () => refreshCounts(queryClient, userSub, contentId),
  });
}

export function useLikers(contentId: number, enabled: boolean) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  return useQuery<FlightDeckLiker[]>({
    queryKey: [ROOT, userSub, "likers", contentId],
    enabled: ready && enabled,
    queryFn: async () => {
      const token = await getAccessToken();
      const list = listOf<FlightDeckLiker>(await authedGet<FlightDeckLiker[]>(flightDeckServiceUrls.likers(contentId), token));
      return list.filter((l) => l && typeof l.email === "string");
    },
    staleTime: 0,
    retry: httpRetry,
  });
}

/** Colleagues whose name matches the search text, for @mentions. Two letters at least. */
export function useEmployeeSearch(term: string) {
  const { getAccessToken, userSub, ready } = useFlightDeckBasis();
  const query = term.trim();
  return useQuery<FlightDeckPerson[]>({
    queryKey: [ROOT, userSub, "people", query.toLowerCase()],
    enabled: ready && query.length >= 2,
    queryFn: async () => {
      const token = await getAccessToken();
      const list = listOf<FlightDeckPerson>(await authedPost<FlightDeckPerson[]>(flightDeckServiceUrls.employeeSearch(), token, { searchQuery: query }));
      return list.filter((p) => p && typeof p.workEmail === "string" && typeof p.firstName === "string");
    },
    staleTime: 5 * 60 * 1000,
    retry: httpRetry,
  });
}
