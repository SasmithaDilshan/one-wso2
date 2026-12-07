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

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import FrameworkControlsDialog from "./FrameworkControlsDialog";
import FrameworkManageCard from "./FrameworkManageCard";
import type { AuditFramework } from "@features/security/grc/modules/audit/types/audit";

vi.mock("@features/security/grc/modules/audit/api/useGetFrameworkControls", () => ({
  useGetFrameworkControls: () => ({
    data: [
      {
        id: 1, frameworkId: 3, controlNumber: "C-1", description: "First control", evidenceRequirement: null,
        requirementType: "DESIGN", controlType: "NON_CONFIG", scope: "COMMON", version: 1, isCurrent: true,
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

const ACTIVE: AuditFramework = { id: 3, name: "SOC 2", status: "ACTIVE" };
const ARCHIVED: AuditFramework = { id: 3, name: "SOC 2", status: "ARCHIVED" };

function renderCard(canManage: boolean) {
  const handlers = { onEdit: vi.fn(), onArchiveToggle: vi.fn(), onDelete: vi.fn(), onViewControls: vi.fn() };
  render(<FrameworkManageCard framework={ACTIVE} audits={[]} canManage={canManage} {...handlers} />);
  return handlers;
}

function renderDialog(framework: AuditFramework, canManage: boolean) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <FrameworkControlsDialog framework={framework} canManage={canManage} onClose={vi.fn()} onNotify={vi.fn()} />
    </QueryClientProvider>,
  );
}

describe("FrameworkManageCard", () => {
  it("opens the controls when the card is clicked", async () => {
    const user = userEvent.setup();
    const h = renderCard(true);
    await user.click(screen.getByRole("button", { name: "View controls of SOC 2" }));
    expect(h.onViewControls).toHaveBeenCalledTimes(1);
  });

  it("does not open the controls when the actions menu is used", async () => {
    const user = userEvent.setup();
    const h = renderCard(true);
    await user.click(screen.getByRole("button", { name: "Actions for SOC 2" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit framework" }));
    expect(h.onEdit).toHaveBeenCalledTimes(1);
    expect(h.onViewControls).not.toHaveBeenCalled();
  });

  it("keeps the actions button outside the card's click target", () => {
    renderCard(true);
    const open = screen.getByRole("button", { name: "View controls of SOC 2" });
    expect(open).not.toContainElement(screen.getByRole("button", { name: "Actions for SOC 2" }));
  });

  it("offers no actions menu without the privilege", () => {
    renderCard(false);
    expect(screen.queryByRole("button", { name: "Actions for SOC 2" })).not.toBeInTheDocument();
  });
});

describe("FrameworkControlsDialog", () => {
  it("shows Add control and Upload CSV for a manager on an active framework", () => {
    renderDialog(ACTIVE, true);
    expect(screen.getByText("C-1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add control/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /upload csv/i })).toBeInTheDocument();
  });

  it("hides Add control and Upload CSV without the manage privilege", () => {
    renderDialog(ACTIVE, false);
    expect(screen.getByText("C-1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add control/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /upload csv/i })).not.toBeInTheDocument();
  });

  it("hides Add control and Upload CSV on an archived framework", () => {
    renderDialog(ARCHIVED, true);
    expect(screen.queryByRole("button", { name: /add control/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /upload csv/i })).not.toBeInTheDocument();
  });
});
