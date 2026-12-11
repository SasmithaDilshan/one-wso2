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

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authedGet, authedPut } from "@api/http";
import { useAccessToken } from "@hooks/useAccessToken";
import { amplifyServiceUrls } from "@config/apiConfig";
import { amplifyRetry } from "../util/amplifyError";
import type { MentionConsent, MentionSuggestion } from "./amplifyTypes";
import { amplifyKey, useAmplifyQueryBasis } from "./useAmplifyData";

const MENTION_CONSENT = "mention-consent";

/** The caller's tagging decision (GET /me/mention-consent). Off until they turn it on. */
export function useMentionConsent() {
  const { getAccessToken, userSub, ready } = useAmplifyQueryBasis();
  return useQuery<MentionConsent>({
    queryKey: amplifyKey(MENTION_CONSENT, userSub),
    enabled: ready,
    queryFn: async () => authedGet<MentionConsent>(amplifyServiceUrls.mentionConsent, await getAccessToken()),
    staleTime: 60 * 1000,
    retry: amplifyRetry,
  });
}

/** PUT /me/mention-consent with the version read; the answer replaces the cached decision. */
export function useSetMentionConsent() {
  const getAccessToken = useAccessToken();
  const qc = useQueryClient();
  const { userSub: sub } = useAmplifyQueryBasis();
  return useMutation<MentionConsent | null, Error, { allowed: boolean; version: number }>({
    mutationFn: async (body) => authedPut<MentionConsent>(amplifyServiceUrls.mentionConsent, await getAccessToken(), body),
    onSuccess: (saved) => {
      if (saved) qc.setQueryData(amplifyKey(MENTION_CONSENT, sub), saved);
    },
    onError: () => qc.invalidateQueries({ queryKey: amplifyKey(MENTION_CONSENT, sub) }),
  });
}

/** `value`, settled for `ms` (the typeahead waits for a pause in typing). */
export function useDebounced<T>(value: T, ms = 200): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** Who the caller can tag for `query` (GET /mentions?q=); off while there is no query. */
export function useMentionSuggestions(query: string | null) {
  const { getAccessToken, userSub, ready } = useAmplifyQueryBasis();
  const q = (query ?? "").trim();
  return useQuery<MentionSuggestion[]>({
    queryKey: amplifyKey("mentions", userSub, q),
    enabled: ready && query !== null && q.length >= 1 && q.length <= 50,
    queryFn: async () => {
      const url = `${amplifyServiceUrls.mentions}?q=${encodeURIComponent(q)}`;
      const body = await authedGet<{ items: MentionSuggestion[] }>(url, await getAccessToken());
      return body?.items ?? [];
    },
    staleTime: 30 * 1000,
    retry: amplifyRetry,
  });
}
