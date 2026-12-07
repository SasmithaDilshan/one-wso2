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
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";
import type { FlightDeckTestimonial } from "../api/flightDeckTypes";
import { LINK_LABELS } from "./testimonialAdmin";

vi.setConfig({ testTimeout: 20_000 });

// Mocked: the Asgardeo package does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({
  list: {} as Record<string, unknown>,
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("../api/useFlightDeckHome", () => ({ useTestimonials: () => mocks.list }));
vi.mock("./useStructureAdmin", () => ({
  useCreateTestimonial: () => ({ mutateAsync: mocks.create, isPending: false }),
  useUpdateTestimonial: () => ({ mutateAsync: mocks.update, isPending: false }),
  useDeleteTestimonial: () => ({ mutateAsync: mocks.remove, isPending: false }),
}));

import TestimonialsAdminTab from "./TestimonialsAdminTab";

const t = (id: number, over: Partial<FlightDeckTestimonial> = {}): FlightDeckTestimonial => ({ id, name: `Customer ${id}`, logoUrl: `https://cdn.example.com/${id}.png`, subTitle: "Banking · APAC", websiteUrl: `https://c${id}.example.com`, linkLabel: LINK_LABELS[0], isShareable: true, ...over });
const q = (over: Record<string, unknown>) => ({ data: undefined, isPending: false, isError: false, refetch: mocks.refetch, ...over });

const onMessage = vi.fn();
const renderTab = () => render(<TestimonialsAdminTab onMessage={onMessage} />);

beforeEach(() => {
  mocks.list = q({ data: [t(1), t(2, { isShareable: false, subTitle: null })] });
  [mocks.create, mocks.update, mocks.remove, mocks.refetch, onMessage].forEach((m) => m.mockReset());
  mocks.create.mockResolvedValue(undefined);
  mocks.update.mockResolvedValue(undefined);
  mocks.remove.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

const fillNew = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) => {
  await user.type(within(dialog).getByRole("textbox", { name: /company name/i }), "Acme Bank");
  await user.type(within(dialog).getByRole("textbox", { name: /logo link/i }), "https://x.com/logo.png");
  await user.type(within(dialog).getByRole("textbox", { name: /website link/i }), "https://acme.example.com");
  await user.click(within(dialog).getByRole("combobox", { name: /words on the link/i }));
  await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: LINK_LABELS[2] }));
};

describe("the customers list", () => {
  it("shows each customer with its website, link words and whether it can be shared", () => {
    renderTab();
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Customer 1")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Banking · APAC")).toBeInTheDocument();
    expect(within(rows[0]).getByText("https://c1.example.com")).toBeInTheDocument();
    expect(within(rows[0]).getByText(LINK_LABELS[0])).toBeInTheDocument();
    expect(within(rows[0]).getByText("Can be shared")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Internal only")).toBeInTheDocument();
  });

  it("shows loading, an error with a retry, and an empty state", async () => {
    const user = userEvent.setup();
    mocks.list = q({ isPending: true });
    const first = renderTab();
    expect(screen.getByLabelText("Loading the customers")).toBeInTheDocument();
    first.unmount();
    mocks.list = q({ isError: true });
    const second = renderTab();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    second.unmount();
    mocks.list = q({ data: [] });
    renderTab();
    expect(screen.getByText("No customers yet.")).toBeInTheDocument();
  });
});

