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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { HttpError } from "@api/http";
import IsacCompaniesPage from "./CompaniesPage";

const m = vi.hoisted(() => ({
  listParams: [] as Record<string, string>[],
  list: {} as Record<string, unknown>,
  counts: {} as Record<string, unknown>,
  startBulk: { mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, error: null as unknown },
  bulkRun: {} as Record<string, unknown>,
}));
vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("../api/useIsac", () => ({
  useIsacRegionMap: () => ({ data: { APAC: ["India", "Sri Lanka"] } }),
  useIsacSubdivisions: () => ({ data: {} }),
  fetchIsacExport: vi.fn(),
}));
vi.mock("./useCompanyActions", () => ({
  MAX_COMPANY_BULK: 200,
  useStartCompanyBulkEnrich: () => m.startBulk,
  useCompanyBulkRun: (runId: string | null) => (runId ? m.bulkRun : { data: undefined, isError: false }),
}));
vi.mock("./useCompanies", () => ({
  useIsacCompanies: (params: URLSearchParams) => {
    m.listParams.push(Object.fromEntries(params));
    return m.list;
  },
  useIsacCompanyCounts: () => m.counts,
}));

const ACME = {
  id: 7,
  canonical_name: "Acme",
  domain: "acme.com",
  industry: "Software",
  region: "APAC",
  funnel_stage: "pursue",
  intent_score: 55,
  awareness_score: 40,
  score_trend: "up" as const,
  intent_delta: 6,
  g2_pageviews: 3,
  enrichment_status: "enriched",
};

function Url() {
  const { search } = useLocation();
  return <div data-testid="url">{search}</div>;
}
const open = (qs = "") =>
  render(
    <MemoryRouter initialEntries={[`/marketing-ops/isac/companies${qs}`]}>
      <IsacCompaniesPage />
      <Url />
    </MemoryRouter>,
  );
const last = () => m.listParams[m.listParams.length - 1];

beforeEach(() => {
  m.listParams = [];
  m.startBulk = { mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, error: null };
  m.bulkRun = { data: { status: "running", done: 1, total: 2 }, isError: false };
  m.list = {
    data: { items: [ACME], total: 120, page: 1, page_size: 50, pages: 3 },
    isPending: false,
    isSuccess: true,
    isError: false,
    isFetching: false,
    isPlaceholderData: false,
  };
  m.counts = { data: { funnel: { known: 1000, research: 150, engage: 60, pursue: 21, activate: 4, unqualified: 9 } }, isPending: false, isError: false };
});

describe("Companies", () => {
  it("shows the pipeline with its conversion rates", () => {
    open();
    expect(screen.getByRole("button", { name: /1,000 Known/ })).toBeInTheDocument();
    expect(screen.getByText("21%")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText("+ 9 unqualified")).toBeInTheDocument();
  });

  it("filters by a pipeline stage, back to page 1, and clears it on a second click", async () => {
    open("?page=2");
    await userEvent.click(screen.getByRole("button", { name: /21 Pursue/ }));
    expect(screen.getByTestId("url")).toHaveTextContent("?stage=pursue");
    expect(last()).toMatchObject({ funnel_filter: "pursue", page: "1" });
    expect(screen.getByRole("button", { name: /21 Pursue/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: /21 Pursue/ }));
    expect(last().funnel_filter).toBeUndefined();
  });

  it("links each company to its page, carrying the list", () => {
    open("?stage=pursue");
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/marketing-ops/isac/companies/7?back=stage%3Dpursue",
    );
    expect(screen.getByText("acme.com · Software · APAC")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /G2: active, LinkedIn: none/ })).toBeInTheDocument();
  });

  it("shows only followed companies when asked", async () => {
    open();
    await userEvent.click(screen.getByRole("button", { name: "Following" }));
    expect(last()).toMatchObject({ following: "true" });
    expect(screen.getByRole("button", { name: "Following" })).toHaveAttribute("aria-pressed", "true");
  });

  it("offers Retry, with ISAC's reason, when the list can't be loaded", async () => {
    const refetch = vi.fn();
    m.list = {
      data: undefined,
      isPending: false,
      isError: true,
      isFetching: false,
      error: new HttpError("/companies", 500, JSON.stringify({ detail: "Database unavailable" })),
      refetch,
    };
    open();
    expect(screen.getByText("Couldn't load the companies. Database unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("says so when nothing matches", () => {
    m.list = { ...m.list, data: { items: [], total: 0, page: 1, page_size: 50, pages: 1 } };
    open("?q=nothing");
    expect(screen.getByText("No companies match these filters.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export/ })).toBeDisabled();
  });

  it("enriches the selected companies only after a confirmation, and follows the run", async () => {
    m.startBulk.mutate = vi.fn((_ids: number[], opts?: { onSuccess?: (r: { run_id: string }) => void }) => opts?.onSuccess?.({ run_id: "r1" }));
    open();
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Acme" }));
    expect(screen.getByText("1 selected")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enrich selected" }));
    expect(m.startBulk.mutate).not.toHaveBeenCalled();
    expect(screen.getByText(/empty fields only/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Run enrichment" }));
    expect(m.startBulk.mutate).toHaveBeenCalledWith([7], expect.anything());
    expect(screen.getByText(/Enriching companies… 1 of 2/)).toBeInTheDocument();
    expect(screen.queryByText("1 selected")).not.toBeInTheDocument();
  });

  it("starts a new page or filter with nothing selected", async () => {
    open();
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Acme" }));
    await userEvent.click(screen.getByRole("button", { name: /21 Pursue/ }));
    expect(screen.queryByText("1 selected")).not.toBeInTheDocument();
  });

  it("keeps a selected stage's chip, to clear it, when its count drops to zero", async () => {
    m.counts = { data: { funnel: { known: 10, restricted: 0 } }, isPending: false, isError: false };
    open("?stage=restricted");
    const chip = screen.getByRole("button", { name: "+ 0 restricted" });
    await userEvent.click(chip);
    expect(last().funnel_filter).toBeUndefined();
  });

  it("says when bulk progress can't be read, keeping the last count and offering Retry", async () => {
    m.startBulk.mutate = vi.fn((_ids: number[], opts?: { onSuccess?: (r: { run_id: string }) => void }) => opts?.onSuccess?.({ run_id: "r1" }));
    const refetch = vi.fn();
    m.bulkRun = { data: { status: "running", done: 1, total: 2 }, isError: true, error: new HttpError("/progressive/r1", 503, ""), isFetching: false, refetch };
    open();
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Acme" }));
    await userEvent.click(screen.getByRole("button", { name: "Enrich selected" }));
    await userEvent.click(screen.getByRole("button", { name: "Run enrichment" }));
    expect(screen.getByText(/progress couldn't be read \(last seen 1 of 2\)/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });
});
