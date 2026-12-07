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
import { render, screen, within } from "@testing-library/react";
import type { Par360Reviewer, ParCycle } from "../api/types";

const reviewers: Par360Reviewer[] = [
  { reviewerEmail: "sam@example.com", reviewerName: "Sam Perera", reviewStatus: "SHARED", isEmployeeRequested: true, isLeadRequested: false },
  { reviewerEmail: "maya@example.com", reviewerName: "Maya Fernando", reviewStatus: "PENDING", isEmployeeRequested: false, isLeadRequested: true },
  { reviewerEmail: "jordan@example.com", reviewerName: "Jordan Silva", reviewStatus: "SHARED", isEmployeeRequested: false, isLeadRequested: false },
  {
    reviewerEmail: "nora@example.com",
    reviewerName: "Nora Lindqvist",
    reviewStatus: "PENDING",
    isEmployeeRequested: false,
    isLeadRequested: false,
    isAdminRequested: true,
  },
];

vi.mock("@features/my/api/useMeProfile", () => ({
  useMeProfile: () => ({ data: { userInfo: { workEmail: "lead@example.com" } } }),
}));
vi.mock("@features/leave/api/useLeaveData", () => ({
  useLeaveEmployees: () => ({
    data: [{ workEmail: "sam@example.com", firstName: "Sam", lastName: "Perera", employeeThumbnail: "https://photos.test/sam.jpg" }],
  }),
}));
vi.mock("../api/usePar360", () => ({
  useReviewers: () => ({ data: reviewers, isLoading: false, isError: false }),
  useRequestReviewers: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("../api/useLeadHistory", () => ({ useParEmployeeReviews: () => ({ data: [] }) }));
vi.mock("./ParLead360Evidence", () => ({ default: () => null }));
vi.mock("./Leadership360ResultsCard", () => ({ default: () => null }));
vi.mock("./Par360RequestDialog", () => ({ default: () => null }));

const { default: ParLead360ReviewsTab } = await import("./ParLead360ReviewsTab");

const cycle = { parCycleId: 7, parThreeSixtyRatingDeadline: "2999-12-31" } as ParCycle;

describe("ParLead360ReviewsTab", () => {
  it("says who asked each reviewer, PAR admin included, and Voluntary for feedback nobody asked for", () => {
    render(<ParLead360ReviewsTab cycle={cycle} employeeEmail="alex@example.com" leadStatus="DRAFT" leadStatusKnown structured />);
    const row = (name: string) => screen.getByText(name).closest("tr") as HTMLElement;
    expect(within(row("Sam Perera")).getByText("Employee")).toBeInTheDocument();
    expect(within(row("Maya Fernando")).getByText("Lead")).toBeInTheDocument();
    expect(within(row("Jordan Silva")).getByText("Voluntary")).toBeInTheDocument();
    // A Leadership 360° request a PAR admin sent in bulk.
    expect(within(row("Nora Lindqvist")).getByText("PAR admin")).toBeInTheDocument();
    expect(within(row("Nora Lindqvist")).queryByText("Voluntary")).not.toBeInTheDocument();
    expect(screen.queryByText("Offered")).not.toBeInTheDocument();
  });

  it("shows each reviewer's initial, with their photo over it when they have one", () => {
    render(<ParLead360ReviewsTab cycle={cycle} employeeEmail="alex@example.com" leadStatus="DRAFT" leadStatusKnown structured />);
    const sam = screen.getByText("Sam Perera").closest("tr")!.querySelector(".MuiAvatar-root")!;
    expect(sam).toHaveTextContent(/^S$/);
    expect(sam.querySelector("img")).toHaveAttribute("src", "https://photos.test/sam.jpg");
    const maya = screen.getByText("Maya Fernando").closest("tr")!.querySelector(".MuiAvatar-root")!;
    expect(maya).toHaveTextContent(/^M$/);
    expect(maya.querySelector("img")).toBeNull();
  });
});
