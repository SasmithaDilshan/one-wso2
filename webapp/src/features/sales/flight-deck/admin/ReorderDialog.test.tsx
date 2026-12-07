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
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";

// Dragging can't run in the test browser (no layout), so a drop is made by calling the drag library's handler.
const drag = vi.hoisted(() => ({ end: null as null | ((event: { active: { id: number }; over: { id: number } | null }) => void) }));
vi.mock("@dnd-kit/core", async (original) => ({
  ...(await original<typeof import("@dnd-kit/core")>()),
  DndContext: ({ children, onDragEnd }: { children: React.ReactNode; onDragEnd: typeof drag.end }) => {
    drag.end = onDragEnd;
    return <>{children}</>;
  },
}));
vi.mock("@dnd-kit/sortable", async (original) => ({
  ...(await original<typeof import("@dnd-kit/sortable")>()),
  SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useSortable: () => ({ attributes: {}, listeners: {}, setNodeRef: () => undefined, transform: null, transition: undefined, isDragging: false }),
}));

import ReorderDialog from "./ReorderDialog";

const items = [{ id: 1, label: "Alpha", note: "Deck" }, { id: 2, label: "Beta" }, { id: 3, label: "Gamma" }];
const onReorder = vi.fn();
const onClose = vi.fn();
const renderDialog = (list = items) => render(<ReorderDialog title="Reorder the things" text="Drag them." items={list} onReorder={onReorder} onClose={onClose} />);
const names = () => within(screen.getByRole("list")).getAllByRole("listitem").map((r) => r.textContent?.replace(/Drag /, "").replace(/Deck/, "").trim());
const drop = async (active: number, over: number | null) => {
  await act(async () => {
    await drag.end?.({ active: { id: active }, over: over === null ? null : { id: over } });
  });
};

beforeEach(() => {
  [onReorder, onClose].forEach((m) => m.mockReset());
  onReorder.mockResolvedValue(undefined);
});

describe("the reorder list", () => {
  it("lists the items in the order given, each with a handle", () => {
    renderDialog();
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(screen.getByRole("button", { name: "Drag Alpha" })).toBeInTheDocument();
    expect(screen.getByText("Deck")).toBeInTheDocument();
  });

  it("keeps the order the admin chose while the list changes under it: new items at the end, gone ones dropped", async () => {
    const { rerender } = renderDialog();
    await drop(1, 3);
    const again = (list: typeof items) => rerender(<ReorderDialog title="Reorder the things" text="Drag them." items={list} onReorder={onReorder} onClose={onClose} />);
    again([...items, { id: 4, label: "Delta" }]);
    expect(names()).toEqual(["Beta", "Gamma", "Alpha", "Delta"]);
    again([items[0], items[2], { id: 4, label: "Delta" }]);
    expect(names()).toEqual(["Gamma", "Alpha", "Delta"]);
    await drop(4, 3);
    expect(onReorder).toHaveBeenLastCalledWith([4, 3, 1], 4);
  });

  it("saves the new order as soon as an item is dropped, naming the one that moved", async () => {
    renderDialog();
    await drop(1, 3);
    expect(onReorder).toHaveBeenCalledWith([2, 3, 1], 1);
    expect(names()).toEqual(["Beta", "Gamma", "Alpha"]);
  });

  it("does nothing when an item is dropped where it was, or off the list", async () => {
    renderDialog();
    await drop(2, 2);
    await drop(2, null);
    expect(onReorder).not.toHaveBeenCalled();
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("goes back and shows the reason when the save fails, and can be tried again", async () => {
    onReorder.mockRejectedValueOnce(new HttpError("u", 403, JSON.stringify({ message: "Not allowed" })));
    renderDialog();
    await drop(3, 1);
    expect(await screen.findByText("Not allowed")).toBeInTheDocument();
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
    await drop(3, 1);
    expect(onReorder).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Not allowed")).not.toBeInTheDocument();
    expect(names()).toEqual(["Gamma", "Alpha", "Beta"]);
  });

  it("keeps building on what was already saved, drop after drop", async () => {
    renderDialog();
    await drop(1, 3);
    await drop(2, 1);
    expect(onReorder).toHaveBeenLastCalledWith([3, 1, 2], 2);
    expect(names()).toEqual(["Gamma", "Alpha", "Beta"]);
  });

  it("says there is nothing to order with fewer than two", () => {
    renderDialog([items[0]]);
    expect(screen.getByText(/fewer than two/)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("closes with Done", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
