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

import type { FlightDeckRoute } from "../api/flightDeckTypes";
import { normalPath } from "../util/routeTree";

const byOrder = (routes: readonly FlightDeckRoute[]): FlightDeckRoute[] => routes.filter((r) => r && typeof r.path === "string" && r.path.startsWith("/")).sort((a, b) => a.routeOrder - b.routeOrder);

/** The pages one level down from a page (all of them: admins reach hidden pages too), in navigation order. */
export const childrenOf = (route: FlightDeckRoute): FlightDeckRoute[] => byOrder(route.children ?? []);

export function chainTo(tree: readonly FlightDeckRoute[] | undefined, path: string): FlightDeckRoute[] | null {
  const want = normalPath(path);
  const walk = (routes: readonly FlightDeckRoute[], trail: FlightDeckRoute[]): FlightDeckRoute[] | null => {
    for (const r of byOrder(routes)) {
      const here = [...trail, r];
      if (normalPath(r.path) === want) return here;
      const found = walk(r.children ?? [], here);
      if (found) return found;
    }
    return null;
  };
  return walk(tree ?? [], []);
}

export interface DrillView {
  history: FlightDeckRoute[];
  first: FlightDeckRoute | null;
  firstOptions: FlightDeckRoute[];
  second: FlightDeckRoute | null;
  secondOptions: FlightDeckRoute[];
}

/** A page with children sits in the first drop-down; one without sits in the second, under its parent. */
export function drillView(tree: readonly FlightDeckRoute[] | undefined, value: string): DrillView {
  const top = byOrder(tree ?? []);
  const chain = value ? chainTo(tree, value) : null;
  if (!chain) return { history: [], first: null, firstOptions: top, second: null, secondOptions: [] };
  const target = chain[chain.length - 1];
  const kids = childrenOf(target);
  const optionsAfter = (history: FlightDeckRoute[]) => (history.length === 0 ? top : childrenOf(history[history.length - 1]));
  if (kids.length > 0) {
    const history = chain.slice(0, -1);
    return { history, first: target, firstOptions: optionsAfter(history), second: null, secondOptions: kids };
  }
  if (chain.length === 1) return { history: [], first: target, firstOptions: top, second: null, secondOptions: [] };
  const history = chain.slice(0, -2);
  const parent = chain[chain.length - 2];
  return { history, first: parent, firstOptions: optionsAfter(history), second: target, secondOptions: childrenOf(parent) };
}
