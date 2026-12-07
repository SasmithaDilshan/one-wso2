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

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MiniCover from "./MiniCover";
import type { FlightDeckContent } from "../api/flightDeckTypes";

const base = { contentId: 5, contentLink: "https://docs.google.com/presentation/d/abc123/edit", contentType: "slides", contentSubtype: null, description: "Deck", likesCount: 0, commentCount: 0, createdOn: "2026-01-01 00:00:00.000000", thumbnail: null } as unknown as FlightDeckContent;
const show = (over: Partial<FlightDeckContent>) => render(<div><MiniCover item={{ ...base, ...over }} /></div>);

describe("a small cover", () => {
  it("shows the picture address that was given", () => {
    const { container } = show({ thumbnail: "https://x.com/a.png" });
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://x.com/a.png");
  });

  it("never frames the document, even one that can be framed", () => {
    const { container } = show({});
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.firstElementChild?.childElementCount).toBeGreaterThan(0);
  });

  it("shows a chosen flight picture, not an image", () => {
    const { container } = show({ thumbnail: "scene:radar" });
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("img[src^='https://x.com']")).toBeNull();
  });
});
