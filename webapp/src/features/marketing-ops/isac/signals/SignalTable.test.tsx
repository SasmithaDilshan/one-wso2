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
import { HttpError } from "@api/http";
import SignalTable, { type SignalColumn } from "./SignalTable";

type Row = { id: number; name: string; awarded: boolean };

const m = vi.hoisted(() => ({
  calls: [] as Record<string, string>[],
  result: {} as Record<string, unknown>,
}));
vi.mock("./useSignals", () => ({
  useSignalPage: (_url: unknown, params: URLSearchParams) => {
    m.calls.push(Object.fromEntries(params));
    return m.result;
  },
}));
// Filters apply at once here; the debounce has its own tests.
vi.mock("@hooks/useDebouncedValue", () => ({ useDebouncedValue: <T,>(v: T) => v }));

const COLUMNS: SignalColumn<Row>[] = [
  { key: "name", header: "Name", source: "Account.Name" },
  { key: "awarded", header: "Awarded" },
];
const ROWS: Row[] = [
  { id: 1, name: "Acme", awarded: true },
  { id: 2, name: "Globex", awarded: false },
];
const last = () => m.calls[m.calls.length - 1];
const url = () => "";

beforeEach(() => {
  m.calls = [];
  m.result = { data: { items: ROWS, total: 120, page: 1, page_size: 50, pages: 3 }, isPending: false, isFetching: false, isError: false };
});

describe("SignalTable", () => {
  it("asks for the first page in the default order and shows booleans as Yes/No", () => {
    render(<SignalTable<Row> label="accounts" url={url} columns={COLUMNS} defaultSort={{ field: "name", dir: "asc" }} />);
    expect(last()).toEqual({ sort_by: "name", sort_dir: "asc", page: "1", page_size: "50" });
    expect(screen.getByText("120 records")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(screen.getByText("No")).toBeInTheDocument();
  });

  it("flips the sort on a second header click", async () => {
    render(<SignalTable<Row> label="accounts" url={url} columns={COLUMNS} defaultSort={{ field: "name", dir: "asc" }} />);
    const name = screen.getByRole("button", { name: "Name" });
    expect(name).toHaveAccessibleDescription("Account.Name");
    await userEvent.click(name);
    expect(last()).toMatchObject({ sort_by: "name", sort_dir: "desc" });
    await userEvent.click(screen.getByRole("button", { name: "Awarded" }));
    expect(last()).toMatchObject({ sort_by: "awarded", sort_dir: "asc" });
  });

  it("goes back to page 1 when a filter changes", async () => {
    render(<SignalTable<Row> label="accounts" url={url} columns={COLUMNS} region />);
    await userEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(last()).toMatchObject({ page: "2" });
    await userEvent.type(screen.getByLabelText("Filter Name"), "ac");
    expect(last()).toMatchObject({ page: "1", cf_name: "ac" });

    await userEvent.click(screen.getByRole("button", { name: "Go to page 3" }));
    await userEvent.click(screen.getByLabelText("Region"));
    await userEvent.click(screen.getByRole("option", { name: "Europe" }));
    expect(last()).toMatchObject({ page: "1", region: "Europe" });
  });

  it("searches only when asked to", async () => {
    render(<SignalTable<Row> label="accounts" url={url} columns={COLUMNS} searchPlaceholder="Search" />);
    await userEvent.type(screen.getByLabelText("Search accounts"), "acme");
    expect(last().search).toBeUndefined();
    await userEvent.keyboard("{Enter}");
    expect(last()).toMatchObject({ search: "acme" });
  });

  it("opens a row's details", async () => {
    render(
      <SignalTable<Row> label="accounts" url={url} columns={COLUMNS} expand={(r) => `Details of ${r.name}`} expandLabel="ads" />,
    );
    await userEvent.click(screen.getAllByRole("button", { name: "Show ads" })[0]);
    expect(screen.getByText("Details of Acme")).toBeInTheDocument();
    expect(screen.queryByText("Details of Globex")).not.toBeInTheDocument();
  });

  it("offers Retry, with ISAC's reason, when the list can't be loaded", async () => {
    const refetch = vi.fn();
    m.result = {
      data: undefined,
      isPending: false,
      isFetching: false,
      isError: true,
      error: new HttpError("/sf-accounts", 500, JSON.stringify({ detail: "Database unavailable" })),
      refetch,
    };
    render(<SignalTable<Row> label="accounts" url={url} columns={COLUMNS} />);
    expect(screen.getByText("Couldn't load accounts. Database unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("says so when nothing matches", () => {
    m.result = { data: { items: [], total: 0, page: 1, page_size: 50, pages: 1 }, isPending: false, isFetching: false, isError: false };
    render(<SignalTable<Row> label="accounts" url={url} columns={COLUMNS} />);
    expect(screen.getByText("No records match.")).toBeInTheDocument();
  });
});
