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

// Plain code with the browser's parts passed in, so every rule can be tested; api/usePageTimeTracker.ts connects it to the page.

/** A person who does nothing for this long is no longer counted, and nor is a gap this long between two checks (a sleeping computer). */
export const MAX_IDLE_SECONDS = 300;
export const MAX_ALLOWED_GAP_SECONDS = 300;
export const PERIODIC_FLUSH_SECONDS = 180;
export const TICK_MS = 5000;
/** Another tab that counted this page within this long still counts as the one that does. */
export const HEARTBEAT_TIMEOUT_MS = 15_000;

/** What is reported: the total so far for one visit to a page, which a later report replaces (`eventId` is the visit). */
export interface TimeReport {
  durationSeconds: number;
  isRunningTotal: true;
  pageRoute: string | null;
  eventId: string;
  trackingType: "page_view_duration";
}

export interface TimeTrackerOptions {
  pageRoute: string | null;
  eventId: string;
  /** Whether this tab is the one that counts this page (with the same page open in two tabs, only one does). */
  isPrimary: () => boolean;
  online: () => boolean;
  send: (report: TimeReport) => Promise<boolean>;
  /** Reports it as the page is left, where waiting for an answer isn't possible; false when it could not be sent. */
  beacon: (report: TimeReport) => boolean;
  /** Keeps the total so far (or, with null, forgets it) so that a crash doesn't lose it: it is sent next time. */
  keep: (total: number | null) => void;
}

/**
 * One visit to a page. Time counts only while the tab shows, has focus, is the counting tab and the person acted in the
 * last five minutes. Reports are running totals, so the last one stands.
 */
export function createTimeTracker(options: TimeTrackerOptions, startMs: number) {
  let lastTick = startMs;
  let lastActivity = startMs;
  let active = 0;
  let inFlight = 0;
  let sentTotal = 0;
  let flushing = false;

  const report = (seconds: number): TimeReport => ({ durationSeconds: sentTotal + seconds, isRunningTotal: true, pageRoute: options.pageRoute, eventId: options.eventId, trackingType: "page_view_duration" });

  async function flush(now: number, leaving: boolean): Promise<void> {
    if (!options.isPrimary() || flushing) return;
    const elapsed = Math.floor((now - lastTick) / 1000);
    const idle = Math.floor((now - lastActivity) / 1000);
    const valid = elapsed > MAX_ALLOWED_GAP_SECONDS ? 0 : elapsed;
    const seconds = active + (idle > MAX_IDLE_SECONDS ? 0 : valid);
    if (seconds < 1) {
      if (inFlight < 1) options.keep(null);
      return;
    }
    active = 0;
    lastTick = now;
    flushing = true;
    try {
      const body = report(seconds);
      if (leaving) {
        inFlight = 0;
        sentTotal += seconds;
        // If it could not be sent, the copy kept for a crash is what is left of it.
        options.keep(options.beacon(body) ? null : sentTotal);
      } else if (options.online()) {
        inFlight = seconds;
        let received = false;
        try {
          received = await options.send(body);
        } catch {
          received = false;
        }
        if (received) {
          inFlight = 0;
          sentTotal += seconds;
          options.keep(active < 1 ? null : sentTotal + active);
        } else {
          active += inFlight;
          inFlight = 0;
        }
      } else {
        // Offline: it is counted again and sent with the next.
        active += seconds;
      }
    } finally {
      flushing = false;
    }
  }

  return {
    activity(now: number) {
      lastActivity = now;
    },
    resume(now: number) {
      lastTick = now;
      lastActivity = now;
    },
    /** One check, every few seconds; `attentive` is whether the tab shows and has focus. Returns once a report it started is done. */
    async tick(now: number, attentive: boolean): Promise<void> {
      if (!attentive || !options.isPrimary()) {
        lastTick = now;
        return;
      }
      const seconds = Math.floor((now - lastTick) / 1000);
      const idle = Math.floor((now - lastActivity) / 1000);
      // A gap that long is a computer that slept: the gap doesn't count, and what was counted before it stays.
      if (seconds > MAX_ALLOWED_GAP_SECONDS) {
        lastTick = now;
        return;
      }
      if (idle <= MAX_IDLE_SECONDS) {
        active += seconds;
        options.keep(sentTotal + active + inFlight);
      }
      lastTick = now;
      if (active >= PERIODIC_FLUSH_SECONDS) await flush(now, false);
    },
    /** Sends what has built up. `leaving` is when the page is being left or hidden: it can't wait for an answer. */
    flush,
    totals: () => ({ sent: sentTotal, waiting: active + inFlight }),
  };
}
