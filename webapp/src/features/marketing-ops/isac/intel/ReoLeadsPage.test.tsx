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
import { MemoryRouter } from "react-router";
import { HttpError } from "@api/http";
import IsacReoLeadsPage from "./ReoLeadsPage";

const m = vi.hoisted(() => ({
  params: [] as Record<string, string>[],
  list: {} as Record<string, unknown>,
  promote: { mutate: vi.fn(), isPending: false, error: null as unknown },
  dismiss: { mutate: vi.fn(), isPending: false, error: null as unknown },
}));
vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("./useIntel", () => ({
  useIsacReoLeads: (p: URLSearchParams) => {
    m.params.push(Object.fromEntries(p));
    return m.list;
  },
  usePromoteReoLeadFromList: () => m.promote,
  useDismissReoLead: () => m.dismiss,
}));

const lead = (over = {}) => ({
  id: 5,
  first_name: "Dev",
  last_name: "One",
  email: "dev@acme.com",
  job_title: "Engineer",
  linkedin_url: null,
  github_url: null,
  activity_score: "HIGH",
  reo_score: 82,
  reo_developer_link: "javascript:alert(1)",
  status: "new",
  promoted_lead_id: null,
  company_id: 7,
  raw_company_name: "Acme",
  account_domain: "acme.com",
  segment_name: "APIs",
  ...over,
});
const open = (qs = "") =>
  render(
    <MemoryRouter initialEntries={[`/marketing-ops/isac/reo-leads${qs}`]}>
      <IsacReoLeadsPage />
    </MemoryRouter>,
  );
const last = () => m.params[m.params.length - 1];

beforeEach(() => {
  m.params = [];
  m.list = { data: { items: [lead(), lead({ id: 6, first_name: "Old", status: "promoted", promoted_lead_id: 31, reo_score: 35, raw_company_name: "Globex", company_id: 8 })], total: 2, page: 1, page_size: 25, pages: 1 }, isPending: false, isError: false, isFetching: false, isPlaceholderData: false };
  m.promote = { mutate: vi.fn(), isPending: false, error: null };
  m.dismiss = { mutate: vi.fn(), isPending: false, error: null };
});

describe("Reo Leads", () => {
  it("lists new leads by default, linking the company and a promoted lead inside One", () => {
    open();
    expect(last()).toEqual({ page: "1", page_size: "25", lead_status: "new" });
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/marketing-ops/isac/companies/7");
    expect(screen.getByRole("link", { name: "Open lead" })).toHaveAttribute("href", "/marketing-ops/isac/leads/31");
    expect(screen.queryByRole("link", { name: "Reo.dev" })).not.toBeInTheDocument();
    expect(screen.getByText("82")).toBeInTheDocument();
  });

  it("filters by status and searches only when asked", async () => {
    open();
    await userEvent.click(screen.getByLabelText("Status"));
    await userEvent.click(screen.getByRole("option", { name: "All" }));
    expect(last().lead_status).toBeUndefined();
    await userEvent.type(screen.getByLabelText("Search Reo leads"), "acme{Enter}");
    expect(last()).toMatchObject({ q: "acme", page: "1" });
  });

  it("promotes and dismisses, saying what happened", async () => {
    m.promote.mutate = vi.fn((_id: number, opts?: { onSuccess?: (r: { status: string; created: boolean }) => void }) =>
      opts?.onSuccess?.({ status: "promoted", created: true }),
    );
    open();
    await userEvent.click(screen.getByRole("button", { name: "Promote" }));
    expect(m.promote.mutate).toHaveBeenCalledWith(5, expect.anything());
    expect(screen.getByText("Promoted Dev One: created a new lead.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(m.dismiss.mutate).toHaveBeenCalledWith(5, expect.anything());
  });

  it("offers Retry, with ISAC's reason, when the list can't be loaded", async () => {
    const refetch = vi.fn();
    m.list = { data: undefined, isPending: false, isError: true, isFetching: false, error: new HttpError("/reo/leads", 500, JSON.stringify({ detail: "Database unavailable" })), refetch };
    open();
    expect(screen.getByText("Couldn't load the Reo leads. Database unavailable")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });
});
