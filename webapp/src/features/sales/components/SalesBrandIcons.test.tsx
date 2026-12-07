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


import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ scheme: "light" as "light" | "dark" }));
vi.mock("@components/charts/useLiveScheme", () => ({ useLiveScheme: () => mocks.scheme }));

import { SalesFlightDeckLogoIcon } from "./SalesBrandIcons";

beforeEach(() => {
  mocks.scheme = "light";
});

describe("the Flight Deck menu icon", () => {
  it("is the black Choreo Labs mark, from the app's own files, on a light theme", () => {
    const { container } = render(<SalesFlightDeckLogoIcon />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/choreo-labs-icon.png");
  });

  it("is the white mark, from the app's own files, on a dark theme", () => {
    mocks.scheme = "dark";
    const { container } = render(<SalesFlightDeckLogoIcon />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/choreo-labs-icon-white.png");
  });

  it("is decorative, at the size the menu asks for, and keeps its shape", () => {
    const { container } = render(<SalesFlightDeckLogoIcon size={28} />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("width", "28");
    expect(img).toHaveAttribute("height", "28");
    expect(img.style.objectFit).toBe("contain");
  });

  it("is 20 pixels by default, as the menu sets it", () => {
    const { container } = render(<SalesFlightDeckLogoIcon />);
    expect(container.querySelector("img")).toHaveAttribute("width", "20");
  });
});
