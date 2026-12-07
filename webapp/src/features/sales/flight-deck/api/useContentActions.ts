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


import { useCallback, useRef } from "react";
import { useLikeToggle, usePinToggle, useTrackView, type ContentSurface } from "./useFlightDeckHome";
import type { FlightDeckContent } from "./flightDeckTypes";
import { openTargetOf } from "../util/contentLook";

/** Opening an item: a new tab without the opener, and the view counted in Flight Deck. Nothing happens for an unsafe link. */
export function useOpenContent(surface: ContentSurface = "home") {
  const trackView = useTrackView();
  return useCallback(
    (item: FlightDeckContent) => {
      const url = openTargetOf(item);
      if (!url) return;
      window.open(url, "_blank", "noopener,noreferrer");
      trackView(item, surface);
    },
    [trackView, surface],
  );
}

/**
 * Pin and like from a card. Each resolves true when the change was made. A second tap while one is pending is
 * ignored, since the backend flips a like each time; a failure is reported through `onProblem`.
 */
export function useContentActions(onProblem: (message: string) => void) {
  const pin = usePinToggle();
  const like = useLikeToggle();
  const busy = useRef(new Set<string>());

  const guarded = useCallback(
    async (key: string, run: () => Promise<unknown>, problem: string): Promise<boolean> => {
      if (busy.current.has(key)) return false;
      busy.current.add(key);
      try {
        await run();
        return true;
      } catch {
        onProblem(problem);
        return false;
      } finally {
        busy.current.delete(key);
      }
    },
    [onProblem],
  );

  const togglePin = (item: FlightDeckContent, shouldPin: boolean) =>
    guarded(`pin-${item.contentId}`, () => pin.mutateAsync({ contentId: item.contentId, pin: shouldPin }), "Couldn't update My Board. Try again.");
  const toggleLike = (item: FlightDeckContent, liked: boolean) =>
    guarded(`like-${item.contentId}`, () => like.mutateAsync({ contentId: item.contentId, liked }), "Couldn't save your like. Try again.");
  return { togglePin, toggleLike };
}
