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


import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.setConfig({ testTimeout: 30_000 });

vi.mock("../api/useLibrary", () => ({ useTags: () => ({ data: [{ tagName: "Marketing", color: "" }, { tagName: "Banking", color: "" }] }) }));

import LibrarySearch from "./LibrarySearch";

const box = () => screen.getByRole("combobox", { name: "Search the Content Library" }) as HTMLInputElement;
const chips = () => Array.from(document.querySelectorAll(".MuiChip-label")).map((c) => c.textContent);

describe("the Library search box", () => {
  it("starts with the search the results are for", () => {
    render(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "pricing" }} />);
    expect(box().value).toBe("pricing");
  });

  it("follows the search when it changes, as it does when Back returns to an earlier one, and empties when it is cleared", () => {
    const { rerender } = render(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "decks" }} />);
    rerender(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "pricing" }} />);
    expect(box().value).toBe("pricing");
    rerender(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "decks" }} />);
    expect(box().value).toBe("decks");
    rerender(<LibrarySearch onSearch={vi.fn()} initial={null} />);
    expect(box().value).toBe("");
  });

  it("shows the tags of the search too, and swaps them with the search", () => {
    const { rerender } = render(<LibrarySearch onSearch={vi.fn()} initial={{ tags: ["Marketing", "Banking"], text: "" }} />);
    expect(chips()).toEqual(["Marketing", "Banking"]);
    rerender(<LibrarySearch onSearch={vi.fn()} initial={{ tags: ["Banking"], text: "" }} />);
    expect(chips()).toEqual(["Banking"]);
    rerender(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "decks" }} />);
    expect(chips()).toEqual([]);
    expect(box().value).toBe("decks");
  });

  it("tells one tag called \"Marketing|Banking\" from the two tags Marketing and Banking", () => {
    const { rerender } = render(<LibrarySearch onSearch={vi.fn()} initial={{ tags: ["Marketing|Banking"], text: "" }} />);
    expect(chips()).toEqual(["Marketing|Banking"]);
    rerender(<LibrarySearch onSearch={vi.fn()} initial={{ tags: ["Marketing", "Banking"], text: "" }} />);
    expect(chips()).toEqual(["Marketing", "Banking"]);
  });

  it("leaves what is being typed alone while the search itself hasn't changed", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "decks" }} />);
    await user.type(box(), " and more");
    rerender(<LibrarySearch onSearch={vi.fn()} initial={{ tags: [], text: "decks" }} />);
    expect(box().value).toBe("decks and more");
  });
});
