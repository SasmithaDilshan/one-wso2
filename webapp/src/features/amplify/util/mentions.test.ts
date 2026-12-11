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
import {
  activeMentionQuery,
  applyVisibleEdit,
  insertMention,
  mentionRanges,
  mentionToken,
  mentionsIn,
  untagAt,
  untaggedText,
  visibleText,
} from "./mentions";

const JANE = mentionToken({ label: "Jane Perera", ref: "person:e1" });
const RAW = `Thanks ${JANE} for this!`;

describe("tag tokens", () => {
  it("shows names and keeps the tokens", () => {
    expect(visibleText(RAW)).toBe("Thanks Jane Perera for this!");
    expect(mentionsIn(RAW)).toEqual([{ label: "Jane Perera", ref: "person:e1" }]);
    expect(mentionRanges(RAW)).toEqual([{ label: "Jane Perera", ref: "person:e1", start: 7, end: 18 }]);
    expect(untaggedText(RAW)).toBe("Thanks   for this!");
  });

  it("treats typed LinkedIn mentions and bare @names as plain text", () => {
    expect(mentionsIn("@[Boss](urn:li:person:x) @Jane")).toEqual([]);
  });

  it("drops brackets from a label", () => {
    expect(mentionToken({ label: "A [B]", ref: "org" })).toBe("@[A B](amplify:org)");
  });
});

describe("editing what the employee sees", () => {
  it("removes the whole tag on Backspace at its end", () => {
    const visible = visibleText(RAW);
    const edited = visible.slice(0, 17) + visible.slice(18); // one letter of "Perera" gone
    const next = applyVisibleEdit(RAW, edited);
    expect(next.raw).toBe("Thanks  for this!");
    expect(next.caret).toBe(7);
  });

  it("turns a tag into plain text when typing inside it", () => {
    const visible = visibleText(RAW);
    const next = applyVisibleEdit(RAW, visible.slice(0, 11) + "X" + visible.slice(11));
    expect(mentionsIn(next.raw)).toEqual([]);
    expect(next.raw).toBe("Thanks JaneX Perera for this!");
  });

  it("keeps tags when typing elsewhere", () => {
    const next = applyVisibleEdit(RAW, "Big thanks Jane Perera for this!");
    expect(next.raw).toBe(`Big thanks ${JANE} for this!`);
    expect(next.caret).toBe(5);
  });

  it("keeps a tag when typing right after it", () => {
    const visible = visibleText(RAW);
    const next = applyVisibleEdit(RAW, visible.slice(0, 18) + "," + visible.slice(18));
    expect(next.raw).toBe(`Thanks ${JANE}, for this!`);
  });
});

describe("typing a tag", () => {
  it("finds the @query at the caret", () => {
    expect(activeMentionQuery("Hello @ja", 9)).toEqual({ at: 6, query: "ja" });
    expect(activeMentionQuery("@", 1)).toEqual({ at: 0, query: "" });
    expect(activeMentionQuery("mail@ja", 7)).toBeNull();
    expect(activeMentionQuery("Hello @ja\nx", 11)).toBeNull();
    expect(activeMentionQuery("Hello @ ja", 10)).toBeNull();
  });

  it("puts the tag and a space where the query was", () => {
    const next = insertMention("Hi @ja!", { at: 3, query: "ja" }, 6, { label: "Jane Perera", ref: "person:e1" });
    expect(next.raw).toBe(`Hi ${JANE} !`);
    expect(visibleText(next.raw)).toBe("Hi Jane Perera !");
    expect(next.caret).toBe(15);
  });

  it("untags a chip back to its name", () => {
    expect(untagAt(RAW, 0)).toBe("Thanks Jane Perera for this!");
  });
});
