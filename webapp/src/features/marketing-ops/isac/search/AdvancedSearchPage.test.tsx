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

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { SearchState } from "./searchFilters";
import IsacAdvancedSearchPage from "./AdvancedSearchPage";

const mutation = () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, error: null as unknown });
const m = vi.hoisted(() => ({
  searches: [] as (SearchState | null)[],
  items: [] as Record<string, unknown>[],
  source: "isac",
  ai: null as unknown as ReturnType<typeof mutation>,
  importCompany: null as unknown as ReturnType<typeof mutation>,
  promote: null as unknown as ReturnType<typeof mutation>,
  bulkStart: vi.fn(),
  fetchAll: vi.fn(),
}));
vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("./useSearch", () => ({
  useProspectSearch: (s: SearchState | null) => {
    m.searches.push(s);
    return s
      ? { data: { source: m.source, total: m.items.length, page: 1, per_page: 25, items: m.items }, isPending: false, isError: false, isFetching: false, isPlaceholderData: false }
      : { data: undefined, isPending: true, isError: false, isFetching: false, isPlaceholderData: false };
  },
  useProspectFacets: () => ({ data: { regions: [], industries: [], lead_sources: [], naics: [] } }),
  useProspectAiParse: () => m.ai,
  useImportCompany: () => m.importCompany,
  usePromotePerson: () => m.promote,
  useApolloBulkAdd: () => ({ run: null, start: m.bulkStart, dismiss: vi.fn() }),
  useFetchAllProspects: () => m.fetchAll,
  useSaveApolloList: () => vi.fn(),
}));
vi.mock("../api/useIsac", () => ({
  useIsacRegionMap: () => ({ data: { Europe: ["Germany"] } }),
  useIsacSubdivisions: () => ({ data: {} }),
  useStartIsacBulkEnrich: () => mutation(),
  useIsacBulkRun: () => ({ data: undefined }),
}));
vi.mock("../companies/useCompanyActions", () => ({
  MAX_COMPANY_BULK: 200,
  useStartCompanyBulkEnrich: () => mutation(),
  useCompanyBulkRun: () => ({ data: undefined }),
}));

const company = (over = {}) => ({
  name: "Acme",
  domain: "acme.com",
  city: "Berlin",
  state: null,
  country: "Germany",
  employees: 1200,
  industry: "Banking",
  linkedin_url: null,
  source: "isac",
  ...over,
});
const open = (qs = "") =>
  render(
    <MemoryRouter initialEntries={[`/marketing-ops/isac/advanced-search${qs}`]}>
      <IsacAdvancedSearchPage />
    </MemoryRouter>,
  );
const last = () => m.searches[m.searches.length - 1];

beforeEach(() => {
  m.searches = [];
  m.items = [];
  m.source = "isac";
  m.ai = mutation();
  m.importCompany = mutation();
  m.promote = mutation();
  m.bulkStart = vi.fn();
  m.fetchAll = vi.fn();
});

