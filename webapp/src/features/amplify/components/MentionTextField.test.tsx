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

import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({
  data: [] as { ref: string; kind: "PERSON" | "ORGANIZATION"; displayName: string; team?: string | null }[],
  asked: [] as (string | null)[],
}));
vi.mock("../api/useMentions", () => ({
  // No debounce in tests: the query goes straight through.
  useDebounced: <T,>(v: T) => v,
  useMentionSuggestions: (q: string | null) => {
    h.asked.push(q);
    return { data: q ? h.data : undefined, isFetching: false };
  },
}));

import MentionTextField from "./MentionTextField";
import { mentionToken } from "../util/mentions";

const seen = { latest: "" };
function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const change = (next: string) => {
    seen.latest = next;
    setValue(next);
  };
  return <MentionTextField value={value} onChange={change} label="Your post" />;
}

const box = () => screen.getByRole("combobox", { name: "Your post" }) as HTMLTextAreaElement;
const type = (text: string) => {
  const el = box();
  act(() => {
    fireEvent.change(el, { target: { value: text } });
    el.setSelectionRange(text.length, text.length);
    fireEvent.select(el);
  });
};

describe("MentionTextField", () => {
  beforeEach(() => {
    h.data = [
      { ref: "org", kind: "ORGANIZATION", displayName: "Choreo Labs" },
      { ref: "person:e1", kind: "PERSON", displayName: "Jane Perera", team: "Platform" },
    ];
    h.asked = [];
    seen.latest = "";
  });

  it("lists who can be tagged after @, page first, with names and teams", () => {
    render(<Harness />);
    type("Thanks @j");
    expect(box().getAttribute("aria-expanded")).toBe("true");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["CLChoreo LabsCompany page", "JPJane PereraPlatform"]);
    expect(h.asked).toContain("j");
  });

  it("picks with the keyboard and stores a token while showing the name", () => {
    render(<Harness />);
    type("Thanks @j");
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(seen.latest).toBe(`Thanks ${mentionToken({ label: "Jane Perera", ref: "person:e1" })} `);
    expect(box().value).toBe("Thanks Jane Perera ");
    expect(screen.getByText("Tagged 1/5")).toBeTruthy();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes on Escape and picks with the mouse", () => {
    render(<Harness />);
    type("@c");
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    type("@ch");
    fireEvent.click(screen.getByText("Choreo Labs"));
    expect(seen.latest).toBe(`${mentionToken({ label: "Choreo Labs", ref: "org" })} `);
  });

  it("says when nobody matches", () => {
    h.data = [];
    render(<Harness />);
    type("@zz");
    expect(screen.getByText("No colleagues match. Only colleagues who allow tagging appear.")).toBeTruthy();
  });

  it("removes the whole tag on Backspace and untags from the chip", () => {
    const tag = mentionToken({ label: "Jane Perera", ref: "person:e1" });
    const first = render(<Harness initial={`Hi ${tag}`} />);
    act(() => {
      fireEvent.change(box(), { target: { value: "Hi Jane Perer" } });
    });
    expect(seen.latest).toBe("Hi ");
    first.unmount();
    render(<Harness initial={`Hi ${tag}`} />);
    fireEvent.click(screen.getByRole("button", { name: /Jane Perera/ }).querySelector("svg") ?? screen.getByLabelText("Untag Jane Perera"));
    expect(seen.latest).toBe("Hi Jane Perera");
  });

  it("stops offering people at 5 tags", () => {
    const five = Array.from({ length: 5 }, (_, i) => mentionToken({ label: `P${i}`, ref: `person:e${i}` })).join(" ");
    render(<Harness initial={five} />);
    type(`${box().value} @j`);
    expect(screen.getByText("You can tag up to 5 people or pages in one post.")).toBeTruthy();
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("tells the writer tagged people are notified", () => {
    render(<Harness />);
    expect(screen.getByText(/People you tag are notified on LinkedIn\./)).toBeTruthy();
  });
});
