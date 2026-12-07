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
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";
import type { FlightDeckCustomButton } from "../api/flightDeckTypes";

vi.setConfig({ testTimeout: 20_000 });

// Mocked: the Asgardeo package does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({ buttons: {} as Record<string, unknown>, save: vi.fn(), refetch: vi.fn() }));
vi.mock("../api/useContentButtons", () => ({ useContentButtons: () => mocks.buttons }));
vi.mock("./useStructureAdmin", () => ({ useSaveButtons: () => ({ mutateAsync: mocks.save, isPending: false }) }));

import ButtonsDialog from "./ButtonsDialog";

const b = (id: number, over: Partial<FlightDeckCustomButton> = {}): FlightDeckCustomButton => ({ id, contentId: "5", label: `Button ${id}`, icon: "link", action: "link", actionValue: `https://example.com/${id}`, isVisible: true, order: id - 1, ...over });
const q = (over: Record<string, unknown>) => ({ data: undefined, isPending: false, isError: false, refetch: mocks.refetch, ...over });
const onClose = vi.fn();
const onDone = vi.fn();
const renderDialog = () => render(<ButtonsDialog contentId={5} title="Pitch deck" onClose={onClose} onDone={onDone} />);

beforeEach(() => {
  mocks.buttons = q({ data: [b(1), b(2)] });
  [mocks.save, mocks.refetch, onClose, onDone].forEach((m) => m.mockReset());
  mocks.save.mockResolvedValue(undefined);
  mocks.refetch.mockResolvedValue({ data: [b(1), b(2)] });
});

