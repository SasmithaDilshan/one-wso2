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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { FlightDeckContent } from "../api/flightDeckTypes";

// The first render of a page loads its fonts and photos, which is slow while other test files run alongside.
vi.setConfig({ testTimeout: 20_000 });

// Stand-ins for the data hooks: they pull Asgardeo in, which does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({
  fetchNextPage: vi.fn(),
  refetch: vi.fn(),
  trackView: vi.fn(),
  pinMutate: vi.fn(),
  likeMutate: vi.fn(),
  retryIdentity: vi.fn(),
  basis: { userSub: "u1" as string | undefined, configured: true, subState: { status: "ready" } as { status: string } },
  pinned: [] as number[],
  reads: {} as Record<string, unknown>,
}));
const relatedNone = { data: undefined, isPending: false, fetchStatus: "idle" };

vi.mock("../api/usePageTimeTracker", () => ({ usePageTimeTracker: vi.fn() }));
vi.mock("../admin/useFlightDeckAdminGate", () => ({ useFlightDeckAdminGate: () => ({ isAdmin: false }) }));
vi.mock("../api/useContentButtons", () => ({ useContentButtons: () => ({ data: [] }) }));
vi.mock("../api/useLinkCheck", () => ({ useBlockedFrames: () => ({ data: [] }), useLinkCheck: () => ({ isPending: false, data: undefined }) }));

vi.mock("../api/useFlightDeckHome", () => ({
  MUST_READS_PAGE_SIZE: 9,
  useFlightDeckBasis: () => ({ ...mocks.basis, retryIdentity: mocks.retryIdentity }),
  useTrackView: () => mocks.trackView,
  useMustReadsPage: () => mocks.reads,
  RELATED_LIMIT: 3,
  useRelatedContents: () => relatedNone,
  usePinnedIds: () => ({ data: mocks.pinned }),
  usePinToggle: () => ({ mutateAsync: mocks.pinMutate }),
  useLikeToggle: () => ({ mutateAsync: mocks.likeMutate }),
}));

import MustReadsPage from "./MustReadsPage";

const content = (id: number, over: Partial<FlightDeckContent> = {}): FlightDeckContent => ({
  contentId: id,
  contentLink: `https://example.com/${id}`,
  contentType: "slides",
  contentSubtype: null,
  description: `Item ${id}`,
  likesCount: 1,
  commentCount: 0,
  createdOn: "2026-11-01 10:00:00.000000",
  ...over,
});
const reads = (items: FlightDeckContent[], over: Record<string, unknown> = {}) => ({
  data: { pages: [{ items, hasMore: false }] },
  isPending: false,
  isError: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: mocks.fetchNextPage,
  refetch: mocks.refetch,
  ...over,
});

const renderPage = () => render(<MemoryRouter><MustReadsPage /></MemoryRouter>);

beforeEach(() => {
  vi.spyOn(window, "open").mockReturnValue(null);
  mocks.basis = { userSub: "u1", configured: true, subState: { status: "ready" } };
  mocks.pinned = [];
  mocks.reads = reads([content(1), content(2)]);
  [mocks.fetchNextPage, mocks.refetch, mocks.trackView, mocks.pinMutate, mocks.likeMutate, mocks.retryIdentity].forEach((m) => m.mockReset());
  mocks.pinMutate.mockResolvedValue(undefined);
  mocks.likeMutate.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("the Must-reads page", () => {
  it("lists every must-read, with a way back to Home and no other way around", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Must-reads" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/sales/flight-deck");
  });

  it("opens a must-read's details when it is clicked", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "View Item 1" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("says there are none yet", () => {
    mocks.reads = reads([]);
    renderPage();
    expect(screen.getByText("No must-reads yet")).toBeInTheDocument();
  });

  it("shows a loading state, and an error with a retry", async () => {
    const user = userEvent.setup();
    mocks.reads = { ...reads([]), data: undefined, isPending: true };
    const first = renderPage();
    expect(screen.getByLabelText("Loading must-reads")).toBeInTheDocument();
    first.unmount();
    mocks.reads = { ...reads([]), data: undefined, isError: true };
    renderPage();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("retries the request that failed under the cards: the next page, or a refresh of the loaded ones", async () => {
    const user = userEvent.setup();
    mocks.reads = reads([content(1)], { isError: true, isFetchNextPageError: true, hasNextPage: true });
    const first = renderPage();
    expect(screen.getByText("Couldn't load more.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1);
    expect(mocks.refetch).not.toHaveBeenCalled();
    first.unmount();
    mocks.fetchNextPage.mockReset();
    mocks.reads = reads([content(1)], { isError: true, isRefetchError: true, hasNextPage: false });
    renderPage();
    expect(screen.getByText("Couldn't refresh this list.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetchNextPage).not.toHaveBeenCalled();
  });

  it("loads more when there are more, and not otherwise", async () => {
    const user = userEvent.setup();
    mocks.reads = reads([content(1)], { hasNextPage: true });
    const first = renderPage();
    await user.click(screen.getByRole("button", { name: "See more" }));
    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1);
    first.unmount();
    mocks.reads = reads([content(1)]);
    renderPage();
    expect(screen.queryByRole("button", { name: "See more" })).not.toBeInTheDocument();
  });

  it("doesn't list the same content twice across pages", () => {
    mocks.reads = { ...reads([]), data: { pages: [{ items: [content(1), content(2)], hasMore: true }, { items: [content(2), content(3)], hasMore: false }] } };
    renderPage();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("says so when Flight Deck isn't connected, or who you are can't be confirmed", async () => {
    const user = userEvent.setup();
    mocks.basis = { userSub: undefined, configured: false, subState: { status: "ready" } };
    const first = renderPage();
    expect(screen.getByText(/isn.t connected yet/i)).toBeInTheDocument();
    first.unmount();
    mocks.basis = { userSub: undefined, configured: true, subState: { status: "error" } };
    renderPage();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.retryIdentity).toHaveBeenCalledTimes(1);
  });
});
