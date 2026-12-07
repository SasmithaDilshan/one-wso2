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

import { describe, expect, it } from "vitest";
import type { FlightDeckTag } from "../api/flightDeckTypes";
import { queryFrom } from "./LibrarySearch";

const tags: FlightDeckTag[] = [
  { tagName: "APIM", color: "#f00" },
  { tagName: "Banking", color: "#0f0" },
];

describe("queryFrom", () => {
  it("searches by text when no tag is involved", () => {
    expect(queryFrom([], "  pitch deck ", tags)).toEqual({ tags: [], text: "pitch deck" });
  });

  it("searches by tag when tags are picked, and drops the text", () => {
    expect(queryFrom([tags[0]], "ignored words", tags)).toEqual({ tags: ["APIM"], text: "" });
  });

  it("takes typed text that is exactly a tag's name as that tag, whatever the case", () => {
    expect(queryFrom([], "banking", tags)).toEqual({ tags: ["Banking"], text: "" });
    expect(queryFrom([tags[0]], " BANKING ", tags)).toEqual({ tags: ["APIM", "Banking"], text: "" });
  });

  it("doesn't repeat a tag that is both picked and typed", () => {
    expect(queryFrom([tags[0]], "apim", tags)).toEqual({ tags: ["APIM"], text: "" });
  });

  it("is nothing to search for when nothing is typed or picked", () => {
    expect(queryFrom([], "   ", tags)).toBeNull();
    expect(queryFrom([], "", [])).toBeNull();
  });

  it("caps very long text", () => {
    const q = queryFrom([], "x".repeat(500), tags);
    expect(q?.text).toHaveLength(200);
  });
});
