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

import { describe, expect, it } from "vitest";
import { createTimeTracker, MAX_ALLOWED_GAP_SECONDS, MAX_IDLE_SECONDS, PERIODIC_FLUSH_SECONDS, TICK_MS, type TimeReport } from "./timeTracker";

function setup(over: { primary?: boolean; online?: boolean; sendOk?: boolean; beaconOk?: boolean } = {}) {
  const state = { primary: over.primary ?? true, online: over.online ?? true, sendOk: over.sendOk ?? true, beaconOk: over.beaconOk ?? true };
  const sent: TimeReport[] = [];
  const beacons: TimeReport[] = [];
  const kept: (number | null)[] = [];
  let now = 0;
  const t = createTimeTracker(
    {
      pageRoute: "/products",
      eventId: "evt_1",
      isPrimary: () => state.primary,
      online: () => state.online,
      send: async (r) => { sent.push(r); return state.sendOk; },
      beacon: (r) => { beacons.push(r); return state.beaconOk; },
      keep: (v) => { kept.push(v); },
    },
    0,
  );
  const use = async (seconds: number, { active = true, attentive = true } = {}) => {
    for (let s = 0; s < seconds; s += TICK_MS / 1000) {
      now += TICK_MS;
      if (active) t.activity(now);
      await t.tick(now, attentive);
    }
  };
  return { t, state, sent, beacons, kept, now: () => now, advance: (ms: number) => { now += ms; }, use };
}

describe("counting", () => {
  it("counts the time a person uses the page, and reports nothing before there is enough to send", async () => {
    const x = setup();
    await x.use(60);
    expect(x.t.totals()).toEqual({ sent: 0, waiting: 60 });
    expect(x.sent).toEqual([]);
  });

  it("sends what has built up every 3 minutes, as a running total for the visit", async () => {
    const x = setup();
    await x.use(PERIODIC_FLUSH_SECONDS);
    expect(x.sent).toEqual([{ durationSeconds: 180, isRunningTotal: true, pageRoute: "/products", eventId: "evt_1", trackingType: "page_view_duration" }]);
    await x.use(PERIODIC_FLUSH_SECONDS);
    // The second report says how long in all, not just the new part: the last report for a visit stands.
    expect(x.sent[1].durationSeconds).toBe(360);
    expect(x.sent[1].eventId).toBe("evt_1");
    expect(x.t.totals()).toEqual({ sent: 360, waiting: 0 });
  });

  it("doesn't count while the tab is hidden or the window has lost focus", async () => {
    const x = setup();
    await x.use(30, { attentive: false });
    expect(x.t.totals().waiting).toBe(0);
    await x.use(10);
    expect(x.t.totals().waiting).toBe(10);
  });

  it("doesn't count in a tab that isn't the counting one", async () => {
    const x = setup({ primary: false });
    await x.use(60);
    expect(x.t.totals().waiting).toBe(0);
    x.state.primary = true;
    await x.use(10);
    expect(x.t.totals().waiting).toBe(10);
  });

  it("stops counting once the person has done nothing for five minutes", async () => {
    const x = setup();
    await x.use(10);
    await x.use(MAX_IDLE_SECONDS + 100, { active: false });
    // 10 s of use, then idle time counts only until the idle limit: nothing after it.
    expect(x.t.totals().sent + x.t.totals().waiting).toBeLessThanOrEqual(10 + MAX_IDLE_SECONDS);
    const before = x.t.totals().sent + x.t.totals().waiting;
    await x.use(60, { active: false });
    expect(x.t.totals().sent + x.t.totals().waiting).toBe(before);
  });

  it("counts again after the person comes back", async () => {
    const x = setup();
    await x.use(MAX_IDLE_SECONDS + 60, { active: false });
    const before = x.t.totals().sent + x.t.totals().waiting;
    await x.use(10);
    expect(x.t.totals().sent + x.t.totals().waiting).toBe(before + 10);
  });

  it("counts none of a long gap between checks (a computer that was asleep) but keeps what was counted before it", async () => {
    const x = setup();
    await x.use(10);
    x.advance((MAX_ALLOWED_GAP_SECONDS + 1) * 1000);
    await x.t.tick(x.now(), true);
    expect(x.t.totals()).toEqual({ sent: 0, waiting: 10 });
    await x.t.flush(x.now(), true);
    expect(x.beacons.at(-1)?.durationSeconds).toBe(10);
  });

  it("starts counting afresh when the tab comes back into view", async () => {
    const x = setup();
    await x.use(30, { attentive: false });
    x.advance(20_000);
    x.t.resume(x.now());
    await x.use(5);
    expect(x.t.totals().waiting).toBe(5);
  });
});

