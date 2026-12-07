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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FlightDeckCustomButton } from "../api/flightDeckTypes";

// Stand-ins for the data hooks: they pull Asgardeo in, which does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({ buttons: { data: [] as unknown[] } as { data?: unknown[] } }));
vi.mock("../api/useContentButtons", () => ({ useContentButtons: () => mocks.buttons }));

import ContentButtons from "./ContentButtons";

const b = (id: number, over: Partial<FlightDeckCustomButton> = {}): FlightDeckCustomButton => ({ id, contentId: "5", label: `Button ${id}`, icon: "none", action: "link", actionValue: `https://example.com/${id}`, isVisible: true, order: id, ...over });

let open: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  open = vi.spyOn(window, "open").mockReturnValue(null);
  mocks.buttons = { data: [] };
});
afterEach(() => vi.restoreAllMocks());

describe("the buttons on a content", () => {
  it("shows nothing when there are none, or while they load", () => {
    const first = render(<ContentButtons contentId={5} />);
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();
    mocks.buttons = {};
    expect(render(<ContentButtons contentId={5} />).container).toBeEmptyDOMElement();
  });

  it("shows the visible ones, in the order given, with their words", () => {
    mocks.buttons = { data: [b(1), b(2, { isVisible: false }), b(3, { icon: "document" })] };
    render(<ContentButtons contentId={5} />);
    expect(screen.getAllByRole("button").map((x) => x.textContent)).toEqual(["Button 1", "Button 3"]);
  });

  it("opens a link button's address in a new tab, without handing over the opener", async () => {
    const user = userEvent.setup();
    mocks.buttons = { data: [b(1)] };
    render(<ContentButtons contentId={5} />);
    await user.click(screen.getByRole("button", { name: "Button 1" }));
    expect(open).toHaveBeenCalledWith("https://example.com/1", "_blank", "noopener,noreferrer");
  });

  it("sends a Google file to its download address", async () => {
    const user = userEvent.setup();
    mocks.buttons = { data: [b(1, { action: "download", actionValue: "https://drive.google.com/file/d/F1/view" })] };
    render(<ContentButtons contentId={5} />);
    await user.click(screen.getByRole("button", { name: "Button 1" }));
    expect(open).toHaveBeenCalledWith("https://drive.google.com/uc?export=download&id=F1", "_blank", "noopener,noreferrer");
  });

  it("downloads any other file with a link made for it", async () => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    mocks.buttons = { data: [b(1, { action: "download", actionValue: "https://example.com/files/guide.pdf" })] };
    render(<ContentButtons contentId={5} />);
    await user.click(screen.getByRole("button", { name: "Button 1" }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it("leaves out a button that has no web address, or nothing to show", () => {
    mocks.buttons = { data: [b(1, { actionValue: "ftp://example.com/x" }), b(2, { actionValue: "javascript:alert(1)" }), b(3, { label: "", icon: "none" }), b(4, { label: "", icon: "record" })] };
    render(<ContentButtons contentId={5} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Open link" })).toBeInTheDocument();
  });

  it("opens nothing for a button whose address is not a web address", () => {
    mocks.buttons = { data: [b(1, { actionValue: "ftp://example.com/x" })] };
    render(<ContentButtons contentId={5} />);
    expect(open).not.toHaveBeenCalled();
  });
});