describe("adding a customer", () => {
  it("adds one, shareable unless it is switched off, as Flight Deck does", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add customer" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText(/shared externally/i)).toBeChecked();
    await fillNew(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: "Add customer" }));
    expect(mocks.create).toHaveBeenCalledWith({ name: "Acme Bank", logoUrl: "https://x.com/logo.png", subTitle: null, websiteUrl: "https://acme.example.com", linkLabel: LINK_LABELS[2], isShareable: true });
    expect(onMessage).toHaveBeenCalledWith("Customer added.", "success");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("sends the subtitle, and not-shareable, when they are set", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add customer" }));
    const dialog = screen.getByRole("dialog");
    await fillNew(user, dialog);
    await user.type(within(dialog).getByRole("textbox", { name: /subtitle/i }), "Banking · EMEA");
    await user.click(within(dialog).getByLabelText(/shared externally/i));
    await user.click(within(dialog).getByRole("button", { name: "Add customer" }));
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ subTitle: "Banking · EMEA", isShareable: false }));
  });

  it("says what is missing, and sends nothing, until the form is right", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add customer" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add customer" }));
    for (const text of ["Company name is required.", "Logo link is required.", "Website link is required.", "Choose the words on the link."]) expect(within(dialog).getByText(text)).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("refuses links that aren't https", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add customer" }));
    const dialog = screen.getByRole("dialog");
    await fillNew(user, dialog);
    const logo = within(dialog).getByRole("textbox", { name: /logo link/i });
    await user.clear(logo);
    await user.type(logo, "http://x.com/logo.png");
    await user.click(within(dialog).getByRole("button", { name: "Add customer" }));
    expect(within(dialog).getByText("A logo link must start with https://")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("stays open and shows the backend's reason when it refuses", async () => {
    const user = userEvent.setup();
    mocks.create.mockRejectedValueOnce(new HttpError("u", 400, JSON.stringify({ message: "Bad logo" })));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Add customer" }));
    const dialog = screen.getByRole("dialog");
    await fillNew(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: "Add customer" }));
    expect(await within(dialog).findByText("Bad logo")).toBeInTheDocument();
  });
});

describe("editing a customer", () => {
  const openEdit = async (name = "Customer 1") => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: `Edit ${name}` }));
    return { user, dialog: screen.getByRole("dialog") };
  };

  it("shows the customer, with nothing to save until something changes", async () => {
    const { dialog } = await openEdit();
    expect(within(dialog).getByRole("textbox", { name: /company name/i })).toHaveValue("Customer 1");
    expect(within(dialog).getByRole("textbox", { name: /logo link/i })).toHaveValue("https://cdn.example.com/1.png");
    expect(within(dialog).getByRole("combobox", { name: /words on the link/i })).toHaveTextContent(LINK_LABELS[0]);
    expect(within(dialog).getByText("Nothing has changed yet.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("saves the customer with every field, as Flight Deck does", async () => {
    const { user, dialog } = await openEdit();
    const name = within(dialog).getByRole("textbox", { name: /company name/i });
    await user.clear(name);
    await user.type(name, "Customer One");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(mocks.update).toHaveBeenCalledWith({ id: 1, payload: { name: "Customer One", logoUrl: "https://cdn.example.com/1.png", subTitle: "Banking · APAC", websiteUrl: "https://c1.example.com", linkLabel: LINK_LABELS[0], isShareable: true } });
    expect(onMessage).toHaveBeenCalledWith("Changes saved.", "success");
  });

  it("keeps link words saved some other way until they are changed", async () => {
    mocks.list = q({ data: [t(1, { linkLabel: "Read the story" })] });
    const { user, dialog } = await openEdit();
    expect(within(dialog).getByRole("combobox", { name: /words on the link/i })).toHaveTextContent("Read the story");
    await user.click(within(dialog).getByRole("combobox", { name: /words on the link/i }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option")).toHaveLength(LINK_LABELS.length + 1);
  });

  it("stays open and shows the backend's reason when it refuses", async () => {
    mocks.update.mockRejectedValueOnce(new Error("nope"));
    const { user, dialog } = await openEdit();
    await user.click(within(dialog).getByLabelText(/shared externally/i));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await within(dialog).findByText("Couldn't save the changes. Try again.")).toBeInTheDocument();
  });
});

describe("deleting a customer", () => {
  it("asks first, then deletes for good", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Customer 1" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/removed from Customer Spotlight for good/)).toBeInTheDocument();
    expect(mocks.remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(mocks.remove).toHaveBeenCalledWith({ id: 1 });
    expect(onMessage).toHaveBeenCalledWith("Customer deleted.", "success");
  });

  it("keeps the dialog and says why when it can't", async () => {
    const user = userEvent.setup();
    mocks.remove.mockRejectedValueOnce(new Error("nope"));
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Customer 1" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Couldn't delete it. Try again.")).toBeInTheDocument();
  });

  it("backs out", async () => {
    const user = userEvent.setup();
    renderTab();
    await user.click(screen.getByRole("button", { name: "Delete Customer 1" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
