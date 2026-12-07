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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  emails: [] as string[],
  pending: false,
  error: false,
  saving: false,
  save: vi.fn(),
  saveAsync: vi.fn(),
  success: vi.fn(),
}));
vi.mock("../api/budgetApi", () => ({
  useSpecialApprovers: () => ({
    data: state.pending || state.error ? undefined : state.emails,
    isPending: state.pending,
    isPlaceholderData: false,
    isError: state.error,
    isFetching: false,
    error: new Error("Server said no"),
    refetch: vi.fn(),
  }),
  useSaveSpecialApprovers: () => ({ mutate: state.save, mutateAsync: state.saveAsync, isPending: state.saving }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: state.success, showError: vi.fn() }) }));
vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => (e: string) => (e === "l@example.com" ? { fullName: "Lena Leader" } : {}) }));
vi.mock("../components/PersonPicker", () => ({
  default: ({ label, onChange }: { label: string; onChange: (p: { email: string; name: string }) => void }) => (
    <button type="button" aria-label={label} onClick={() => onChange({ email: "New@Example.com", name: "Nia New" })} />
  ),
}));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import SpecialApproversSettings from "./SpecialApproversSettings";

const draw = (url = "/") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <SpecialApproversSettings />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.emails = ["l@example.com"];
  state.pending = false;
  state.error = false;
  state.saving = false;
  state.save.mockReset();
  state.saveAsync.mockReset().mockResolvedValue({});
  state.success.mockReset();
});

describe("SpecialApproversSettings", () => {
  it("brings the section into view when the link names it", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    draw("/#special-approvers");
    expect(scroll).toHaveBeenCalled();
  });

  it("lists the people, named from the directory", () => {
    draw();
    expect(screen.getByText("Lena Leader")).toBeInTheDocument();
    expect(screen.getByText("l@example.com")).toBeInTheDocument();
  });

  it("adds a person by replacing the whole list, in lower case", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Add Special Approver" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Person" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(state.save.mock.calls[0][0]).toEqual({ emails: ["l@example.com", "new@example.com"] });
  });

  it("clears the missing-person error once a person is chosen", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Add Special Approver" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(dialog).toHaveTextContent("Choose a person.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Person" }));
    expect(dialog).not.toHaveTextContent("Choose a person.");
  });

  it("asks for a person first", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Add Special Approver" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add" }));
    expect(state.save).not.toHaveBeenCalled();
    expect(screen.getByText("Choose a person.")).toBeInTheDocument();
  });

  it("removes a person after a confirmation, sending the rest", () => {
    state.emails = ["l@example.com", "m@example.com"];
    draw();
    const row = screen.getByText("Lena Leader").closest("tr") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Remove" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove" }));
    expect(state.saveAsync).toHaveBeenCalledWith({ emails: ["m@example.com"] });
  });

  it("disables Add and Remove while a save is in flight, so two quick edits cannot overwrite each other", () => {
    state.saving = true;
    draw();
    expect(screen.getByRole("button", { name: "Add Special Approver" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
  });

  it("disables Add at 20 people and says why", () => {
    state.emails = Array.from({ length: 20 }, (_, i) => `p${i}@example.com`);
    draw();
    const add = screen.getByRole("button", { name: "Add Special Approver" });
    expect(add).toBeDisabled();
    expect(add).toHaveAttribute("title", "The list holds up to 20 people.");
  });

  it("shows an empty state, a loading state and a failed state", () => {
    state.emails = [];
    const empty = draw();
    expect(screen.getByText("No Special Approvers Yet")).toBeInTheDocument();
    empty.unmount();
    state.pending = true;
    const loading = draw();
    expect(screen.queryByText("No Special Approvers Yet")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Special Approver" })).toBeDisabled();
    loading.unmount();
    state.pending = false;
    state.error = true;
    draw();
    expect(screen.getByText(/the special approvers/i)).toBeInTheDocument();
    // The query may still hold the list from before a save: nothing is added to it until a read succeeds.
    expect(screen.getByRole("button", { name: "Add Special Approver" })).toBeDisabled();
  });
});
