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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import type { FlightDeckRoute } from "../api/flightDeckTypes";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ basis: { configured: true, subState: { status: "ready" } as { status: string } }, routes: {} as Record<string, unknown> }));
vi.mock("../api/useFlightDeckHome", () => ({ useFlightDeckBasis: () => mocks.basis }));
vi.mock("../api/useFlightDeckPages", () => ({ useRoutes: () => mocks.routes }));

import OldAddressRedirect from "./OldAddressRedirect";

const route = (routeId: number, path: string, children: FlightDeckRoute[] = []): FlightDeckRoute => ({ routeId, path, menuItem: path, routeOrder: routeId, children, isRouteVisible: true });
const tree = [route(1, "/sales-plays", [route(2, "/sales-plays/eqsp", [route(3, "/sales-plays/eqsp/ai-qsp")])]), route(9, "/products")];

function Where() {
  const { pathname, search } = useLocation();
  return <div data-testid="where">{pathname}{search}</div>;
}
const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/sales/*" element={<Where />} />
        <Route path="/landing" element={<Where />} />
        <Route path="*" element={<OldAddressRedirect landing="/landing" />} />
      </Routes>
    </MemoryRouter>,
  );
const ended = () => screen.getByTestId("where").textContent;

beforeEach(() => {
  mocks.basis = { configured: true, subState: { status: "ready" } };
  mocks.routes = { data: tree, isPending: false, isError: false };
});

describe("an address One App has no page for", () => {
  it("takes an old email link to the page and the item it names", () => {
    renderAt("/sales-plays/eqsp/ai-qsp?sectionId=321&contentId=891");
    expect(ended()).toBe("/sales/flight-deck/library/page?path=%2Fsales-plays%2Feqsp%2Fai-qsp&contentId=891&sectionId=321");
  });

  it("takes an old page address, with no item, to that page", () => {
    renderAt("/products");
    expect(ended()).toBe("/sales/flight-deck/library/page?path=%2Fproducts");
  });

  it("takes an old screen address to the same screen", () => {
    renderAt("/my-board?quizId=4");
    expect(ended()).toBe("/sales/flight-deck/board");
  });

  it("takes an old Ask Sales address on with its question", () => {
    renderAt("/smart-search?q=pricing");
    expect(ended()).toBe("/sales/flight-deck/search?q=pricing");
  });

  it("sends an address that is no Flight Deck page to where it always went", () => {
    renderAt("/some/other/thing");
    expect(ended()).toBe("/landing");
  });

  it("sends the screens that have no equivalent there too", () => {
    renderAt("/quiz-admin");
    expect(ended()).toBe("/landing");
  });

  it("waits for the page list instead of guessing", () => {
    mocks.routes = { data: undefined, isPending: true, isError: false };
    renderAt("/products");
    expect(screen.queryByTestId("where")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Opening the link")).toBeInTheDocument();
  });

  it("goes to the landing page when the page list can't be read", () => {
    mocks.routes = { data: undefined, isPending: false, isError: true };
    renderAt("/products");
    expect(ended()).toBe("/landing");
  });

  it("goes to the landing page, and doesn't wait, when it can't tell who is signed in", () => {
    mocks.basis = { configured: true, subState: { status: "error" } };
    mocks.routes = { data: undefined, isPending: true, isError: false };
    renderAt("/products");
    expect(ended()).toBe("/landing");
  });

  it("does nothing special where Flight Deck isn't connected", () => {
    mocks.basis = { configured: false, subState: { status: "ready" } };
    renderAt("/my-board");
    expect(ended()).toBe("/landing");
  });

  it("leaves an address that isn't a plain page path alone, such as one with a space", () => {
    renderAt("/not%20a%20page");
    expect(ended()).toBe("/landing");
  });
});
