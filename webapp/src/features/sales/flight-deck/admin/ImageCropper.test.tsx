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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import ImageCropper from "./ImageCropper";

const onChange = vi.fn();

beforeEach(() => {
  onChange.mockReset();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
});
afterEach(() => vi.restoreAllMocks());

const loaded = () => {
  const view = render(<ImageCropper src="https://img.example.com/a.png" value={null} onChange={onChange} />);
  const img = view.container.querySelector("img") as HTMLImageElement;
  Object.defineProperty(img, "naturalWidth", { value: 1200, configurable: true });
  Object.defineProperty(img, "naturalHeight", { value: 800, configurable: true });
  fireEvent.load(img);
  return screen.getByRole("group", { name: /arrow keys/ });
};

describe("positioning the crop by keyboard", () => {
  it("can be reached by keyboard and says so", () => {
    expect(loaded()).toHaveAttribute("tabindex", "0");
  });

  it("moves the picture with the arrow keys, further with Shift, and does nothing for other keys", () => {
    const box = loaded();
    const zoomIn = screen.getByRole("slider", { name: "Zoom the picture" });
    fireEvent.change(zoomIn, { target: { value: "2" } });
    onChange.mockClear();
    fireEvent.keyDown(box, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledTimes(1);
    const first = onChange.mock.calls[0][0];
    fireEvent.keyDown(box, { key: "ArrowRight", shiftKey: true });
    const second = onChange.mock.calls[1][0];
    expect(second.x).not.toBe(first.x);
    onChange.mockClear();
    fireEvent.keyDown(box, { key: "a" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("stops the page from scrolling when an arrow key moves the picture", () => {
    const box = loaded();
    fireEvent.change(screen.getByRole("slider", { name: "Zoom the picture" }), { target: { value: "2" } });
    const event = createEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent(box, event);
    expect(event.defaultPrevented).toBe(true);
  });
});
