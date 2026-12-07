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
import { retainedMentions } from "./mentions";

const alex1 = { name: "Alex Morgan", email: "alex.one@example.com" };
const alex2 = { name: "Alex Morgan", email: "alex.two@example.com" };
const sam = { name: "Sam Silva", email: "sam@example.com" };

describe("retainedMentions", () => {
  it("keeps a person named in the text and drops one who is no longer", () => {
    expect(retainedMentions("Thanks @Sam Silva", [sam, alex1])).toEqual([sam]);
    expect(retainedMentions("no one here", [sam])).toEqual([]);
  });

  it("keeps only the latest of two people with one name when the text names it once", () => {
    // The first was picked, the box cleared, and the other was picked.
    expect(retainedMentions("@Alex Morgan", [alex1, alex2])).toEqual([alex2]);
  });

  it("keeps both people with one name when the text names it twice", () => {
    expect(retainedMentions("@Alex Morgan and @Alex Morgan", [alex1, alex2])).toEqual([alex1, alex2]);
  });

  it("doesn't take a mention of a longer name for a mention of a shorter one that starts it", () => {
    const sam = { name: "Sam Silva", email: "sam@example.com" };
    const santos = { name: "Sam Silva Santos", email: "santos@example.com" };
    expect(retainedMentions("Thanks @Sam Silva Santos", [sam, santos])).toEqual([santos]);
    expect(retainedMentions("Thanks @Sam Silva", [sam, santos])).toEqual([sam]);
    expect(retainedMentions("@Sam Silva Santos and @Sam Silva", [sam, santos])).toEqual([sam, santos]);
    expect(retainedMentions("@Sam Silva and @Sam Silva Santos", [santos, sam])).toEqual([santos, sam]);
  });

  it("does not take a longer name for a shorter one, or read a name as a pattern", () => {
    expect(retainedMentions("@Sam Silvano", [sam])).toEqual([]);
    expect(retainedMentions("@A.B (C)", [{ name: "A.B (C)", email: "x@example.com" }])).toHaveLength(1);
    expect(retainedMentions("@AxB", [{ name: "A.B", email: "x@example.com" }])).toEqual([]);
  });

  it("does not take a mention of an accented name for a shorter name that starts it", () => {
    const picks = [{ name: "Al", email: "al@x.com" }, { name: "Alé", email: "ale@x.com" }];
    expect(retainedMentions("hi @Alé", picks)).toEqual([picks[1]]);
    expect(retainedMentions("hi @Al1", [picks[0]])).toEqual([]);
    expect(retainedMentions("hi @Alé", [picks[0]])).toEqual([]);
  });

  it("is empty for no picks", () => {
    expect(retainedMentions("@Sam Silva", [])).toEqual([]);
  });
});
