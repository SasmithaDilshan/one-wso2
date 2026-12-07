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
import { describe, expect, it, vi } from "vitest";
import RejectCommentDialog from "./RejectCommentDialog";

function renderDialog(open = true) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  render(
    <RejectCommentDialog
      open={open}
      title="Reject evidence?"
      message="Add a comment explaining what to correct."
      confirmLabel="Reject"
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );
  return { onConfirm, onClose };
}

const box = () => screen.getByRole("textbox", { name: /reason for rejection/i });

describe("RejectCommentDialog", () => {
  it("shows the comment box with Reject disabled while it is empty", () => {
    renderDialog();
    expect(screen.getByText("Reject evidence?")).toBeInTheDocument();
    expect(box()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();
  });

  it("keeps Reject disabled for a whitespace-only comment", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.type(box(), "   ");
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();
  });

  it("enables Reject once there is text, and disables it again if cleared", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.type(box(), "Missing screenshots");
    expect(screen.getByRole("button", { name: "Reject" })).toBeEnabled();
    await user.clear(box());
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();
  });

  it("sends the trimmed comment and closes", async () => {
    const user = userEvent.setup();
    const { onConfirm, onClose } = renderDialog();
    await user.type(box(), "  Wrong period  ");
    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith("Wrong period");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Cancel closes without confirming", async () => {
    const user = userEvent.setup();
    const { onConfirm, onClose } = renderDialog();
    await user.type(box(), "text");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("renders nothing while closed", () => {
    renderDialog(false);
    expect(screen.queryByText("Reject evidence?")).not.toBeInTheDocument();
  });
});
