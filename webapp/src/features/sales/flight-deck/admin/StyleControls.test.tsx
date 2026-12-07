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
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CustomStylingInfo } from "../api/flightDeckTypes";
import StyleControls from "./StyleControls";

const onChange = vi.fn();
const show = (value: CustomStylingInfo = {}) => {
  onChange.mockReset();
  return render(<StyleControls label="Title style" sample="My page" value={value} onChange={onChange} />);
};

describe("the style controls", () => {
  it("shows a sample of what the style does", () => {
    show({ color: "#ff0000", fontWeight: "bolder", fontSize: 30 });
    expect(screen.getByLabelText("Sample of Title style")).toHaveTextContent("My page");
    expect(within(screen.getByLabelText("Sample of Title style")).getByText("My page")).toHaveStyle({ color: "#ff0000", fontWeight: "bold", fontSize: "30px" });
  });

  it("turns bold and italic on, and off again by taking them out", async () => {
    const user = userEvent.setup();
    const first = show();
    await user.click(screen.getByRole("button", { name: "Bold Title style" }));
    expect(onChange).toHaveBeenLastCalledWith({ fontWeight: "bolder" });
    await user.click(screen.getByRole("button", { name: "Italic Title style" }));
    expect(onChange).toHaveBeenLastCalledWith({ fontStyle: "italic" });
    first.unmount();
    show({ fontWeight: "bolder", fontStyle: "italic", color: "#111111" });
    expect(screen.getByRole("button", { name: "Bold Title style" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Bold Title style" }));
    expect(onChange).toHaveBeenLastCalledWith({ fontStyle: "italic", color: "#111111" });
  });

  it("sets the text and background colours, and takes each back out with Reset", async () => {
    const user = userEvent.setup();
    const first = show();
    fireEvent.change(screen.getByLabelText("Text colour of Title style"), { target: { value: "#123456" } });
    expect(onChange).toHaveBeenLastCalledWith({ color: "#123456" });
    fireEvent.change(screen.getByLabelText("Background colour of Title style"), { target: { value: "#abcdef" } });
    expect(onChange).toHaveBeenLastCalledWith({ background: "#abcdef" });
    expect(screen.queryByRole("button", { name: /reset the text colour/i })).not.toBeInTheDocument();
    first.unmount();
    show({ color: "#123456", background: "#abcdef" });
    await user.click(screen.getByRole("button", { name: "Reset the text colour of Title style" }));
    expect(onChange).toHaveBeenLastCalledWith({ background: "#abcdef" });
    await user.click(screen.getByRole("button", { name: "Reset the background colour of Title style" }));
    expect(onChange).toHaveBeenLastCalledWith({ color: "#123456" });
  });

  it("offers the sizes and fonts pages have always had, and Default to take one back out", async () => {
    const user = userEvent.setup();
    show({ fontSize: 30, fontFamily: "Arial" });
    await user.click(screen.getByRole("combobox", { name: "Size" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Default", "10px", "15px", "20px", "30px", "40px", "50px", "60px", "70px", "80px", "90px", "100px"]);
    await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Default" }));
    expect(onChange).toHaveBeenLastCalledWith({ fontFamily: "Arial" });
    await user.click(screen.getByRole("combobox", { name: "Font" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Default", "Arial", "Times New Roman", "Courier New", "Ruda"]);
    await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Courier New" }));
    expect(onChange).toHaveBeenLastCalledWith({ fontSize: 30, fontFamily: "Courier New" });
  });

  it("clears the whole style, and only offers to when there is one", async () => {
    const user = userEvent.setup();
    const first = show();
    expect(screen.getByRole("button", { name: "Clear styling" })).toBeDisabled();
    first.unmount();
    show({ color: "#123456", fontSize: 20 });
    await user.click(screen.getByRole("button", { name: "Clear styling" }));
    expect(onChange).toHaveBeenLastCalledWith({});
  });

  it("shows sample words when there is no text yet", () => {
    render(<StyleControls label="Description style" sample="" value={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Sample of Description style")).toHaveTextContent("Sample text");
  });
});
