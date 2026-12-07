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
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { formatFlightDeckDate, isVideo, lookOf, openTargetOf, sourceLabelOf, tagOf, typeColorOf, typeLabelOf, usableContents } from "./contentLook";

const item = (over: Partial<FlightDeckContent> = {}): FlightDeckContent => ({
  contentId: 1,
  contentLink: "https://docs.google.com/presentation/d/abc",
  contentType: "slides",
  contentSubtype: null,
  description: "A deck",
  likesCount: 0,
  commentCount: 0,
  createdOn: "2026-11-01 10:00:00.000000",
  ...over,
});

describe("typeLabelOf", () => {
  it("names each kind of content", () => {
    expect(typeLabelOf({ contentType: "slides", contentSubtype: null })).toBe("Deck");
    expect(typeLabelOf({ contentType: "youtube", contentSubtype: null })).toBe("Video");
    expect(typeLabelOf({ contentType: "page", contentSubtype: null })).toBe("Page");
    expect(typeLabelOf({ contentType: "gsheet", contentSubtype: null })).toBe("Sheet");
    expect(typeLabelOf({ contentType: "lms", contentSubtype: null })).toBe("Course");
    expect(typeLabelOf({ contentType: "salesforce", contentSubtype: null })).toBe("Salesforce");
  });

  it("names an external link by its subtype, and a plain link when it has none", () => {
    expect(typeLabelOf({ contentType: "external", contentSubtype: "video" })).toBe("Video");
    expect(typeLabelOf({ contentType: "external", contentSubtype: "pdf" })).toBe("PDF");
    expect(typeLabelOf({ contentType: "external", contentSubtype: "gdoc" })).toBe("Doc");
    expect(typeLabelOf({ contentType: "external", contentSubtype: "generic" })).toBe("Link");
    expect(typeLabelOf({ contentType: "external", contentSubtype: null })).toBe("Link");
  });

  it("falls back to a link for a type it doesn't know", () => {
    expect(typeLabelOf({ contentType: "hologram", contentSubtype: null })).toBe("Link");
  });
});

describe("isVideo", () => {
  it("is true for YouTube and for external video, and nothing else", () => {
    expect(isVideo({ contentType: "youtube", contentSubtype: null })).toBe(true);
    expect(isVideo({ contentType: "external", contentSubtype: "video" })).toBe(true);
    expect(isVideo({ contentType: "external", contentSubtype: "pdf" })).toBe(false);
    expect(isVideo({ contentType: "slides", contentSubtype: null })).toBe(false);
  });
});

describe("lookOf and typeColorOf", () => {
  it("gives a video the sunset, and everything else one of the other scenes, the same every time", () => {
    expect(lookOf(item({ contentType: "youtube" })).scene).toBe("sunset");
    const a = lookOf(item({ contentId: 7 }));
    expect(["formation", "climb", "hud", "deck"]).toContain(a.scene);
    expect(lookOf(item({ contentId: 7 }))).toEqual(a);
  });

  it("always has a colour", () => {
    for (const contentType of ["slides", "youtube", "page", "gsheet", "lms", "salesforce", "external", "other"]) {
      expect(typeColorOf({ contentType, contentSubtype: null })).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });
});

describe("tagOf", () => {
  it("is the first tag with something in it", () => {
    expect(tagOf({ tags: ["  ", " Banking ", "APIM"] })).toBe("Banking");
  });

  it("is null with no tags", () => {
    expect(tagOf({})).toBeNull();
    expect(tagOf({ tags: [] })).toBeNull();
    expect(tagOf({ tags: [" "] })).toBeNull();
  });
});

describe("openTargetOf", () => {
  it("opens https links only", () => {
    expect(openTargetOf({ contentLink: "https://example.com/a?b=1" })).toBe("https://example.com/a?b=1");
    expect(openTargetOf({ contentLink: "http://example.com" })).toBeNull();
    expect(openTargetOf({ contentLink: "javascript:alert(1)" })).toBeNull();
    expect(openTargetOf({ contentLink: "data:text/html,hi" })).toBeNull();
    expect(openTargetOf({ contentLink: "/relative/page" })).toBeNull();
    expect(openTargetOf({ contentLink: "" })).toBeNull();
  });
});

describe("usableContents", () => {
  it("keeps the order and drops repeats", () => {
    const list = usableContents([item({ contentId: 2 }), item({ contentId: 1 }), item({ contentId: 2, description: "again" })]);
    expect(list.map((c) => c.contentId)).toEqual([2, 1]);
    expect(list[0].description).toBe("A deck");
  });

  it("drops Flight Deck page links and what the backend says is hidden", () => {
    const list = usableContents([item({ contentId: 1, contentType: "route_content" }), item({ contentId: 2, isVisible: false }), item({ contentId: 3, isVisible: true }), item({ contentId: 4 })]);
    expect(list.map((c) => c.contentId)).toEqual([3, 4]);
  });

  it("copes with a missing list and with entries that aren't items", () => {
    expect(usableContents(undefined)).toEqual([]);
    const messy = [null, { contentId: "7" }, { contentId: 8 }, item({ contentId: 9 })] as unknown as FlightDeckContent[];
    expect(usableContents(messy).map((c) => c.contentId)).toEqual([9]);
  });
});

describe("sourceLabelOf", () => {
  it("names where the item lives", () => {
    expect(sourceLabelOf({ contentType: "youtube", contentSubtype: null, contentLink: "https://youtu.be/x" })).toBe("YouTube");
    expect(sourceLabelOf({ contentType: "slides", contentSubtype: null, contentLink: "https://docs.google.com/x" })).toBe("Google Slides");
    expect(sourceLabelOf({ contentType: "external", contentSubtype: "gdoc", contentLink: "https://docs.google.com/x" })).toBe("Google Docs");
    expect(sourceLabelOf({ contentType: "external", contentSubtype: "pdf", contentLink: "https://x.com/a.pdf" })).toBe("PDF");
  });

  it("uses the site's name for a plain link, without www, and a plain word when the link is unreadable", () => {
    expect(sourceLabelOf({ contentType: "external", contentSubtype: "generic", contentLink: "https://www.example.com/a" })).toBe("example.com");
    expect(sourceLabelOf({ contentType: "external", contentSubtype: null, contentLink: "not a link" })).toBe("Link");
  });
});

describe("formatFlightDeckDate", () => {
  it("writes a Flight Deck timestamp as a short date", () => {
    expect(formatFlightDeckDate("2026-08-22 09:30:00.123456")).toBe("22 Aug 2026");
    expect(formatFlightDeckDate("2026-12-31 23:59:59")).toBe("31 Dec 2026");
  });

  it("is null for nothing or for what isn't a date", () => {
    expect(formatFlightDeckDate(null)).toBeNull();
    expect(formatFlightDeckDate(undefined)).toBeNull();
    expect(formatFlightDeckDate("")).toBeNull();
    expect(formatFlightDeckDate("soon")).toBeNull();
  });
});
