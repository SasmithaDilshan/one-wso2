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
import { contentOrderPayload, movedOrder, pageOrderPayload, sectionOrderPayload } from "./reorder";

describe("movedOrder", () => {
  it("moves an item to where another was dropped, down or up", () => {
    expect(movedOrder([1, 2, 3, 4], 1, 3)).toEqual([2, 3, 1, 4]);
    expect(movedOrder([1, 2, 3, 4], 4, 2)).toEqual([1, 4, 2, 3]);
    expect(movedOrder([1, 2], 2, 1)).toEqual([2, 1]);
  });
  it("is null when nothing moved, or an id isn't in the list", () => {
    expect(movedOrder([1, 2, 3], 2, 2)).toBeNull();
    expect(movedOrder([1, 2, 3], 9, 2)).toBeNull();
    expect(movedOrder([1, 2, 3], 2, 9)).toBeNull();
    expect(movedOrder([], 1, 2)).toBeNull();
  });
  it("leaves the list it was given alone", () => {
    const ids = [1, 2, 3];
    movedOrder(ids, 1, 3);
    expect(ids).toEqual([1, 2, 3]);
  });
});

describe("what is sent, as it always has been", () => {
  it("numbers pages from 1 at the top", () => {
    expect(pageOrderPayload([7, 3, 5])).toEqual({ reorderRoutes: [{ routeId: 7, routeOrder: 1 }, { routeId: 3, routeOrder: 2 }, { routeId: 5, routeOrder: 3 }] });
  });
  it("gives the top section the biggest number, down to 0", () => {
    expect(sectionOrderPayload([9, 8, 10])).toEqual({ reorderSections: [{ sectionId: 9, sectionOrder: 2 }, { sectionId: 8, sectionOrder: 1 }, { sectionId: 10, sectionOrder: 0 }] });
  });
  it("gives the top content the biggest number, down to 1, within its section or page", () => {
    expect(contentOrderPayload([4, 2, 3], { sectionId: 9 })).toEqual({ reorderContents: [{ contentId: 4, contentOrder: 3 }, { contentId: 2, contentOrder: 2 }, { contentId: 3, contentOrder: 1 }], sectionId: 9 });
    expect(contentOrderPayload([4, 2], { routeId: 3 })).toEqual({ reorderContents: [{ contentId: 4, contentOrder: 2 }, { contentId: 2, contentOrder: 1 }], routeId: 3 });
  });
});
