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
import type { FlightDeckRoute } from "../api/flightDeckTypes";
import { chainTo, drillView } from "./drillView";

const r = (routeId: number, path: string, menuItem: string, children: FlightDeckRoute[] = [], routeOrder = routeId): FlightDeckRoute => ({ routeId, path, menuItem, routeOrder, children });

// A has B and C. B has D, E, F, G. E has H. Z is a main page with nothing under it.
const H = r(8, "/a/b/e/h", "H");
const E = r(5, "/a/b/e", "E", [H]);
const B = r(2, "/a/b", "B", [r(4, "/a/b/d", "D"), E, r(6, "/a/b/f", "F"), r(7, "/a/b/g", "G")]);
const A = r(1, "/a", "A", [B, r(3, "/a/c", "C")]);
const Z = r(9, "/z", "Z");
const tree = [A, Z];
const names = (rs: FlightDeckRoute[]) => rs.map((x) => x.menuItem);

describe("drillView", () => {
  it("starts with the main pages and no second drop-down", () => {
    const v = drillView(tree, "");
    expect(names(v.firstOptions)).toEqual(["A", "Z"]);
    expect(v.first).toBeNull();
    expect(v.secondOptions).toEqual([]);
  });

  it("choosing A fills the second with B and C", () => {
    const v = drillView(tree, "/a");
    expect(v.first?.menuItem).toBe("A");
    expect(names(v.secondOptions)).toEqual(["B", "C"]);
    expect(v.history).toEqual([]);
  });

  it("choosing B moves it to the first, with D, E, F and G in the second", () => {
    const v = drillView(tree, "/a/b");
    expect(v.first?.menuItem).toBe("B");
    expect(names(v.history)).toEqual(["A"]);
    expect(names(v.firstOptions)).toEqual(["B", "C"]);
    expect(names(v.secondOptions)).toEqual(["D", "E", "F", "G"]);
  });

  it("choosing E goes one deeper, and H is then offered", () => {
    const v = drillView(tree, "/a/b/e");
    expect(v.first?.menuItem).toBe("E");
    expect(names(v.history)).toEqual(["A", "B"]);
    expect(names(v.firstOptions)).toEqual(["D", "E", "F", "G"]);
    expect(names(v.secondOptions)).toEqual(["H"]);
  });

  it("a page with nothing under it sits in the second drop-down, under its parent", () => {
    const v = drillView(tree, "/a/b/e/h");
    expect(v.first?.menuItem).toBe("E");
    expect(v.second?.menuItem).toBe("H");
    expect(names(v.history)).toEqual(["A", "B"]);
    expect(names(v.secondOptions)).toEqual(["H"]);
    const c = drillView(tree, "/a/c");
    expect(c.first?.menuItem).toBe("A");
    expect(c.second?.menuItem).toBe("C");
  });

  it("a main page with nothing under it is just chosen in the first", () => {
    const v = drillView(tree, "/z");
    expect(v.first?.menuItem).toBe("Z");
    expect(v.second).toBeNull();
    expect(v.secondOptions).toEqual([]);
  });

  it("treats a path that isn't in the tree as no choice", () => {
    expect(drillView(tree, "/nope").first).toBeNull();
    expect(chainTo(tree, "/nope")).toBeNull();
    expect(drillView(undefined, "/a").first).toBeNull();
  });

  it("ignores case and a trailing slash in the path", () => {
    expect(drillView(tree, "/A/B/").first?.menuItem).toBe("B");
  });
});
