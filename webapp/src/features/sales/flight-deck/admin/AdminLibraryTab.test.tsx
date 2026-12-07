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
import { fireEvent, render, screen } from "@testing-library/react";

vi.setConfig({ testTimeout: 30_000 });

// What each page of the list reports as the total, which a test changes between renders.
const state = vi.hoisted(() => ({ totals: {} as Record<number, number> }));
vi.mock("../api/useFlightDeckPages", () => ({ useRoutes: () => ({ data: [], isPending: false, isError: false }) }));
vi.mock("./useAdminContent", () => ({
  ADMIN_PAGE_SIZE: 15,
  useAdminContents: (query: { page: number }) => {
    const total = state.totals[query.page] ?? state.totals[0] ?? 0;
    return { data: { items: [], total, published: total, hidden: 0, toReview: 0, mustReads: 0 }, isPending: false, isError: false, isPlaceholderData: false, refetch: vi.fn() };
  },
  useUpdateContent: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteContent: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSetMustRead: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("./ContentEditorDialog", () => ({ default: () => null }));
vi.mock("./ButtonsDialog", () => ({ default: () => null }));

import AdminLibraryTab from "./AdminLibraryTab";

const selectedPage = () => screen.getByRole("button", { current: "page" }).textContent;

beforeEach(() => {
  state.totals = { 0: 16, 1: 16 };
});

describe("the admin library's pages", () => {
  it("goes to the last page when the page it is on no longer exists, and settles there", () => {
    const { rerender } = render(<AdminLibraryTab onMessage={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(selectedPage()).toBe("2");
    // The last item of page 2 is deleted: page 2 now says 15 in all, so there is one page.
    state.totals = { 0: 15, 1: 15 };
    rerender(<AdminLibraryTab onMessage={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Go to page 2" })).not.toBeInTheDocument();
  });

  it("settles, instead of looping, when page 1 is fresher than page 2 (page 1 still says 16)", () => {
    const { rerender } = render(<AdminLibraryTab onMessage={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(selectedPage()).toBe("2");
    // Page 2 has refreshed to a total of 15, and the cached page 1 has not yet.
    state.totals = { 0: 16, 1: 15 };
    expect(() => rerender(<AdminLibraryTab onMessage={vi.fn()} />)).not.toThrow();
    expect(selectedPage()).toBe("1");
    // Page 1 then refreshes too.
    state.totals = { 0: 15, 1: 15 };
    expect(() => rerender(<AdminLibraryTab onMessage={vi.fn()} />)).not.toThrow();
    expect(screen.queryByRole("button", { name: "Go to page 2" })).not.toBeInTheDocument();
  });

  it("keeps the page it is on while the totals still allow it", () => {
    const { rerender } = render(<AdminLibraryTab onMessage={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    state.totals = { 0: 16, 1: 16 };
    rerender(<AdminLibraryTab onMessage={vi.fn()} />);
    expect(selectedPage()).toBe("2");
  });
});
