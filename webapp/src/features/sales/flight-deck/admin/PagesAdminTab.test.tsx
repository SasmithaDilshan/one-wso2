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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";
import type { FlightDeckPageDetails, FlightDeckRoute } from "../api/flightDeckTypes";

vi.setConfig({ testTimeout: 20_000 });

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
const drop = async (active: number, over: number) => {
  await act(async () => {
    await drag.end?.({ active: { id: active }, over: { id: over } });
  });
};

// Mocked: the Asgardeo package does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({
  routes: {} as Record<string, unknown>,
  details: {} as Record<string, unknown>,
  create: vi.fn(),
  update: vi.fn(),
  move: vi.fn(),
  remove: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("../api/useFlightDeckPages", () => ({ useRoutes: () => mocks.routes, usePageDetails: () => mocks.details }));
vi.mock("./useStructureAdmin", () => ({
  useCreatePage: () => ({ mutateAsync: mocks.create, isPending: false }),
  useUpdatePage: () => ({ mutateAsync: mocks.update, isPending: false }),
  useDeletePage: () => ({ mutateAsync: mocks.remove, isPending: false }),
  useMovePages: () => ({ mutateAsync: mocks.move, isPending: false }),
}));

import PagesAdminTab from "./PagesAdminTab";

const r = (routeId: number, path: string, menuItem: string, children: FlightDeckRoute[] = [], over: Partial<FlightDeckRoute> = {}): FlightDeckRoute => ({ routeId, path, menuItem, routeOrder: routeId, children, isRouteVisible: true, ...over });
const q = (over: Record<string, unknown>) => ({ data: undefined, isPending: false, isError: false, refetch: mocks.refetch, ...over });
const details = (over: Partial<FlightDeckPageDetails> = {}): FlightDeckPageDetails => ({ routeId: 3, title: "Products", description: "All the products", isVisible: true, ...over });

const onMessage = vi.fn();
const renderTab = () => render(<MemoryRouter><PagesAdminTab onMessage={onMessage} /></MemoryRouter>);

beforeEach(() => {
  mocks.routes = q({ data: [r(1, "/", "Home"), r(3, "/products", "Products", [r(4, "/products/api", "API Platform")]), r(2, "/essential", "Essential", [], { isRouteVisible: false })] });
  mocks.details = q({ data: details() });
  [mocks.create, mocks.update, mocks.move, mocks.remove, mocks.refetch, onMessage].forEach((m) => m.mockReset());
  mocks.move.mockResolvedValue(undefined);
  mocks.create.mockResolvedValue(undefined);
  mocks.update.mockResolvedValue(undefined);
  mocks.remove.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("the pages list", () => {
  it("shows every page but Home, with its address and whether it is shown", () => {
    renderTab();
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("Essential")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Hidden")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Products")).toBeInTheDocument();
    expect(within(rows[1]).getByText("/products")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Shown")).toBeInTheDocument();
    expect(within(rows[2]).getByText("API Platform")).toBeInTheDocument();
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
  });

  it("shows loading, an error with a retry, and an empty state", async () => {
    const user = userEvent.setup();
    mocks.routes = q({ isPending: true });
    const first = renderTab();
    expect(screen.getByLabelText("Loading the pages")).toBeInTheDocument();
    first.unmount();
    mocks.routes = q({ isError: true });
    const second = renderTab();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    second.unmount();
    mocks.routes = q({ data: [] });
    renderTab();
    expect(screen.getByText("There are no pages yet.")).toBeInTheDocument();
  });
});

describe("opening a page", () => {
  it("has an Open link on every page, hidden ones too, to the page in a new tab", () => {
    renderTab();
    expect(screen.getByRole("link", { name: "Open Products (opens in a new tab)" })).toHaveAttribute("href", "/sales/flight-deck/library/page?path=%2Fproducts");
    const hidden = screen.getByRole("link", { name: "Open Essential (opens in a new tab)" });
    expect(hidden).toHaveAttribute("href", "/sales/flight-deck/library/page?path=%2Fessential");
    expect(hidden).toHaveAttribute("target", "_blank");
  });
});

describe("searching the pages", () => {
  it("keeps the pages whose name or address has every word typed, with the pages they sit under", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.type(screen.getByRole("textbox", { name: "Search the pages" }), "api");
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Products")).toBeInTheDocument();
    expect(within(rows[1]).getByText("API Platform")).toBeInTheDocument();
    expect(screen.queryByText("Essential")).not.toBeInTheDocument();
  });

  it("matches on the address as well, and says so when nothing matches", async () => {
    const user = userEvent.setup();
    renderTab();
    const box = screen.getByRole("textbox", { name: "Search the pages" });
    await user.type(box, "products/api");
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(2);
    await user.clear(box);
    await user.type(box, "zzz");
    expect(screen.getByText("No page matches that.")).toBeInTheDocument();
    await user.clear(box);
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(3);
  });
});

