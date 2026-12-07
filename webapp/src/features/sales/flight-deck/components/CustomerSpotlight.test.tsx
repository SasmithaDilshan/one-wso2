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
import { fireEvent, render } from "@testing-library/react";
import type { FlightDeckTestimonial } from "../api/flightDeckTypes";
import { SpotlightCard } from "./CustomerSpotlight";

const customer = (logoUrl: string): FlightDeckTestimonial => ({ id: 1, name: "Harbourline Bank", logoUrl, websiteUrl: "https://example.com", linkLabel: "Visit", isShareable: true }) as unknown as FlightDeckTestimonial;
const logo = (container: HTMLElement) => container.querySelector("img");

describe("a customer's logo that fails to load", () => {
  it("falls back to the initials, and tries a new logo address for the same customer", () => {
    const { container, rerender } = render(<SpotlightCard t={customer("https://example.com/old.png")} index={0} />);
    expect(logo(container)?.getAttribute("src")).toBe("https://example.com/old.png");
    fireEvent.error(logo(container) as HTMLImageElement);
    expect(logo(container)).toBeNull();
    expect(container.textContent).toContain("HB");
    rerender(<SpotlightCard t={customer("https://example.com/new.png")} index={0} />);
    expect(logo(container)?.getAttribute("src")).toBe("https://example.com/new.png");
  });

  it("keeps the same failed address hidden", () => {
    const { container, rerender } = render(<SpotlightCard t={customer("https://example.com/old.png")} index={0} />);
    fireEvent.error(logo(container) as HTMLImageElement);
    rerender(<SpotlightCard t={customer("https://example.com/old.png")} index={0} />);
    expect(logo(container)).toBeNull();
  });
});
