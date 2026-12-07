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
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FlightDeckRoute } from "../api/flightDeckTypes";
import PageDrill from "./PageDrill";

const r = (routeId: number, path: string, menuItem: string, children: FlightDeckRoute[] = []): FlightDeckRoute => ({ routeId, path, menuItem, routeOrder: routeId, children });
const tree = [r(1, "/a", "A", [r(2, "/a/b", "B", [r(4, "/a/b/d", "D"), r(5, "/a/b/e", "E", [r(8, "/a/b/e/h", "H")])]), r(3, "/a/c", "C")]), r(9, "/z", "Z")];

function Harness({ onChange }: { onChange: (path: string) => void }) {
  const [value, setValue] = useState("");
  return <PageDrill tree={tree} value={value} onChange={(p) => { setValue(p); onChange(p); }} />;
}

const pick = async (user: ReturnType<typeof userEvent.setup>, dropdown: string, option: string) => {
  await user.click(screen.getByRole("combobox", { name: dropdown }));
  await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};

describe("PageDrill", () => {
  it("steps down A, B, E and H, and back up", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect(screen.queryByRole("combobox", { name: "Pages under the area" })).not.toBeInTheDocument();

    await pick(user, "Area", "A");
    expect(onChange).toHaveBeenLastCalledWith("/a");
    await pick(user, "Pages under the area", "B");
    expect(onChange).toHaveBeenLastCalledWith("/a/b");
    expect(screen.getByText("In: A")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Area" })).toHaveTextContent("B");

    await pick(user, "Pages under the area", "E");
    expect(onChange).toHaveBeenLastCalledWith("/a/b/e");
    expect(screen.getByText("In: A › B")).toBeInTheDocument();
    await pick(user, "Pages under the area", "H");
    expect(onChange).toHaveBeenLastCalledWith("/a/b/e/h");
    expect(screen.getByRole("combobox", { name: "Pages under the area" })).toHaveTextContent("H");

    await user.click(screen.getByRole("button", { name: "Back up one level" }));
    expect(onChange).toHaveBeenLastCalledWith("/a/b");
    expect(screen.getByText("In: A")).toBeInTheDocument();
  });

  it("choosing 'All of' a page widens the choice to that page", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await pick(user, "Area", "A");
    await pick(user, "Pages under the area", "B");
    await pick(user, "Area", "All of A");
    expect(onChange).toHaveBeenLastCalledWith("/a");
    await pick(user, "Area", "All areas");
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});