describe("adding a page", () => {
  it("adds a main page of the menu", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("combobox", { name: "Under" })).toHaveValue("Top level (the menu)");
    await user.type(within(dialog).getByRole("textbox", { name: /menu name/i }), "Case Studies");
    await user.type(within(dialog).getByRole("textbox", { name: /^title/i }), "Case studies");
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(mocks.create).toHaveBeenCalledWith({ parentId: 1, label: "Case Studies", title: "Case studies", isVisible: true });
    expect(onMessage).toHaveBeenCalledWith("Page added.", "success");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("adds a page under another, which the row's own button chooses", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add a page under Products" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("combobox", { name: "Under" })).toHaveValue("Products");
    await user.type(within(dialog).getByRole("textbox", { name: /menu name/i }), "Open Banking");
    await user.type(within(dialog).getByRole("textbox", { name: /^title/i }), "Open Banking");
    await user.type(within(dialog).getByRole("textbox", { name: /description/i }), "Everything for it");
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(mocks.create).toHaveBeenCalledWith({ parentId: 3, label: "Open Banking", title: "Open Banking", description: "Everything for it", isVisible: true });
  });

  it("says what is wrong, and sends nothing, until the form is right", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(within(dialog).getByText("Give it a menu name.")).toBeInTheDocument();
    expect(within(dialog).getByText("Give it a title.")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("refuses a name another page beside it already has", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: /menu name/i }), "essential");
    await user.type(within(dialog).getByRole("textbox", { name: /^title/i }), "Essential again");
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(within(dialog).getByText("A page with that name already exists here.")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("stays open and shows the backend's reason when it refuses", async () => {
    const user = userEvent.setup();
    mocks.create.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "That page can't be used as a parent." })));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: /menu name/i }), "Case Studies");
    await user.type(within(dialog).getByRole("textbox", { name: /^title/i }), "Case studies");
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(await within(dialog).findByText("That page can't be used as a parent.")).toBeInTheDocument();
    expect(onMessage).not.toHaveBeenCalled();
  });

  it("cancels without adding", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("editing a page", () => {
  const openEdit = async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Edit Products" }));
    return { user, dialog: screen.getByRole("dialog") };
  };

  it("shows the page's details, with nothing to save until something changes", async () => {
    const { dialog } = await openEdit();
    expect(within(dialog).getByRole("textbox", { name: /menu name/i })).toHaveValue("Products");
    expect(within(dialog).getByRole("textbox", { name: /^title/i })).toHaveValue("Products");
    expect(within(dialog).getByRole("textbox", { name: /description/i })).toHaveValue("All the products");
    expect(within(dialog).getByText("Nothing has changed yet.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("sends only the description when only it was edited, even if the page was refetched with a newer title", async () => {
    const user = userEvent.setup();
    const { rerender } = renderTab();
    await user.click(screen.getByRole("button", { name: "Edit Products" }));
    const dialog = screen.getByRole("dialog");
    mocks.details = q({ data: details({ title: "Newer title" }) });
    rerender(<MemoryRouter><PagesAdminTab onMessage={onMessage} /></MemoryRouter>);
    const description = within(screen.getByRole("dialog")).getByRole("textbox", { name: /description/i });
    await user.clear(description);
    await user.type(description, "A new description");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { description: "A new description" } });
  });

  it("saves only the title it changed, and leaves the address alone", async () => {
    const { user, dialog } = await openEdit();
    const title = within(dialog).getByRole("textbox", { name: /^title/i });
    await user.clear(title);
    await user.type(title, "Our products");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { title: "Our products" } });
    expect(onMessage).toHaveBeenCalledWith("Changes saved.", "success");
  });

  it("warns that renaming changes the address, and sends the new one", async () => {
    const { user, dialog } = await openEdit();
    const name = within(dialog).getByRole("textbox", { name: /menu name/i });
    await user.clear(name);
    await user.type(name, "Our Products");
    expect(within(dialog).getByText("/our-products")).toBeInTheDocument();
    expect(within(dialog).getByText(/links people saved to the old addresses will stop working/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { menuItem: "Our Products", label: "our-products", routePath: "/our-products" } });
  });

  it("works out a sub-page's new address from its parent", async () => {
    const user = userEvent.setup();
    renderTab();
    mocks.details = q({ data: details({ title: "API Platform" }) });
    await user.click(screen.getByRole("button", { name: "Edit API Platform" }));
    const dialog = screen.getByRole("dialog");
    const name = within(dialog).getByRole("textbox", { name: /menu name/i });
    await user.clear(name);
    await user.type(name, "APIs");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 4, payload: { menuItem: "APIs", label: "apis", routePath: "/products/apis" } });
  });

  it("turns the sub-page cards off", async () => {
    const { user, dialog } = await openEdit();
    await user.click(within(dialog).getByLabelText(/show the cards of the pages under it/i));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { isVisible: false } });
  });

  it("refuses a name a page beside it has, but not its own", async () => {
    const { user, dialog } = await openEdit();
    const name = within(dialog).getByRole("textbox", { name: /menu name/i });
    await user.clear(name);
    await user.type(name, "Essential");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(within(dialog).getByText("A page with that name already exists here.")).toBeInTheDocument();
    await user.clear(name);
    await user.type(name, "products");
    expect(within(dialog).queryByText("A page with that name already exists here.")).not.toBeInTheDocument();
  });

  it("stays open and shows the backend's reason when it refuses", async () => {
    mocks.update.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "A page with that name already exists here." })));
    const { user, dialog } = await openEdit();
    const title = within(dialog).getByRole("textbox", { name: /^title/i });
    await user.clear(title);
    await user.type(title, "Other");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await within(dialog).findByText("A page with that name already exists here.")).toBeInTheDocument();
  });

  it("waits for the page's details, and offers a retry when they can't load", async () => {
    const user = userEvent.setup();
    mocks.details = q({ isPending: true });
    renderTab();
    await user.click(screen.getByRole("button", { name: "Edit Products" }));
    expect(screen.getByLabelText("Loading the page")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    mocks.details = q({ isError: true });
    await user.click(screen.getByRole("button", { name: "Edit Products" }));
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});

describe("hiding and deleting", () => {
  it("hides a shown page, and shows a hidden one", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Hide Products" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { isRouteVisible: false } });
    expect(onMessage).toHaveBeenCalledWith(expect.stringMatching(/page hidden, with the pages directly under it/i), "success");
    await user.click(screen.getByRole("button", { name: "Show Essential" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 2, payload: { isRouteVisible: true } });
    expect(onMessage).toHaveBeenLastCalledWith(expect.stringMatching(/shown again/i), "success");
  });

  it("keeps a page busy until its own request finishes, even when another one finishes first", async () => {
    const user = userEvent.setup();
    let finishFirst: () => void = () => {};
    mocks.update.mockReset();
    mocks.update.mockImplementationOnce(() => new Promise<void>((resolve) => { finishFirst = resolve; })).mockResolvedValue(undefined);
    renderTab();
    await user.click(screen.getByRole("button", { name: "Hide Products" }));
    expect(screen.getByRole("button", { name: "Move Products" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Show Essential" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "Move Products" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Essential" })).toBeEnabled();
    finishFirst();
    await waitFor(() => expect(screen.getByRole("button", { name: "Move Products" })).toBeEnabled());
  });

  it("says why when it can't hide one", async () => {
    const user = userEvent.setup();
    mocks.update.mockRejectedValueOnce(new HttpError("u", 403, JSON.stringify({ message: "Not allowed" })));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Hide Products" }));
    expect(onMessage).toHaveBeenCalledWith("Not allowed", "error");
  });

  it("keeps the delete warning up to date while it is open, and turns Delete off when the page is gone", async () => {
    const user = userEvent.setup();
    const { rerender } = renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Essential" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByText(/pages? under it/)).not.toBeInTheDocument();
    mocks.routes = q({ data: [r(1, "/", "Home"), r(3, "/products", "Products", [r(4, "/products/api", "API Platform")]), r(2, "/essential", "Essential", [r(7, "/essential/new", "New")], { isRouteVisible: false })] });
    rerender(<MemoryRouter><PagesAdminTab onMessage={onMessage} /></MemoryRouter>);
    expect(within(screen.getByRole("dialog")).getByText(/with the 1 page under it/)).toBeInTheDocument();
    mocks.routes = q({ data: [r(1, "/", "Home")] });
    rerender(<MemoryRouter><PagesAdminTab onMessage={onMessage} /></MemoryRouter>);
    expect(within(screen.getByRole("dialog")).getByText(/not there any more/)).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" })).toBeDisabled();
  });

  it("asks before deleting, naming the pages that go with it", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Products" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/with the 1 page under it/)).toBeInTheDocument();
    expect(within(dialog).getByText(/can't be undone/)).toBeInTheDocument();
    expect(mocks.remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(mocks.remove).toHaveBeenCalledWith({ routeId: 3 });
    expect(onMessage).toHaveBeenCalledWith("Page deleted.", "success");
  });

  it("doesn't mention pages below one that has none", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Essential" }));
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/pages? under it/);
  });

  it("backs out of deleting", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Products" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the dialog and says why when deleting fails", async () => {
    const user = userEvent.setup();
    mocks.remove.mockRejectedValueOnce(new Error("nope"));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Products" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Couldn't delete it. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("putting pages in order", () => {
  beforeEach(() => {
    mocks.routes = q({ data: [r(1, "/", "Home"), r(3, "/products", "Products", [r(4, "/products/api", "API Platform"), r(5, "/products/ob", "Open Banking"), r(6, "/products/ai", "AI")]), r(2, "/essential", "Essential"), r(7, "/events", "Events")] });
  });

  it("reorders the pages of the menu, and sends 1, 2, 3… from the top", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Reorder pages" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Reorder the menu")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Essential", "Products", "Events"]);
    await drop(7, 2);
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 7, payload: { reorderRoutes: [{ routeId: 7, routeOrder: 1 }, { routeId: 2, routeOrder: 2 }, { routeId: 3, routeOrder: 3 }] } });
  });

  it("reorders the pages under one page, and only offers it where there are two or more", async () => {
    const user = userEvent.setup();
    renderTab();
    expect(screen.queryByRole("button", { name: "Reorder the pages under Essential" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reorder the pages under Products" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(3);
    await drop(6, 4);
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 6, payload: { reorderRoutes: [{ routeId: 6, routeOrder: 1 }, { routeId: 4, routeOrder: 2 }, { routeId: 5, routeOrder: 3 }] } });
  });

  it("lists pages by their own order, not by id, and sends the order after a drop", async () => {
    mocks.routes = q({ data: [r(1, "/", "Home"), r(3, "/products", "Products", [r(4, "/products/api", "API Platform", [], { routeOrder: 3 }), r(5, "/products/ob", "Open Banking", [], { routeOrder: 1 }), r(6, "/products/ai", "AI", [], { routeOrder: 2 })], { routeOrder: 1 }), r(2, "/essential", "Essential", [], { routeOrder: 2 }), r(7, "/events", "Events", [], { routeOrder: 3 })] });
    const user = userEvent.setup();
    const { unmount } = renderTab();
    await user.click(screen.getByRole("button", { name: "Reorder pages" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Products", "Essential", "Events"]);
    await drop(7, 3);
    expect(mocks.update).toHaveBeenLastCalledWith({ routeId: 7, payload: { reorderRoutes: [{ routeId: 7, routeOrder: 1 }, { routeId: 3, routeOrder: 2 }, { routeId: 2, routeOrder: 3 }] } });
    unmount();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Reorder the pages under Products" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Open Banking", "AI", "API Platform"]);
    await drop(4, 5);
    expect(mocks.update).toHaveBeenLastCalledWith({ routeId: 4, payload: { reorderRoutes: [{ routeId: 4, routeOrder: 1 }, { routeId: 5, routeOrder: 2 }, { routeId: 6, routeOrder: 3 }] } });
  });

  it("marks hidden pages in the list, and shows why when the save is refused", async () => {
    const user = userEvent.setup();
    mocks.routes = q({ data: [r(2, "/essential", "Essential", [], { isRouteVisible: false }), r(3, "/products", "Products")] });
    mocks.update.mockRejectedValueOnce(new HttpError("u", 403, JSON.stringify({ message: "Not allowed" })));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Reorder pages" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Hidden")).toBeInTheDocument();
    await drop(3, 2);
    expect(await within(dialog).findByText("Not allowed")).toBeInTheDocument();
  });

  it("has nothing to reorder with fewer than two main pages", () => {
    mocks.routes = q({ data: [r(2, "/essential", "Essential")] });
    renderTab();
    expect(screen.getByRole("button", { name: "Reorder pages" })).toBeDisabled();
  });
});