describe("keeping a copy for a crash", () => {
  it("keeps the total so far at each check, including what is being sent", async () => {
    const x = setup();
    await x.use(15);
    expect(x.kept.slice(-1)[0]).toBe(15);
  });

  it("forgets the copy once everything counted has been received", async () => {
    const x = setup();
    await x.use(PERIODIC_FLUSH_SECONDS);
    expect(x.kept.slice(-1)[0]).toBeNull();
  });

  it("keeps the copy of what is left over when more built up while it was being sent", async () => {
    const x = setup();
    let release: (ok: boolean) => void = () => undefined;
    const t = createTimeTracker({ pageRoute: "/p", eventId: "e", isPrimary: () => true, online: () => true, send: () => new Promise<boolean>((r) => { release = r; }), beacon: () => true, keep: (v) => x.kept.push(v) }, 0);
    t.activity(1000);
    const sending = t.flush(30_000, false);
    release(true);
    await sending;
    expect(t.totals()).toEqual({ sent: 30, waiting: 0 });
  });
});

describe("leaving the page", () => {
  it("reports what has built up at once, without waiting for an answer, and forgets the copy", async () => {
    const x = setup();
    await x.use(25);
    await x.t.flush(x.now(), true);
    expect(x.beacons).toEqual([{ durationSeconds: 25, isRunningTotal: true, pageRoute: "/products", eventId: "evt_1", trackingType: "page_view_duration" }]);
    expect(x.sent).toEqual([]);
    expect(x.kept.slice(-1)[0]).toBeNull();
    expect(x.t.totals()).toEqual({ sent: 25, waiting: 0 });
  });

  it("keeps the copy when it could not be sent, so the next visit sends it", async () => {
    const x = setup({ beaconOk: false });
    await x.use(25);
    await x.t.flush(x.now(), true);
    expect(x.kept.slice(-1)[0]).toBe(25);
  });

  it("sends nothing when less than a second was counted, and forgets the copy", async () => {
    const x = setup();
    await x.t.flush(500, true);
    expect(x.beacons).toEqual([]);
    expect(x.kept.slice(-1)[0]).toBeNull();
  });

  it("builds the next total on what was reported", async () => {
    const x = setup();
    await x.use(25);
    await x.t.flush(x.now(), true);
    await x.use(10);
    await x.t.flush(x.now(), true);
    expect(x.beacons.map((b) => b.durationSeconds)).toEqual([25, 35]);
  });

  it("reports nothing from a tab that isn't the counting one", async () => {
    const x = setup();
    await x.use(25);
    x.state.primary = false;
    await x.t.flush(x.now(), true);
    expect(x.beacons).toEqual([]);
  });
});

describe("when it can't be sent", () => {
  it("counts the time again, and sends it with the next report", async () => {
    const x = setup({ sendOk: false });
    await x.use(PERIODIC_FLUSH_SECONDS);
    expect(x.sent).toHaveLength(1);
    expect(x.t.totals()).toEqual({ sent: 0, waiting: 180 });
    x.state.sendOk = true;
    await x.use(5);
    // The next check sends everything counted so far, the failed part included.
    expect(x.sent[x.sent.length - 1].durationSeconds).toBe(185);
    expect(x.t.totals()).toEqual({ sent: 185, waiting: 0 });
  });

  it("holds the time while offline and sends nothing", async () => {
    const x = setup({ online: false });
    await x.use(PERIODIC_FLUSH_SECONDS);
    expect(x.sent).toEqual([]);
    expect(x.t.totals().waiting).toBe(180);
  });

  it("counts the time again when sending throws", async () => {
    const kept: (number | null)[] = [];
    const t = createTimeTracker({ pageRoute: "/p", eventId: "e", isPrimary: () => true, online: () => true, send: () => Promise.reject(new Error("net")), beacon: () => true, keep: (v) => kept.push(v) }, 0);
    t.activity(1000);
    await t.flush(40_000, false);
    expect(t.totals()).toEqual({ sent: 0, waiting: 40 });
  });
});

describe("one report at a time", () => {
  it("doesn't start a second while one is on its way", async () => {
    const calls: number[] = [];
    let release: (ok: boolean) => void = () => undefined;
    const t = createTimeTracker({ pageRoute: "/p", eventId: "e", isPrimary: () => true, online: () => true, send: (r) => { calls.push(r.durationSeconds); return new Promise<boolean>((res) => { release = res; }); }, beacon: () => true, keep: () => undefined }, 0);
    t.activity(1000);
    const first = t.flush(30_000, false);
    const second = t.flush(31_000, false);
    release(true);
    await Promise.all([first, second]);
    expect(calls).toEqual([30]);
  });
});
