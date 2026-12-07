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


import { useEffect, useRef } from "react";
import { authedPost } from "@api/http";
import { useAccessToken } from "@hooks/useAccessToken";
import { flightDeckServiceUrls } from "@config/apiConfig";
import { eventBody } from "./analyticsEvents";
import { useFlightDeckBasis } from "./useFlightDeckHome";
import { createTimeTracker, HEARTBEAT_TIMEOUT_MS, TICK_MS, type TimeReport } from "../util/timeTracker";

// Which tab counts a page is kept per page, so the same page in two tabs is counted once, and two different pages both count.
const PRIMARY_KEY = "flight-deck-primary-tab";
const PENDING_PREFIX = "flight-deck-pending-time-";
const LOCK_NAME = "flight-deck-time-recovery";
const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "wheel"] as const;

const store = {
  get(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string) {
    try { window.localStorage.setItem(key, value); } catch { /* storage may be blocked */ }
  },
  remove(key: string) {
    try { window.localStorage.removeItem(key); } catch { /* storage may be blocked */ }
  },
  keys(prefix: string): string[] {
    const found: string[] = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k?.startsWith(prefix)) found.push(k);
      }
    } catch { /* storage may be blocked */ }
    return found;
  },
};

const newId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 11)}_${Date.now()}`;

const timeBody = (report: TimeReport, sessionId?: string | null, extra: Record<string, unknown> = {}) =>
  eventBody("SESSION_TIME", null, { ...report, ...extra }, sessionId);

/** The backend keeps the route in a column 255 characters long and refuses a longer one, which would lose the whole report. */
export const MAX_ROUTE_LENGTH = 250;
export const capRoute = (route: string | null): string | null => (route && route.length > MAX_ROUTE_LENGTH ? route.slice(0, MAX_ROUTE_LENGTH) : route);

interface Pending { eventId: string; pageRoute: string | null; durationSeconds: number; sessionId: string; userSub: string }

/** Reports how long the person really uses a page, grouped by `pageRoute`. Not for the Admin Panel. */
export function usePageTimeTracker(address: string | null) {
  const pageRoute = capRoute(address);
  const getAccessToken = useAccessToken();
  const { userSub, ready } = useFlightDeckBasis();
  const tokenRef = useRef<string | null>(null);
  const getTokenRef = useRef(getAccessToken);
  const userRef = useRef(userSub);
  useEffect(() => {
    getTokenRef.current = getAccessToken;
    userRef.current = userSub;
  }, [getAccessToken, userSub]);

  useEffect(() => {
    // Not signed in or no backend set: nothing is sent, so the token never goes to this site's own address.
    // No address means no page worth timing (not known yet, not shown, not a page), so nothing is reported for it.
    if (!ready || pageRoute === null) return;
    const tabId = newId("tab");
    const eventId = newId("evt");
    const sessionId = eventBody("VIEW", null, {}).sessionId as string;
    const primaryKey = `${PRIMARY_KEY}-${pageRoute ?? "none"}`;
    const pendingKey = `${PENDING_PREFIX}${eventId}`;
    let stopped = false;

    const refreshToken = async () => {
      try { tokenRef.current = await getTokenRef.current(); } catch { /* the next send tries again */ }
    };

    const post = async (body: Record<string, unknown>): Promise<boolean> => {
      try {
        const token = await getTokenRef.current();
        tokenRef.current = token;
        await authedPost(flightDeckServiceUrls.events(), token, body);
        return true;
      } catch {
        return false;
      }
    };

    // The tab with the person's attention counts the page; one idle for a while loses its claim.
    const write = () => store.set(primaryKey, JSON.stringify({ id: tabId, at: Date.now() }));
    const claim = () => {
      try {
        const current = JSON.parse(store.get(primaryKey) ?? "null") as { id: string; at: number } | null;
        if (!current || current.id === tabId || Date.now() - current.at > HEARTBEAT_TIMEOUT_MS) {
          write();
          return true;
        }
        return false;
      } catch {
        write();
        return true;
      }
    };

    const tracker = createTimeTracker(
      {
        pageRoute,
        eventId,
        isPrimary: claim,
        online: () => navigator.onLine,
        send: (report) => post(timeBody(report)),
        beacon: (report) => {
          const token = tokenRef.current;
          if (!token) return false;
          try {
            void fetch(flightDeckServiceUrls.events(), {
              method: "POST",
              keepalive: true,
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify(timeBody(report)),
            }).catch(() => undefined);
            return true;
          } catch {
            return false;
          }
        },
        // Each visit keeps its own copy, tagged with who it was, so that only that person's next visit sends it.
        keep: (total) => {
          const who = userRef.current;
          if (total === null || !who) store.remove(pendingKey);
          else store.set(pendingKey, JSON.stringify({ eventId, pageRoute, durationSeconds: total, sessionId, userSub: who } satisfies Pending));
        },
      },
      Date.now(),
    );

    // Totals left by crashed visits are sent once, by the first tab there, and only for the same person.
    const recover = async () => {
      const who = userRef.current;
      if (!who) return;
      const run = async () => {
        for (const key of store.keys(PENDING_PREFIX)) {
          if (key === pendingKey) continue;
          let pending: Pending | null = null;
          const raw = store.get(key);
          try { pending = JSON.parse(raw ?? "null") as Pending | null; } catch { pending = null; }
          if (!pending || !(pending.durationSeconds >= 1)) {
            store.remove(key);
            continue;
          }
          if (pending.userSub !== who) continue;
          store.remove(key);
          const report: TimeReport = { durationSeconds: pending.durationSeconds, isRunningTotal: true, pageRoute: pending.pageRoute, eventId: pending.eventId, trackingType: "page_view_duration" };
          // Put back when it could not be sent, to try again next time.
          if (!(await post(timeBody(report, pending.sessionId, { recoveredFromCrash: true }))) && raw) store.set(key, raw);
        }
      };
      try {
        if (navigator.locks) await navigator.locks.request(LOCK_NAME, run);
        else await run();
      } catch { /* recovery is a bonus */ }
    };

    const inFrame = () => document.activeElement?.tagName === "IFRAME" && document.hasFocus();
    const attentive = () => !document.hidden && (document.hasFocus() || inFrame());
    const onActivity = () => tracker.activity(Date.now());
    const onBack = () => {
      if (!attentive()) return;
      write();
      tracker.resume(Date.now());
    };
    const onLeave = () => { void tracker.flush(Date.now(), true); };
    // Clicking into an embedded viewer takes focus from the page without leaving it: let the browser settle first.
    let blurCheck: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => {
      clearTimeout(blurCheck);
      blurCheck = setTimeout(() => {
        if (inFrame()) tracker.activity(Date.now());
        else onLeave();
      }, 100);
    };
    const onVisibility = () => (document.hidden ? onLeave() : onBack());

    let ticks = 0;
    const timer = window.setInterval(() => {
      if (stopped) return;
      ticks += 1;
      // Working inside an embedded viewer is activity, though the page gets no events from it.
      if (inFrame()) tracker.activity(Date.now());
      void tracker.tick(Date.now(), attentive());
      if (attentive()) claim();
      if (ticks % 12 === 0) void refreshToken();
    }, TICK_MS);

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    window.addEventListener("focus", onBack);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    claim();
    void refreshToken();
    void recover();

    return () => {
      stopped = true;
      window.clearInterval(timer);
      clearTimeout(blurCheck);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      window.removeEventListener("focus", onBack);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      void tracker.flush(Date.now(), true);
      try {
        const current = JSON.parse(store.get(primaryKey) ?? "null") as { id: string } | null;
        if (current?.id === tabId) store.remove(primaryKey);
      } catch { /* nothing to let go */ }
    };
  }, [pageRoute, ready]);
}