describe("styling a page's title and description", () => {
  const openEdit = async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Edit Products" }));
    return { user, dialog: screen.getByRole("dialog") };
  };

  it("shows how the title and description are styled now, and has nothing to save until that changes", async () => {
    mocks.details = q({ data: details({ customPageTheme: { title: { color: "#ff0000", fontWeight: "bolder" }, description: { fontSize: 20 } } }) });
    const { dialog } = await openEdit();
    expect(within(dialog).getByRole("button", { name: "Bold Title style" })).toHaveAttribute("aria-pressed", "true");
    expect(within(dialog).getByLabelText("Text colour of Title style")).toHaveValue("#ff0000");
    expect(within(within(dialog).getByRole("group", { name: "Description style" })).getByRole("combobox", { name: "Size" })).toHaveTextContent("20px");
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("saves a new title style, keeping everything else stored with the page", async () => {
    mocks.details = q({ data: details({ customPageTheme: { cropSizing: { width: 1, height: 2, x: 3, y: 4 }, description: { fontSize: 20 } } }) });
    const { user, dialog } = await openEdit();
    await user.click(within(dialog).getByRole("button", { name: "Italic Title style" }));
    fireEvent.change(within(dialog).getByLabelText("Text colour of Title style"), { target: { value: "#00aa00" } });
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { customPageTheme: { cropSizing: { width: 1, height: 2, x: 3, y: 4 }, description: { fontSize: 20 }, title: { fontStyle: "italic", color: "#00aa00" } } } });
  });

  it("clears a style", async () => {
    mocks.details = q({ data: details({ customPageTheme: { title: { color: "#ff0000" } } }) });
    const { user, dialog } = await openEdit();
    await user.click(within(dialog).getAllByRole("button", { name: "Clear styling" })[0]);
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 3, payload: { customPageTheme: {} } });
  });

  it("styles a new page as it is added", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: /menu name/i }), "Case Studies");
    await user.type(within(dialog).getByRole("textbox", { name: /^title/i }), "Case studies");
    await user.click(within(dialog).getByRole("button", { name: "Bold Title style" }));
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(mocks.create).toHaveBeenCalledWith({ parentId: 1, label: "Case Studies", title: "Case studies", customPageTheme: { title: { fontWeight: "bolder" } }, isVisible: true });
  });

  it("adds a page with no styling when none was chosen", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add page" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: /menu name/i }), "Case Studies");
    await user.type(within(dialog).getByRole("textbox", { name: /^title/i }), "Case studies");
    await user.click(within(dialog).getByRole("button", { name: "Add page" }));
    expect(mocks.create.mock.calls[0][0]).not.toHaveProperty("customPageTheme");
  });
});

