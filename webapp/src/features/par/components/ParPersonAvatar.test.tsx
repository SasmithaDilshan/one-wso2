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

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ParPersonAvatar, { ParPersonPhoto } from "./ParPersonAvatar";

const photo = () => document.querySelector("img");

describe("ParPersonAvatar", () => {
  it("shows the initials until the photo has loaded, then the photo over them", () => {
    render(<ParPersonAvatar src="https://photos.test/ada.jpg">A</ParPersonAvatar>);
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(photo()).toHaveStyle({ opacity: "0" });
    expect(photo()).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(photo()).toHaveAttribute("loading", "lazy");
    fireEvent.load(photo()!);
    expect(photo()).toHaveStyle({ opacity: "1" });
  });

  it("keeps the initials when the photo fails", () => {
    render(<ParPersonAvatar src="https://photos.test/ada.jpg">A</ParPersonAvatar>);
    fireEvent.error(photo()!);
    expect(photo()).toBeNull();
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("starts again for a new address, rather than showing it as loaded or failed", () => {
    const { rerender } = render(<ParPersonAvatar src="https://photos.test/ada.jpg">A</ParPersonAvatar>);
    fireEvent.load(photo()!);
    rerender(<ParPersonAvatar src="https://photos.test/ada-2.jpg">A</ParPersonAvatar>);
    expect(photo()).toHaveStyle({ opacity: "0" });
    fireEvent.error(photo()!);
    rerender(<ParPersonAvatar src="https://photos.test/ada-3.jpg">A</ParPersonAvatar>);
    expect(photo()).toHaveAttribute("src", "https://photos.test/ada-3.jpg");
  });

  it("tries an address again when it comes back, though it failed before", () => {
    const { rerender } = render(<ParPersonAvatar src="https://photos.test/ada.jpg">A</ParPersonAvatar>);
    fireEvent.error(photo()!);
    rerender(<ParPersonAvatar src="https://photos.test/ada-2.jpg">A</ParPersonAvatar>);
    fireEvent.load(photo()!);
    rerender(<ParPersonAvatar src="https://photos.test/ada.jpg">A</ParPersonAvatar>);
    expect(photo()).toHaveAttribute("src", "https://photos.test/ada.jpg");
    expect(photo()).toHaveStyle({ opacity: "0" });
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("is the initials alone without a photo", () => {
    render(<ParPersonAvatar src={undefined}>A</ParPersonAvatar>);
    expect(photo()).toBeNull();
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("takes Avatar's shapes", () => {
    render(
      <ParPersonAvatar variant="rounded" src={undefined}>
        A
      </ParPersonAvatar>,
    );
    expect(screen.getByText("A")).toHaveClass("MuiAvatar-rounded");
  });

  it("has a photo layer of its own for another avatar, the same as its own", () => {
    const { rerender } = render(<ParPersonPhoto src="https://photos.test/ada.jpg" />);
    expect(photo()).toHaveStyle({ opacity: "0" });
    fireEvent.load(photo()!);
    expect(photo()).toHaveStyle({ opacity: "1" });
    fireEvent.error(photo()!);
    expect(photo()).toBeNull();
    rerender(<ParPersonPhoto src={undefined} />);
    expect(photo()).toBeNull();
  });
});
