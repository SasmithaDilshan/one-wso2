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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ParCycle } from "../api/types";

type Par2Check = { showsPar2: boolean; isLoading: boolean; error: Error | null; retry: () => void; retrying: boolean };
const retry = vi.fn();
let par2: Par2Check;

vi.mock("../api/useReview360", () => ({ useParShowsPar2: () => par2 }));
vi.mock("../api/useParAdmin", () => ({
  useParAdminTeams: () => ({ data: [], isLoading: false, isError: false, isSuccess: true }),
}));
vi.mock("../api/useParMutations", () => ({ useSetParCycleStatus: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showSuccess: vi.fn(), showError: vi.fn() }),
}));
for (const child of [
  "./ParCompletionKpiTile",
  "./ParCompletionOverview",
  "./ParCycleDatesDialog",
  "./ParLeadReviewTabs",
  "./ParOrgTeamRoster",
  "./ParOrgTeamViewTab",
  "./ParOrgEmployeeViewTab",
  "./ParOrgRejectedReviewsTab",
  "./ParOrgQuotaAllocationsTab",
  "./ParBulkReminderDialog",
  "./ParLeadership360RequestDialog",
  "./ParCycleSettingsDialog",
  "./ParSyncEmployeeDialog",
  "./ParViewReportsDialog",
]) {
  vi.doMock(child, () => ({ default: () => null }));
}

const { default: ParOrgSummary } = await import("./ParOrgSummary");

const cycle = {
  parCycleId: 7,
  parCycleName: "2026 H2",
  parCycleStatus: "OPEN",
  parCycleStartDate: "2026-07-01",
  parCycleEndDate: "2026-12-31",
  parEvaluationEndDate: "2026-12-31",
  parEmployeeDeadline: "2099-01-10",
  parThreeSixtyRatingDeadline: "2099-01-20",
  parLeadDeadline: "2099-01-30",
  parSpecialRatingDeadline: "2099-01-30",
} as ParCycle;

describe("ParOrgSummary: Request Leadership 360°", () => {
  beforeEach(() => {
    retry.mockReset();
    par2 = { showsPar2: true, isLoading: false, error: null, retry, retrying: false };
  });

  it("offers it while an open PAR 2.0 cycle takes 360° feedback", () => {
    render(<ParOrgSummary cycle={cycle} />);
    expect(screen.getByRole("button", { name: "Request Leadership 360°" })).toBeInTheDocument();
  });

  it("says when it couldn't check the cycle, with Retry", async () => {
    const user = userEvent.setup();
    par2 = { ...par2, showsPar2: false, error: new Error("Network error") };
    render(<ParOrgSummary cycle={cycle} />);
    expect(screen.queryByRole("button", { name: "Request Leadership 360°" })).not.toBeInTheDocument();
    expect(
      screen.getByText(/Couldn't check whether Leadership 360° feedback can be requested in this cycle\./),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(retry).toHaveBeenCalled();
  });

  it("says nothing in a cycle that isn't PAR 2.0", () => {
    par2 = { ...par2, showsPar2: false };
    render(<ParOrgSummary cycle={cycle} />);
    expect(screen.queryByRole("button", { name: "Request Leadership 360°" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Couldn't check/)).not.toBeInTheDocument();
  });

  it("says nothing once the 360° deadline has passed", () => {
    par2 = { ...par2, showsPar2: false, error: new Error("Network error") };
    render(<ParOrgSummary cycle={{ ...cycle, parThreeSixtyRatingDeadline: "2020-01-01" }} />);
    expect(screen.queryByText(/Couldn't check/)).not.toBeInTheDocument();
  });
});
