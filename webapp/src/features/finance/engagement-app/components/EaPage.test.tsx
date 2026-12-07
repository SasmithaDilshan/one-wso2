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

import { describe, expect, it, vi } from "vitest";

vi.mock("../search/GlobalSearch", () => ({ default: () => <input aria-label="Search the app" /> }));
vi.mock("@hooks/useDocumentTitle", () => ({ useDocumentTitle: () => undefined }));

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import EaPage from "./EaPage";

describe("EaPage collapsed search", () => {
  it("keeps the search box 1px square until it has focus, so it never makes the page wider than the screen", () => {
    render(
      <MemoryRouter initialEntries={["/finance/engagement-app/approvals"]}>
        <EaPage collapsedSearch title="Approvals">
          <p>Body</p>
        </EaPage>
      </MemoryRouter>,
    );
    const box = screen.getByLabelText("Search the app").closest("div[class*='MuiBox-root']") as HTMLElement;
    const style = getComputedStyle(box);
    expect(style.position).toBe("absolute");
    // A bare 1 in an sx width means 100%, which once made this box as wide as the page.
    expect(style.width).toBe("1px");
    expect(style.height).toBe("1px");
  });
});