describe("Advanced Search", () => {
  it("searches ISAC only once a filter is set, and links what it finds", async () => {
    m.items = [company({ id: 7, intent_score: 55, funnel_stage: "pursue" })];
    open();
    const searchButton = screen.getByRole("button", { name: "Search ISAC" });
    expect(searchButton).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Company name" }));
    await userEvent.type(screen.getByLabelText("Name"), "Acme");
    await userEvent.click(searchButton);
    expect(last()).toMatchObject({ tab: "companies", source: "isac", page: 1, filters: expect.objectContaining({ name: "Acme" }) });
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/marketing-ops/isac/companies/7");
    expect(screen.getByText("Name: Acme")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add .* to ISAC/ })).not.toBeInTheDocument();
  });

  it("asks before adding an Apollo company, with the cost, then links it", async () => {
    m.source = "apollo";
    m.items = [company({ source: "apollo" })];
    m.importCompany.mutate = vi.fn((_row, opts?: { onSuccess?: (r: unknown) => void }) =>
      opts?.onSuccess?.({ imported: true, company_id: 42, name: "Acme" }),
    );
    open(`?source=apollo&f=${encodeURIComponent('{"name":"Acme"}')}`);
    await userEvent.click(screen.getByRole("button", { name: "Add Acme to ISAC" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Add this company to ISAC?")).toBeInTheDocument();
    expect(within(dialog).getByText("2 credits")).toBeInTheDocument();
    expect(m.importCompany.mutate).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Add to ISAC" }));
    expect(m.importCompany.mutate).toHaveBeenCalledWith(expect.objectContaining({ name: "Acme", domain: "acme.com" }), expect.anything());
    expect(await screen.findByRole("link", { name: "Open" })).toHaveAttribute("href", "/marketing-ops/isac/companies/42");
    expect(screen.getByText("Added Acme to ISAC. It's being enriched.")).toBeInTheDocument();
  });

  it("confirms a bulk add from Apollo before spending anything", async () => {
    m.source = "apollo";
    m.items = [company({ source: "apollo" }), company({ name: "Globex", domain: "globex.com", source: "apollo" })];
    open(`?source=apollo&f=${encodeURIComponent('{"name":"a"}')}`);
    await userEvent.click(screen.getByLabelText("Select every company on this page"));
    await userEvent.click(screen.getByRole("button", { name: "Add selected to ISAC" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("4 credits")).toBeInTheDocument();
    expect(m.bulkStart).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Add 2" }));
    expect(m.bulkStart).toHaveBeenCalledWith([expect.objectContaining({ key: "acme.com" }), expect.objectContaining({ key: "globex.com" })], "companies");
  });

  it("counts the rows as a CSV export fetches them", async () => {
    m.items = [company({ id: 7 })];
    m.fetchAll = vi.fn((_state, onProgress: (n: number) => void) => {
      onProgress(300);
      return new Promise(() => undefined);
    });
    open(`?f=${encodeURIComponent('{"name":"Acme"}')}`);
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /CSV/ }));
    expect(await screen.findByRole("button", { name: "Fetching… 300 so far" })).toBeDisabled();
  });

  it("turns a description into filters and searches with them", async () => {
    m.ai.mutate = vi.fn((_body, opts?: { onSuccess?: (r: unknown) => void }) =>
      opts?.onSuccess?.({ tab: "people", source: "apollo", filters: { titles: ["CTO"] }, explanation: "CTOs in Germany" }),
    );
    open();
    await userEvent.type(screen.getByLabelText("Describe who you need"), "CTOs in Germany{Enter}");
    expect(m.ai.mutate).toHaveBeenCalledWith({ prompt: "CTOs in Germany", tab: "companies", source: "isac" }, expect.anything());
    expect(last()).toMatchObject({ tab: "people", source: "apollo", filters: expect.objectContaining({ titles: ["CTO"] }) });
    expect(screen.getByText("CTOs in Germany")).toBeInTheDocument();
  });

  it("reopens on the tab and source picked, before any search", () => {
    open("?tab=people&source=apollo");
    expect(last()).toBeNull();
    expect(screen.getByRole("button", { name: "People" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Apollo (live)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Search by name")).toBeInTheDocument();
  });

  it("drops an AI answer that arrives after the source changed", async () => {
    let answer: ((r: unknown) => void) | undefined;
    m.ai.mutate = vi.fn((_body, opts?: { onSuccess?: (r: unknown) => void }) => {
      answer = opts?.onSuccess;
    });
    open();
    await userEvent.type(screen.getByLabelText("Describe who you need"), "banks{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Apollo (live)" }));
    expect(m.ai.reset).toHaveBeenCalled();
    act(() => answer?.({ tab: "companies", source: "isac", filters: { name: "Bank" }, explanation: "Banks" }));
    expect(last()).toBeNull();
    expect(screen.queryByText("Banks")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search Apollo" })).toBeInTheDocument();
  });

  it("takes only the listed regions for people in ISAC", async () => {
    open("?tab=people");
    await userEvent.click(screen.getByRole("button", { name: "Region" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Regions" }), "EMEA{Enter}");
    expect(screen.queryByRole("button", { name: "EMEA" })).not.toBeInTheDocument();
    await userEvent.clear(screen.getByRole("combobox", { name: "Regions" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Regions" }), "APAC");
    await userEvent.click(screen.getByRole("option", { name: "APAC" }));
    expect(screen.getByRole("button", { name: "APAC" })).toBeInTheDocument();
  });

  it("starts over when the source changes, and reruns when a chip is removed", async () => {
    m.items = [company({ id: 7 })];
    open(`?f=${encodeURIComponent('{"name":"Acme","industries":["Banking"]}')}`);
    screen.getByRole("button", { name: "Name: Acme" }).focus();
    await userEvent.keyboard("{Backspace}");
    expect(last()?.filters).toMatchObject({ name: "", industries: ["Banking"] });
    await userEvent.click(screen.getByRole("button", { name: "Apollo (live)" }));
    expect(last()).toBeNull();
    expect(screen.getByRole("button", { name: "Search Apollo" })).toBeEnabled();
  });
});
