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
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { engagementServiceUrls } from "@config/apiConfig";
import { foldIdentityError } from "@hooks/useAsgardeoSub";
import { readSessionCache, writeSessionCache } from "./sessionCache";
import { engagementAccess, type EngagementAccess } from "../model/engagementAccess";
import type { UserInfo } from "./engagementTypes";
import { useEngagementBasis } from "./engagementBasis";

const CACHE = "user-info";

/** GET /user-info: the caller's privileges per legacy app. */
export function useEngagementUserInfo(enabled = true): UseQueryResult<UserInfo, Error> {
  const { getToken, ready, key, sub, subState, retryIdentity } = useEngagementBasis();
  const query = useQuery<UserInfo, Error>({
    queryKey: key("user-info"),
    queryFn: async () => {
      const info = await authedGet<UserInfo>(engagementServiceUrls.userInfo, await getToken());
      writeSessionCache(CACHE, sub, info);
      return info;
    },
    // On a reload, the last answer for this person stands in at once and is asked again in the background (initialDataUpdatedAt 0 makes it stale).
    // The backend decides every call; a 403 re-asks (useRefreshAccessOnForbidden); a fresh answer replaces this one.
    initialData: () => readSessionCache<UserInfo>(CACHE, sub),
    initialDataUpdatedAt: 0,
    refetchOnMount: (query) => query.state.dataUpdatedAt === 0,
    enabled: ready && enabled,
    // The backend caches the role tables for a minute; asking more often buys nothing.
    staleTime: 5 * 60 * 1000,
    retry: httpRetry,
  });
  return foldIdentityError(query, subState, retryIdentity);
}

/** The longest a timer can wait (about 24.8 days). A go-live further away is waited for in steps of this length. */
export const MAX_TIMER = 2 ** 31 - 1;
/** How often to ask again once the go-live instant has passed but the server still says not enforcing (it caches its own state for a few minutes). */
export const GO_LIVE_POLL_MS = 60 * 1000;

/**
 * Budget approval starts at an instant the server names. Asks /user-info again at that instant, and every minute after until the server says it is enforcing,
 * so the screens switch without a reload or a redeploy. A go-live further away than a timer can wait is waited for in steps, without asking until it is due.
 * No timer without a valid `effectiveFrom`. Call it ONCE for the app (the Engagement shell), not per component: every call arms its own timer.
 */
export function useBudgetGoLiveRefresh(budgets: { enabled: boolean; enforcing: boolean; effectiveFrom?: string } | undefined, refetch: () => unknown): void {
  const waiting = Boolean(budgets?.enabled && !budgets.enforcing);
  const at = budgets?.effectiveFrom ? Date.parse(budgets.effectiveFrom) : NaN;
  // Each step re-arms the timer, so a far go-live and a server that still says "not yet" are both waited out.
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!waiting || Number.isNaN(at)) return undefined;
    const left = at - Date.now();
    const delay = left > 0 ? Math.min(left, MAX_TIMER) : GO_LIVE_POLL_MS;
    // Not due yet (a long wait in steps): re-arm without asking.
    const due = left <= MAX_TIMER;
    const timer = setTimeout(() => void Promise.resolve(due ? refetch() : undefined).finally(() => setStep((n) => n + 1)), delay);
    return () => clearTimeout(timer);
  }, [waiting, at, refetch, step]);
}

/** The caller's access, from the shared /user-info answer. Every page reads it this way. */
export function useEngagementAccess(): EngagementAccess {
  const info = useEngagementUserInfo();
  return engagementAccess(info.data);
}
