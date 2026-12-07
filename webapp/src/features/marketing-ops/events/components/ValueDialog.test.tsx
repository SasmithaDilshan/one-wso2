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


// The dialog that goes through values not on a multi-select list, one at a time.

import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ValueDialog from "./ValueDialog";
import type { PendingValue } from "../rules/model";

const OPTIONS = ["APIM", "Integration", "IAM", "Cloud", "AI"];
const API: PendingValue = { key: "api management", value: "API Management", guess: ["APIM"], rows: 3 };
const CHAIN: PendingValue = { key: "blockchain", value: "Blockchain", guess: [], rows: 1 };

function renderDialog(pending: PendingValue[]) {
  const props = { open: true, label: "Lead Area of Interest", options: OPTIONS, pending, onAnswer: vi.fn(), onClose: vi.fn() };
  const view = render(<ValueDialog {...props} />);
  return { props, view };
}

describe("ValueDialog", () => {
  it("shows the value with its guess already picked, and takes it in one click", async () => {
    const user = userEvent.setup();
    const { props } = renderDialog([API, CHAIN]);
    expect(screen.getByText("API Management")).toBeTruthy();
    expect(screen.getByText(/3 rows/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Use APIM" }));
    expect(props.onAnswer).toHaveBeenCalledWith("api management", ["APIM"]);
  });

  it("lets the uploader change the pick, in the list's order", async () => {
    const user = userEvent.setup();
    const { props } = renderDialog([API]);
    await user.click(screen.getByRole("button", { name: "IAM" }));
    await user.click(screen.getByRole("button", { name: "Use APIM;IAM" }));
    expect(props.onAnswer).toHaveBeenCalledWith("api management", ["APIM", "IAM"]);
  });

  it("asks for a pick when there is no guess, and can remove the value instead", async () => {
    const user = userEvent.setup();
    const { props } = renderDialog([CHAIN]);
    expect((screen.getByRole("button", { name: "Pick a value" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByText("Remove it"));
    expect(props.onAnswer).toHaveBeenCalledWith("blockchain", []);
  });

  it("skips to the next and comes back to the skipped one at the end", async () => {
    const user = userEvent.setup();
    renderDialog([API, CHAIN]);
    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(screen.getByText("Blockchain")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(screen.getByText("API Management")).toBeTruthy();
  });

  it("says when nothing is left", () => {
    renderDialog([]);
    expect(screen.getByText("Every Lead Area of Interest value is on the list.")).toBeTruthy();
  });
});
