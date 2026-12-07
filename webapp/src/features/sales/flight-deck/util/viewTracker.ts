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

/** How many seconds of real attention make a view count as a verified one. */
export const VERIFIED_AFTER_SECONDS = 10;

// How the dashboard tells view kinds apart: "preview" in the source is a preview view, "open_in_new" a new-tab opening.
export const VIEWER_SOURCE = "card_preview_button";
/** A view of a content whose preview could not be shown (blocked, broken, restricted). */
export const VIEWER_UNFRAMED_SOURCE = "card_modal_open";
export const VIEWER_FIRST_OUTLINK_SOURCE = "card_preview_button_open_in_new_tab";
export const VIEWER_LATER_OUTLINK_SOURCE = "modal_open_in_new_tab";

export type ViewReport = { verified: boolean; source: string; seconds: number };

/**
 * Decides what is reported for a content watched in the viewer: verified after 10 seconds or at once on a new-tab
 * opening; closed sooner is unverified.
 */
export function createViewTracker(send: (report: ViewReport) => void) {
  let seconds = 0;
  let reported = false;
  return {
    tick(watching: boolean) {
      if (!watching) return;
      seconds += 1;
      if (seconds >= VERIFIED_AFTER_SECONDS && !reported) {
        reported = true;
        send({ verified: true, source: VIEWER_SOURCE, seconds });
      }
    },
    outlink() {
      const alreadyReported = reported;
      reported = true;
      send({ verified: true, source: alreadyReported ? VIEWER_LATER_OUTLINK_SOURCE : VIEWER_FIRST_OUTLINK_SOURCE, seconds });
    },
    close() {
      if (reported) return;
      reported = true;
      send({ verified: false, source: VIEWER_SOURCE, seconds });
    },
    seconds: () => seconds,
  };
}
