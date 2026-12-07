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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mutate = vi.fn();
vi.mock("../api/useParMutations", () => ({
  useSendBulkReminder: () => ({ mutate, isPending: false, isError: false }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showSuccess: vi.fn(), showError: vi.fn() }),
}));

const { default: ParBulkReminderDialog } = await import("./ParBulkReminderDialog");

describe("ParBulkReminderDialog", () => {
  it("sends the 360° reminder, saying who gets it", async () => {
    const user = userEvent.setup();
    render(<ParBulkReminderDialog open onClose={() => {}} />);
    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "360° Reminder" }));
    expect(
      screen.getByText(
        "If you send 360° reminders, employees who haven't yet responded to their 360° feedback requests will " +
          "receive a reminder. Do you wish to continue?",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(mutate).toHaveBeenCalledWith("360", expect.anything());
  });

  it("still sends the employee reminder", async () => {
    const user = userEvent.setup();
    mutate.mockClear();
    render(<ParBulkReminderDialog open onClose={() => {}} />);
    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Employee Reminder" }));
    expect(screen.queryByText(/If you send 360° reminders/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(mutate).toHaveBeenCalledWith("employee", expect.anything());
  });
});
