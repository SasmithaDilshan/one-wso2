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

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MemberStatus } from "../eventsTypes";
import { storedOrder } from "../lib/leadTypeOrder";
import LeadTypeOrder from "./LeadTypeOrder";

const STATUSES: MemberStatus[] = [
  { name: "Attendees", score: 2, sort_order: 1, priority: 3, enabled: true },
  { name: "Booth", score: 5, sort_order: 2, priority: 2, enabled: true, sf_member_status: "Booth Scan" },
  { name: "Session", score: 10, sort_order: 3, priority: 1, enabled: true, sf_member_status: "Session Attendee" },
  { name: "Workshop", score: 3, sort_order: 4, priority: null, enabled: false },
];

// The rows in order, read from each row's "Move … up" button.
const shown = () =>
  within(screen.getByRole("list", { name: /the one that wins first/ }))
    .getAllByRole("button", { name: /^Move .* up$/ })
    .map((b) => b.getAttribute("aria-label")?.replace(/^Move | up$/g, ""));

describe("LeadTypeOrder", () => {
  it("lists the stored order, any without a place last", () => {
    expect(storedOrder(STATUSES)).toEqual(["Session", "Booth", "Attendees", "Workshop"]);
    render(<LeadTypeOrder statuses={STATUSES} onSave={vi.fn()} />);
    expect(shown()).toEqual(["Session", "Booth", "Attendees", "Workshop"]);
    expect(screen.getByText("(retired)")).toBeTruthy();
    expect(screen.getByText("Campaign status “Booth Scan”")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move Session up" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Save order" })).toHaveProperty("disabled", true);
  });

  it("moves a lead type and saves every one, top first", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<LeadTypeOrder statuses={STATUSES} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Move Attendees up" }));
    expect(shown()).toEqual(["Session", "Attendees", "Booth", "Workshop"]);
    fireEvent.click(screen.getByRole("button", { name: "Save order" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(["Session", "Attendees", "Booth", "Workshop"]));
  });

  it("discards a change, and shows why a save failed", async () => {
    const onSave = vi.fn().mockRejectedValue(new Error("“Webinar” is missing."));
    render(<LeadTypeOrder statuses={STATUSES} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Move Session down" }));
    fireEvent.click(screen.getByText("Discard"));
    expect(shown()).toEqual(["Session", "Booth", "Attendees", "Workshop"]);

    fireEvent.click(screen.getByRole("button", { name: "Move Session down" }));
    fireEvent.click(screen.getByRole("button", { name: "Save order" }));
    expect(await screen.findByText("“Webinar” is missing.")).toBeTruthy();
    expect(shown()).toEqual(["Booth", "Session", "Attendees", "Workshop"]);
  });
});
