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
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpError } from "@api/http";
import CsvUpload from "./CsvUpload";
import { useCsvUploadState } from "./csvUploadState";

// Like the real query: changing an import re-renders whoever reads it.
const m = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const store = {
    upload: { mutateAsync: vi.fn() },
    imports: {} as Record<number, unknown>,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    setImport: (id: number, value: unknown) => {
      store.imports = { ...store.imports, [id]: value };
      listeners.forEach((l) => l());
    },
  };
  return store;
});
vi.mock("./useIngestion", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useUploadCsv: () => m.upload,
    useDataImport: (id: number | null) => {
      const found = useSyncExternalStore(m.subscribe, () => (id === null ? undefined : m.imports[id]));
      if (id === null) return { data: undefined, isPending: false, isError: false };
      return found instanceof Error
        ? { data: undefined, isPending: false, isError: true, error: found }
        : { data: found, isPending: false, isError: false };
    },
  };
});

// The page owns the state; `open` stands in for the section being expanded.
function Page({ open = true }: { open?: boolean }) {
  const state = useCsvUploadState();
  return open ? <CsvUpload state={state} /> : null;
}

const csv = (name = "leads.csv") => new File(["a,b\n1,2\n"], name, { type: "text/csv" });
const choose = (file: File) => fireEvent.change(screen.getByTestId("csv-input"), { target: { files: [file] } });

beforeEach(() => {
  m.upload.mutateAsync = vi.fn(async () => 5);
  m.imports = {};
});

describe("CsvUpload", () => {
  it("refuses a file that isn't a CSV", () => {
    render(<Page />);
    choose(new File(["x"], "leads.xlsx"));
    expect(screen.getByText("Only .csv files are accepted.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload CSV" })).toBeDisabled();
  });

  it("sends a G2 file with its product", async () => {
    render(<Page />);
    await userEvent.click(screen.getByLabelText("Data source"));
    await userEvent.click(screen.getByRole("option", { name: "G2 account intent" }));
    await userEvent.click(screen.getByLabelText("G2 product"));
    await userEvent.click(screen.getByRole("option", { name: "Identity Platform" }));
    const file = csv("g2.csv");
    choose(file);
    await userEvent.click(screen.getByRole("button", { name: "Upload CSV" }));
    expect(m.upload.mutateAsync).toHaveBeenCalledWith({
      endpoint: "g2-account-intent",
      file,
      product: "WSO2 Identity Platform",
    });
  });

  it("keeps the source locked until the import it started finishes", async () => {
    m.imports[5] = { id: 5, status: "processing", rows_imported: 300, error_msg: null, file_name: "leads.csv" };
    render(<Page />);
    choose(csv());
    await userEvent.click(screen.getByRole("button", { name: "Upload CSV" }));
    expect(screen.getByLabelText("Data source")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Wait for the current import to finish.")).toBeInTheDocument();
    expect(screen.getByText("Processing… 300 rows so far")).toBeInTheDocument();

    act(() => m.setImport(5, { id: 5, status: "done", rows_imported: 900, error_msg: null, file_name: "leads.csv" }));
    expect(screen.getByLabelText("Data source")).not.toHaveAttribute("aria-disabled");
    expect(screen.getByText(/rows imported/)).toHaveTextContent("900 rows imported");
  });

  it("keeps blocking a re-upload when progress can't be read, until tracking is stopped", async () => {
    m.imports[5] = new HttpError("/data-imports/5", 502, "");
    render(<Page />);
    choose(csv());
    await userEvent.click(screen.getByRole("button", { name: "Upload CSV" }));
    expect(screen.getByText(/its progress couldn't be read/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Processing…" })).toBeDisabled();
    expect(screen.getByLabelText("Data source")).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(screen.getByRole("button", { name: "Stop tracking" }));
    expect(screen.queryByText(/its progress couldn't be read/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload CSV" })).toBeEnabled();
    expect(screen.getByLabelText("Data source")).not.toHaveAttribute("aria-disabled");
  });

  it("still shows an accepted import after the section is collapsed and reopened", async () => {
    m.imports[5] = { id: 5, status: "processing", rows_imported: 300, error_msg: null, file_name: "leads.csv" };
    const { rerender } = render(<Page />);
    await userEvent.click(screen.getByLabelText("Data source"));
    await userEvent.click(screen.getByRole("option", { name: "Certifications" }));
    choose(csv());
    await userEvent.click(screen.getByRole("button", { name: "Upload CSV" }));
    expect(await screen.findByText("Processing… 300 rows so far")).toBeInTheDocument();

    rerender(<Page open={false} />);
    act(() => m.setImport(5, { id: 5, status: "partial", rows_imported: 800, error_msg: "Row 2: no email", file_name: "leads.csv" }));
    rerender(<Page />);
    expect(screen.getByLabelText("Data source")).toHaveTextContent("Certifications");
    expect(screen.getByText(/rows imported/)).toHaveTextContent("800 rows imported (some rows had errors)");
    await userEvent.click(screen.getByRole("button", { name: "Show errors" }));
    expect(screen.getByText("Row 2: no email")).toBeVisible();
  });

  it("shows an upload that ISAC refused", async () => {
    m.upload.mutateAsync = vi.fn(async () => {
      throw new HttpError("/upload/sf-customers", 415, JSON.stringify({ detail: "Only .csv files are accepted" }));
    });
    render(<Page />);
    choose(csv());
    await userEvent.click(screen.getByRole("button", { name: "Upload CSV" }));
    expect(await screen.findByText("Upload failed. Only .csv files are accepted")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload CSV" })).toBeEnabled();
  });

  it("reports a partial import with its row errors", async () => {
    m.imports[5] = { id: 5, status: "partial", rows_imported: 1200, error_msg: "Row 7: bad date", file_name: "leads.csv" };
    render(<Page />);
    choose(csv());
    await userEvent.click(screen.getByRole("button", { name: "Upload CSV" }));
    expect(m.upload.mutateAsync.mock.calls[0][0].product).toBeUndefined();
    expect(screen.getByText(/rows imported/)).toHaveTextContent("1,200 rows imported (some rows had errors)");
    await userEvent.click(screen.getByRole("button", { name: "Show errors" }));
    expect(screen.getByText("Row 7: bad date")).toBeVisible();
  });
});
