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

import { describe, expect, it, vi } from "vitest";
import { createViewTracker, VERIFIED_AFTER_SECONDS, VIEWER_FIRST_OUTLINK_SOURCE, VIEWER_LATER_OUTLINK_SOURCE, VIEWER_SOURCE } from "./viewTracker";

const watch = (t: ReturnType<typeof createViewTracker>, seconds: number, watching = true) => {
  for (let i = 0; i < seconds; i++) t.tick(watching);
};

describe("the view tracker", () => {
  it("reports a verified view after 10 seconds of real attention, once", () => {
    const send = vi.fn();
    const t = createViewTracker(send);
    watch(t, VERIFIED_AFTER_SECONDS - 1);
    expect(send).not.toHaveBeenCalled();
    watch(t, 1);
    expect(send).toHaveBeenCalledWith({ verified: true, source: VIEWER_SOURCE, seconds: 10 });
    watch(t, 30);
    t.close();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("doesn't count time when nobody is there", () => {
    const send = vi.fn();
    const t = createViewTracker(send);
    watch(t, 60, false);
    expect(t.seconds()).toBe(0);
    expect(send).not.toHaveBeenCalled();
    watch(t, 9);
    watch(t, 100, false);
    expect(send).not.toHaveBeenCalled();
  });

  it("reports an unverified view when it is closed before that, with how long it was watched", () => {
    const send = vi.fn();
    const t = createViewTracker(send);
    watch(t, 4);
    t.close();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ verified: false, source: VIEWER_SOURCE, seconds: 4 });
    t.close();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reports a verified view at once when it is opened in a new tab, and then nothing at close", () => {
    const send = vi.fn();
    const t = createViewTracker(send);
    watch(t, 2);
    t.outlink();
    expect(send).toHaveBeenCalledWith({ verified: true, source: VIEWER_FIRST_OUTLINK_SOURCE, seconds: 2 });
    t.close();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reports each later new-tab opening too, after the first report", () => {
    const send = vi.fn();
    const t = createViewTracker(send);
    watch(t, 10);
    t.outlink();
    t.outlink();
    expect(send).toHaveBeenCalledTimes(3);
    expect(send).toHaveBeenLastCalledWith({ verified: true, source: VIEWER_LATER_OUTLINK_SOURCE, seconds: 10 });
  });

  it("reports an unverified view for a viewer closed at once", () => {
    const send = vi.fn();
    createViewTracker(send).close();
    expect(send).toHaveBeenCalledWith({ verified: false, source: VIEWER_SOURCE, seconds: 0 });
  });
});

describe("the source names, which the dashboard reads", () => {
  it("are the existing ones, so a preview view and a new-tab opening are counted the same way", () => {
    expect(VIEWER_SOURCE).toBe("card_preview_button");
    expect(VIEWER_FIRST_OUTLINK_SOURCE).toBe("card_preview_button_open_in_new_tab");
    expect(VIEWER_LATER_OUTLINK_SOURCE).toBe("modal_open_in_new_tab");
    expect(VIEWER_SOURCE).toMatch(/preview/);
    expect(VIEWER_FIRST_OUTLINK_SOURCE).toMatch(/open_in_new/);
    expect(VIEWER_LATER_OUTLINK_SOURCE).toMatch(/open_in_new/);
  });
});