describe("moving pages", () => {
  beforeEach(() => {
    mocks.routes = q({ data: [r(1, "/", "Home"), r(3, "/products", "Products", [r(4, "/products/api", "API Platform"), r(5, "/products/ob", "Open Banking")]), r(2, "/essential", "Essential", [r(7, "/essential/api", "API again")]), r(8, "/events", "Events")] });
  });
  const pick = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, name: string) => {
    await user.click(within(dialog).getByRole("combobox", { name: "Move under" }));
    await user.click(await screen.findByRole("option", { name }));
  };

  it("drops a destination that leaves the page list, and won't move anything to it", async () => {
    const user = userEvent.setup();
    const { rerender } = renderTab();
    await user.click(screen.getByRole("button", { name: "Move Open Banking" }));
    const dialog = screen.getByRole("dialog");
    await pick(user, dialog, "Events");
    expect(within(dialog).getByRole("button", { name: "Move page" })).toBeEnabled();
    mocks.routes = q({ data: [r(1, "/", "Home"), r(3, "/products", "Products", [r(4, "/products/api", "API Platform"), r(5, "/products/ob", "Open Banking")]), r(2, "/essential", "Essential", [r(7, "/essential/api", "API again")])] });
    rerender(<MemoryRouter><PagesAdminTab onMessage={onMessage} /></MemoryRouter>);
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Move page" })).toBeDisabled();
    expect(within(screen.getByRole("dialog")).queryByLabelText("What moves")).not.toBeInTheDocument();
    expect(mocks.move).not.toHaveBeenCalled();
  });

  it("moves a page under another, showing its new address and the warning first", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Open Banking" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Move “Open Banking”")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Move page" })).toBeDisabled();
    await pick(user, dialog, "Events");
    expect(within(dialog).getByLabelText("What moves")).toHaveTextContent("/products/ob → /events/ob");
    expect(within(dialog).getByText(/links people saved to the old addresses will stop working/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Move page" }));
    expect(mocks.move).toHaveBeenCalledWith({ newParentId: 8, routeIds: [5] });
    expect(onMessage).toHaveBeenCalledWith("Page moved.", "success");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("narrows the pages to move under by every word typed, in any order", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Essential" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("combobox", { name: "Move under" }), "api products");
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Products › API Platform"]);
  });

  it("moves a page to the top of the menu", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Open Banking" }));
    const dialog = screen.getByRole("dialog");
    await pick(user, dialog, "Top level (the menu)");
    expect(within(dialog).getByLabelText("What moves")).toHaveTextContent("/products/ob → /ob");
    await user.click(within(dialog).getByRole("button", { name: "Move page" }));
    expect(mocks.move).toHaveBeenCalledWith({ newParentId: 1, routeIds: [5] });
  });

  it("says how many pages go with the one that moves", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Products" }));
    const dialog = screen.getByRole("dialog");
    await pick(user, dialog, "Events");
    expect(within(dialog).getByLabelText("What moves")).toHaveTextContent("with the 2 pages under it");
  });

  it("doesn't offer the page itself, the pages under it, or the place it already is", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Products" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("combobox", { name: "Move under" }));
    const options = within(await screen.findByRole("listbox")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Essential", "Essential › API again", "Events"]);
  });

  it("stops a move onto a page that has the same address part, and says which", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move API Platform" }));
    const dialog = screen.getByRole("dialog");
    await pick(user, dialog, "Essential");
    expect(within(dialog).getByText(/already has a page with the same address part \(api\)/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Moving changes these addresses/)).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Move page" })).toBeDisabled();
  });

  it("counts only the sub-pages that go with a page when one of them is moved on its own too", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByLabelText("Select Products"));
    await user.click(screen.getByLabelText("Select API Platform"));
    await user.click(screen.getByRole("button", { name: "Move selected (2)" }));
    const dialog = screen.getByRole("dialog");
    await pick(user, dialog, "Events");
    const list = within(dialog).getByLabelText("What moves");
    expect(list).toHaveTextContent("/products → /events/products (with the 1 page under it)");
    expect(list).toHaveTextContent("/products/api → /events/api");
  });

  it("moves several ticked pages together", async () => {
    const user = userEvent.setup();
    renderTab();
    expect(screen.getByRole("button", { name: "Move selected (0)" })).toBeDisabled();
    await user.click(screen.getByLabelText("Select API Platform"));
    await user.click(screen.getByLabelText("Select Open Banking"));
    await user.click(screen.getByRole("button", { name: "Move selected (2)" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Move 2 pages")).toBeInTheDocument();
    await pick(user, dialog, "Events");
    expect(within(dialog).getByLabelText("What moves")).toHaveTextContent("/events/api");
    await user.click(within(dialog).getByRole("button", { name: "Move pages" }));
    expect(mocks.move).toHaveBeenCalledWith({ newParentId: 8, routeIds: [4, 5] });
    expect(onMessage).toHaveBeenCalledWith("Pages moved.", "success");
    expect(screen.getByRole("button", { name: "Move selected (0)" })).toBeDisabled();
  });

  it("stays open and shows the backend's reason when it refuses", async () => {
    const user = userEvent.setup();
    mocks.move.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "A page can't be moved under itself or one of its own sub-pages." })));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Open Banking" }));
    const dialog = screen.getByRole("dialog");
    await pick(user, dialog, "Events");
    await user.click(within(dialog).getByRole("button", { name: "Move page" }));
    expect(await within(dialog).findByText("A page can't be moved under itself or one of its own sub-pages.")).toBeInTheDocument();
    expect(onMessage).not.toHaveBeenCalled();
  });

  it("cancels without moving", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Move Open Banking" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(mocks.move).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