describe("loading", () => {
  it("waits for the buttons, and offers a retry when they can't load", async () => {
    const user = userEvent.setup();
    mocks.buttons = q({ isPending: true });
    const first = renderDialog();
    expect(screen.getByLabelText("Loading the buttons")).toBeInTheDocument();
    first.unmount();
    mocks.buttons = q({ isError: true });
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});

describe("the buttons dialog", () => {
  it("shows the content's buttons, with nothing to save until something changes", () => {
    renderDialog();
    expect(screen.getByText(/shown with “Pitch deck”/i)).toBeInTheDocument();
    const first = screen.getByRole("group", { name: "Button 1" });
    expect(within(first).getByRole("textbox", { name: /words on the button/i })).toHaveValue("Button 1");
    expect(within(first).getByRole("textbox", { name: /address/i })).toHaveValue("https://example.com/1");
    expect(screen.getByText("Nothing has changed yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("says there are none yet, and adds one", async () => {
    const user = userEvent.setup();
    mocks.buttons = q({ data: [] });
    renderDialog();
    expect(screen.getByText("No buttons yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add button" }));
    const row = screen.getByRole("group", { name: "Button 1" });
    await user.type(within(row).getByRole("textbox", { name: /words on the button/i }), "Download deck");
    await user.click(within(row).getByRole("combobox", { name: /what it does/i }));
    await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Download file" }));
    await user.type(within(row).getByRole("textbox", { name: /download address/i }), "https://example.com/deck.pdf");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(mocks.save).toHaveBeenCalledWith({ remove: [], create: [{ contentId: "5", label: "Download deck", description: "", icon: "none", color: "orange", action: "download", actionValue: "https://example.com/deck.pdf", isVisible: true, order: 0 }], update: [] });
    expect(onDone).toHaveBeenCalledWith("Buttons saved.");
    expect(onClose).toHaveBeenCalled();
  });

  it("says what is wrong, and saves nothing, until the new button is right", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Add button" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Give it words or choose an icon.")).toBeInTheDocument();
    expect(screen.getByText("Add the address.")).toBeInTheDocument();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("changes only what was changed, and hides a button", async () => {
    const user = userEvent.setup();
    renderDialog();
    const first = screen.getByRole("group", { name: "Button 1" });
    const words = within(first).getByRole("textbox", { name: /words on the button/i });
    await user.clear(words);
    await user.type(words, "Renamed");
    await user.click(within(first).getByLabelText(/shown to people/i));
    expect(within(first).getByText("Hidden")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(mocks.save).toHaveBeenCalledWith({ remove: [], create: [], update: [{ id: 1, payload: { label: "Renamed", isVisible: false } }] });
  });

  it("deletes a button, and renumbers the one after it", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Delete button 1" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(mocks.save).toHaveBeenCalledWith({ remove: [1], create: [], update: [{ id: 2, payload: { order: 0 } }] });
  });

  it("shows the reason when saving fails, and the list as it is saved now, so a retry can't add twice", async () => {
    const user = userEvent.setup();
    mocks.save.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "Bad address" })));
    mocks.refetch.mockResolvedValue({ data: [b(1), b(2), b(3, { label: "Saved before the failure" })] });
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Add button" }));
    const row = screen.getByRole("group", { name: "Button 3" });
    await user.type(within(row).getByRole("textbox", { name: /words on the button/i }), "New");
    await user.type(within(row).getByRole("textbox", { name: /^address/i }), "https://example.com/new");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/Bad address.*shows what is saved now/)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Saved before the failure")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("doesn't call the list current, or allow a save, when it can't be read again after a failed save", async () => {
    const user = userEvent.setup();
    mocks.save.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "Bad address" })));
    // The read fails and still carries the list from before the save, which lacks the button that was saved.
    mocks.refetch.mockReset();
    mocks.refetch.mockResolvedValueOnce({ isError: true, data: [b(1), b(2)] });
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Add button" }));
    const row = screen.getByRole("group", { name: "Button 3" });
    await user.type(within(row).getByRole("textbox", { name: /words on the button/i }), "New");
    await user.type(within(row).getByRole("textbox", { name: /^address/i }), "https://example.com/new");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/Bad address.*couldn't be loaded, so it may be out of date/)).toBeInTheDocument();
    expect(screen.queryByText(/shows what is saved now/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(mocks.save).toHaveBeenCalledTimes(1);
    // Reading it again works: the list is replaced by what is saved, and the message says so.
    mocks.refetch.mockResolvedValueOnce({ isError: false, data: [b(1), b(2), b(3, { label: "Saved before the failure" })] });
    await user.click(screen.getByRole("button", { name: "Load the saved list" }));
    expect(await screen.findByText(/Bad address.*shows what is saved now/)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Saved before the failure")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load the saved list" })).not.toBeInTheDocument();
  });

  it("keeps Save off while the list is read again after a failed save, so it can't be sent twice", async () => {
    const user = userEvent.setup();
    mocks.save.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "Bad address" })));
    let finish: (value: unknown) => void = () => undefined;
    mocks.refetch.mockReset();
    mocks.refetch.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Add button" }));
    const row = screen.getByRole("group", { name: "Button 3" });
    await user.type(within(row).getByRole("textbox", { name: /words on the button/i }), "New");
    await user.type(within(row).getByRole("textbox", { name: /^address/i }), "https://example.com/new");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    // The save has failed and the list is still being read.
    const waiting = await screen.findByRole("button", { name: "Saving…" });
    expect(waiting).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(mocks.save).toHaveBeenCalledTimes(1);
    finish({ data: [b(1), b(2), b(3, { label: "Saved before the failure" })] });
    expect(await screen.findByText(/Bad address.*shows what is saved now/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  it("can't be edited while it is busy, and can be again once that is over", async () => {
    const user = userEvent.setup();
    // The dialog is busy while the saved list is read again after a failed save (the save hook is a stand-in here).
    mocks.save.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "Bad address" })));
    let finish: (value: unknown) => void = () => undefined;
    mocks.refetch.mockReset();
    mocks.refetch.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    renderDialog();
    const label = screen.getAllByRole("textbox", { name: /words on the button/i })[0];
    expect(label.closest("[inert]")).toBeNull();
    await user.clear(label);
    await user.type(label, "Renamed");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("button", { name: "Saving…" });
    expect(label.closest("[inert]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Add button" }).closest("[inert]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Delete button 1" }).closest("[inert]")).not.toBeNull();
    finish({ data: [b(1), b(2)] });
    await screen.findByText(/Bad address.*shows what is saved now/);
    await waitFor(() => expect(screen.getAllByRole("textbox", { name: /words on the button/i })[0].closest("[inert]")).toBeNull());
  });

  it("closes with Cancel", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
