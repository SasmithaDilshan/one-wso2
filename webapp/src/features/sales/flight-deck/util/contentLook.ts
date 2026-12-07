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


import type { Accent, Scene } from "../flight/art";
import { SCENES, sceneFor } from "../flight/art";
import type { FlightDeckContent } from "../api/flightDeckTypes";

export function typeLabelOf(c: Pick<FlightDeckContent, "contentType" | "contentSubtype">): string {
  switch (c.contentType) {
    case "slides":
      return "Deck";
    case "youtube":
      return "Video";
    case "page":
      return "Page";
    case "gsheet":
      return "Sheet";
    case "lms":
      return "Course";
    case "salesforce":
      return "Salesforce";
    case "external":
      switch (c.contentSubtype) {
        case "video":
          return "Video";
        case "pdf":
          return "PDF";
        case "gdoc":
          return "Doc";
        default:
          return "Link";
      }
    default:
      return "Link";
  }
}

export function isVideo(c: Pick<FlightDeckContent, "contentType" | "contentSubtype">): boolean {
  return c.contentType === "youtube" || (c.contentType === "external" && c.contentSubtype === "video");
}

export function typeColorOf(c: Pick<FlightDeckContent, "contentType" | "contentSubtype">): string {
  switch (typeLabelOf(c)) {
    case "Deck":
      return "#C084FC";
    case "Video":
      return "#F87171";
    case "Page":
      return "#38BDF8";
    case "Sheet":
      return "#4ADE80";
    case "Course":
      return "#FACC15";
    case "Salesforce":
      return "#60A5FA";
    case "PDF":
      return "#FB923C";
    default:
      return "#D6A26A";
  }
}

// Videos get the sunset; the rest vary by item, so a row never repeats one picture.
const OTHER_SCENES: Scene[] = ["formation", "climb", "hud", "deck"];

export function lookOf(c: FlightDeckContent): { scene: Scene; accent: Accent } {
  const scene = isVideo(c) ? "sunset" : OTHER_SCENES[SCENES.indexOf(sceneFor(String(c.contentId))) % OTHER_SCENES.length];
  return { scene, accent: "orange" };
}

export function tagOf(c: Pick<FlightDeckContent, "tags">): string | null {
  return c.tags?.map((t) => t.trim()).find(Boolean) ?? null;
}

/** Where a click goes (a new tab), or null when nowhere is safe: only https links open. */
export function openTargetOf(c: Pick<FlightDeckContent, "contentLink">): string | null {
  try {
    const url = new URL(c.contentLink);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** What Home shows from a list: no repeats, no backend page links, nothing hidden. */
export function usableContents(list: readonly FlightDeckContent[] | undefined): FlightDeckContent[] {
  const seen = new Set<number>();
  const out: FlightDeckContent[] = [];
  for (const c of Array.isArray(list) ? list : []) {
    if (!c || typeof c.contentId !== "number" || typeof c.description !== "string") continue;
    if (c.contentType === "route_content" || c.isVisible === false || seen.has(c.contentId)) continue;
    seen.add(c.contentId);
    out.push(c);
  }
  return out;
}

/** Where the item lives, in plain words: "YouTube", "Google Slides", or the site's name for a link. */
export function sourceLabelOf(c: Pick<FlightDeckContent, "contentType" | "contentSubtype" | "contentLink">): string {
  switch (c.contentType) {
    case "youtube":
      return "YouTube";
    case "slides":
      return "Google Slides";
    case "gsheet":
      return "Google Sheets";
    case "page":
      return "Flight Deck page";
    case "lms":
      return "LMS";
    case "salesforce":
      return "Salesforce";
    default:
      if (c.contentSubtype === "gdoc") return "Google Docs";
      if (c.contentSubtype === "pdf") return "PDF";
      try {
        return new URL(c.contentLink).hostname.replace(/^www\./, "") || "Link";
      } catch {
        return "Link";
      }
  }
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A Flight Deck timestamp ("YYYY-MM-DD HH:MM:SS.ffffff", UTC) as milliseconds, or null when it can't be read. */
export function parseFlightDeckTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = new Date(`${value.trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1")}Z`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function formatFlightDeckDate(value: string | null | undefined): string | null {
  const ms = parseFlightDeckTime(value);
  return ms === null ? null : DATE_FORMAT.format(new Date(ms));
}

export const formatFlightDeckDay = (ms: number): string => DATE_FORMAT.format(new Date(ms));

/** How long ago, in plain words: "just now", "5 min ago", "3 h ago", "2 d ago", then the date. Empty when unreadable. */
export function timeAgo(value: string | null | undefined, now = Date.now()): string {
  const ms = parseFlightDeckTime(value);
  if (ms === null) return "";
  const minutes = Math.floor((now - ms) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / (60 * 24))} d ago`;
  return formatFlightDeckDate(value) ?? "";
}
