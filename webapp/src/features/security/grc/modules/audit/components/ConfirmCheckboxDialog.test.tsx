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

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import ConfirmCheckboxDialog from "./ConfirmCheckboxDialog";

function renderDialog(open = true) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const utils = render(
    <ConfirmCheckboxDialog
      open={open}
      title="Approve evidence?"
      message="Are you sure you want to approve?"
      checkboxLabel="I confirm I want to approve"
      confirmLabel="Approve"
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );
  return { onConfirm, onClose, ...utils };
}

describe("ConfirmCheckboxDialog", () => {
  it("shows the title and message, with Confirm disabled until the box is ticked", () => {
    renderDialog();
    expect(screen.getByText("Approve evidence?")).toBeInTheDocument();
    expect(screen.getByText("Are you sure you want to approve?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("enables Confirm once ticked and disables it again when unticked", async () => {
    const user = userEvent.setup();
    renderDialog();
    const box = screen.getByRole("checkbox", { name: "I confirm I want to approve" });
    await user.click(box);
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    await user.click(box);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("does not confirm while the box is unticked", () => {
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirms once and closes after the box is ticked", async () => {
    const user = userEvent.setup();
    const { onConfirm, onClose } = renderDialog();
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Cancel closes without confirming", async () => {
    const user = userEvent.setup();
    const { onConfirm, onClose } = renderDialog();
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("renders nothing while closed", () => {
    renderDialog(false);
    expect(screen.queryByText("Approve evidence?")).not.toBeInTheDocument();
  });

  it("clears the tick when it is reopened", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(true)}>reopen</button>
          <ConfirmCheckboxDialog
            open={open}
            title="Submit?"
            message="m"
            checkboxLabel="tick"
            confirmLabel="Submit"
            onConfirm={() => {}}
            onClose={() => setOpen(false)}
          />
        </>
      );
    }
    render(<Harness />);
    await user.click(screen.getByRole("checkbox", { name: "tick" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(screen.queryByText("Submit?")).not.toBeInTheDocument());
    await user.click(screen.getByText("reopen"));
    expect(await screen.findByRole("checkbox", { name: "tick" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });
});

describe("ConfirmCheckboxDialog double activation", () => {
  it("confirms only once when Confirm is clicked twice before the dialog unmounts", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog(); // onClose is a mock, so the dialog stays open
    await user.click(screen.getByRole("checkbox", { name: "I confirm I want to approve" }));
    const button = screen.getByRole("button", { name: "Approve" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
