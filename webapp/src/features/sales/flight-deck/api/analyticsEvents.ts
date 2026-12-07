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

import type { QueryClient } from "@tanstack/react-query";
import { ROOT } from "./flightDeckClient";

// The backend adds who the event is from, from the sign-in.

export type AnalyticsEventType = "VIEW" | "SEARCH" | "COMPLETION" | "SESSION_TIME" | "ENGAGEMENT";

/** Added to every event's details so a count can be split between the old app and the new one while both are used. */
export const CLIENT_NAME = "one_app";

const SESSION_KEY = "flight-deck-analytics-session";
let memorySession: string | null = null;

const newSessionId = (): string => `sess_${Math.random().toString(36).slice(2, 11)}_${Date.now()}`;

/** The id of this browser tab's visit; where storage is blocked it lasts as long as the page. */
export function getSessionId(): string {
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (stored) return stored;
    const made = memorySession ?? newSessionId();
    window.sessionStorage.setItem(SESSION_KEY, made);
    return made;
  } catch {
    memorySession ??= newSessionId();
    return memorySession;
  }
}

/** What is sent for one event. `sessionId` is the tab's, unless a recovered event brings its own. */
export function eventBody(eventType: AnalyticsEventType, contentId: number | null, metadata: Record<string, unknown>, sessionId?: string | null): Record<string, unknown> {
  return {
    eventType,
    contentId,
    sessionId: sessionId || getSessionId(),
    metadata: { timestamp: new Date().toISOString(), client: CLIENT_NAME, ...metadata },
  };
}

/** Tells every Insights number on screen to be read again, so what an admin just did is included. */
export function refreshInsights(queryClient: QueryClient, userSub: string | undefined): void {
  void queryClient.invalidateQueries({ queryKey: [ROOT, userSub, "insights"], refetchType: "active" });
}
