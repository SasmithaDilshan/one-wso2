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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { describe, expect, it } from "vitest";
import { notifyChoiceOf, notifyLabel, notifyOptions, notifyToStore } from "./notifyChoice";

describe("who is notified", () => {
  it("names the stored value for each kind of type, with an empty one meaning no one only for internal and marketing types", () => {
    expect(notifyLabel(notifyChoiceOf("Yes", 3))).toBe("Allocations group");
    expect(notifyLabel(notifyChoiceOf("No", 3))).toBe("Reporting lead");
    expect(notifyLabel(notifyChoiceOf("", 3))).toBe("Allocations group");
    expect(notifyLabel(notifyChoiceOf(undefined, 6))).toBe("Allocations group");
    for (const id of [1, 5]) {
      expect(notifyLabel(notifyChoiceOf("", id))).toBe("No one");
      expect(notifyLabel(notifyChoiceOf(undefined, id))).toBe("No one");
      expect(notifyLabel(notifyChoiceOf("Yes", id))).toBe("Allocations group");
      expect(notifyLabel(notifyChoiceOf("No", id))).toBe("Reporting lead");
    }
  });

  it("offers three choices for internal and marketing types and two for the others", () => {
    expect(notifyOptions(1).map(notifyLabel)).toEqual(["Allocations group", "Reporting lead", "No one"]);
    expect(notifyOptions(5)).toHaveLength(3);
    for (const id of [2, 3, 4, 6, 7]) expect(notifyOptions(id).map(notifyLabel)).toEqual(["Allocations group", "Reporting lead"]);
  });

  it("keeps the stored value when the choice is what it already shows, and writes a new one only for a different choice", () => {
    expect(notifyToStore("NONE", "", 1)).toBe("");
    expect(notifyToStore("NONE", undefined, 5)).toBeUndefined();
    expect(notifyToStore("ALLOCATIONS", "", 3)).toBe("");
    expect(notifyToStore("ALLOCATIONS", undefined, 3)).toBeUndefined();
    expect(notifyToStore("ALLOCATIONS", "Yes", 1)).toBe("Yes");
    expect(notifyToStore("LEAD", "", 1)).toBe("No");
    expect(notifyToStore("ALLOCATIONS", "", 1)).toBe("Yes");
    expect(notifyToStore("NONE", "Yes", 1)).toBe("");
  });
});
