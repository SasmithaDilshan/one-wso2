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
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { FlightDeckContent } from "../api/flightDeckTypes";

// The first render of a page loads its fonts and photos, which is slow while other test files run alongside.
vi.setConfig({ testTimeout: 20_000 });

// Stand-ins for the data hooks: they pull Asgardeo in, which does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({
  admin: false,
  section: vi.fn(),
  fetchNextPage: vi.fn(),
  refetch: vi.fn(),
  trackView: vi.fn(),
  pinMutate: vi.fn(),
  likeMutate: vi.fn(),
  retryIdentity: vi.fn(),
  basis: { userSub: "u1" as string | undefined, configured: true, subState: { status: "ready" } as { status: string } },
  pinned: [] as number[],
  panels: {} as Record<string, unknown>,
}));
const relatedNone = { data: undefined, isPending: false, fetchStatus: "idle" };

vi.mock("../api/usePageTimeTracker", () => ({ usePageTimeTracker: vi.fn() }));
vi.mock("../admin/useFlightDeckAdminGate", () => ({ useFlightDeckAdminGate: () => ({ isAdmin: mocks.admin }) }));
vi.mock("../admin/ContentEditorDialog", () => ({
  default: ({ row, fixedSection, onClose, onDone }: { row: unknown; fixedSection?: { id: number; label: string }; onClose: () => void; onDone: (m: string) => void }) => (
    <div role="dialog" aria-label="Editor">
      <span>{row === null ? "New" : "Existing"} content for {fixedSection ? `${fixedSection.label} (${fixedSection.id})` : "nowhere"}</span>
      <button onClick={() => onDone("Added to Essentials.")}>Pretend it saved</button>
      <button onClick={onClose}>Close editor</button>
    </div>
  ),
}));
vi.mock("../api/useContentButtons", () => ({ useContentButtons: () => ({ data: [] }) }));
vi.mock("../api/useLinkCheck", () => ({ useBlockedFrames: () => ({ data: [] }), useLinkCheck: () => ({ isPending: false, data: undefined }) }));
const viewer = vi.hoisted(() => ({ report: vi.fn() }));
vi.mock("../api/useViewEvents", () => ({ useReportView: () => viewer.report, useReportEngagement: () => vi.fn() }));

vi.mock("../api/useFlightDeckHome", () => ({
  BOARD_PAGE_SIZE: 6,
  useFlightDeckBasis: () => ({ ...mocks.basis, retryIdentity: mocks.retryIdentity }),
  useTrackView: () => mocks.trackView,
  useBoardSection: (panel: string, enabled: boolean) => {
    mocks.section(panel, enabled);
    return mocks.panels[panel];
  },
  RELATED_LIMIT: 3,
  useRelatedContents: () => relatedNone,
  usePinnedIds: () => ({ data: mocks.pinned }),
  usePinToggle: () => ({ mutateAsync: mocks.pinMutate }),
  useLikeToggle: () => ({ mutateAsync: mocks.likeMutate }),
}));

import MyBoardPage from "./MyBoardPage";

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
const panel = (items: FlightDeckContent[], over: Record<string, unknown> = {}) => ({
  data: { pages: [{ items, hasMore: false }] },
  isPending: false,
  isError: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: mocks.fetchNextPage,
  refetch: mocks.refetch,
  ...over,
});

const renderPage = () => render(<MemoryRouter><MyBoardPage /></MemoryRouter>);
let openSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  openSpy = vi.spyOn(window, "open").mockReturnValue(null);
  mocks.admin = false;
  mocks.basis = { userSub: "u1", configured: true, subState: { status: "ready" } };
  mocks.pinned = [];
  mocks.panels = { essentials: panel([content(1), content(2)]), pinned: panel([content(3)]) };
  [mocks.section, mocks.fetchNextPage, mocks.refetch, mocks.trackView, mocks.pinMutate, mocks.likeMutate, mocks.retryIdentity].forEach((m) => m.mockReset());
  mocks.pinMutate.mockResolvedValue(undefined);
  mocks.likeMutate.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

const open = (name: RegExp | string) => userEvent.setup().click(screen.getByRole("button", { name }));

describe("My Board", () => {
  it("starts with both panels closed and loads nothing until one is opened", async () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("My Board");
    expect(screen.getByRole("button", { name: /Essentials/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: /Pinned Contents/ })).toHaveAttribute("aria-expanded", "false");
    expect(mocks.section.mock.calls.every(([, enabled]) => enabled === false)).toBe(true);
    expect(screen.queryByRole("button", { name: "View Item 1" })).not.toBeInTheDocument();
    await open(/Essentials/);
    expect(mocks.section).toHaveBeenCalledWith("essentials", true);
    expect(mocks.section).not.toHaveBeenCalledWith("pinned", true);
    expect(screen.getByRole("button", { name: "View Item 1" })).toBeInTheDocument();
  });

  it("shows pinned items as pinned, and Essentials as pinned only when they are", async () => {
    mocks.pinned = [2, 3];
    renderPage();
    await open(/Pinned Contents/);
    expect(screen.getByRole("button", { name: "Unpin Item 3" })).toBeInTheDocument();
    await open(/Essentials/);
    expect(screen.getByRole("button", { name: "Pin Item 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unpin Item 2" })).toBeInTheDocument();
  });

  it("unpins from the Pinned panel and says so when that fails", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: /Pinned Contents/ }));
    await user.click(screen.getByRole("button", { name: "Unpin Item 3" }));
    expect(mocks.pinMutate).toHaveBeenCalledWith({ contentId: 3, pin: false });
    mocks.pinMutate.mockRejectedValueOnce(new Error("nope"));
    await user.click(screen.getByRole("button", { name: "Unpin Item 3" }));
    expect(await screen.findByText(/couldn't update my board/i)).toBeInTheDocument();
  });

  it("shows an item's details, and opens its link from there", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: /Essentials/ }));
    await user.click(screen.getByRole("button", { name: "View Item 2" }));
    expect(openSpy).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Open" }));
    await user.click(screen.getAllByRole("button", { name: "Open in New Window" })[0]);
    expect(openSpy).toHaveBeenCalledWith("https://example.com/2", "_blank", "noopener,noreferrer");
    expect(viewer.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 2 }), expect.objectContaining({ verified: true }), "board");
  });

  it("says what is missing when a panel is empty", async () => {
    mocks.panels = { essentials: panel([]), pinned: panel([]) };
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: /Essentials/ }));
    expect(screen.getByText("No essential contents yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Pinned Contents/ }));
    expect(screen.getByText("No pinned contents yet")).toBeInTheDocument();
    expect(screen.getByText(/start pinning your favorite content/i)).toBeInTheDocument();
  });

  it("offers See more only when there is more, and asks for the next page", async () => {
    const user = userEvent.setup();
    mocks.panels = { essentials: panel([content(1)], { hasNextPage: true }), pinned: panel([content(3)]) };
    renderPage();
    await user.click(screen.getByRole("button", { name: /Essentials/ }));
    await user.click(screen.getByRole("button", { name: "See more" }));
    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: /Pinned Contents/ }));
    expect(within(screen.getByRole("region", { name: "Pinned Contents" })).queryByRole("button", { name: "See more" })).not.toBeInTheDocument();
  });

  it("shows an item once, even if two pages both carry it", async () => {
    mocks.panels = { essentials: { ...panel([]), data: { pages: [{ items: [content(1), content(2)], hasMore: true }, { items: [content(2), content(3)], hasMore: false }] } }, pinned: panel([]) };
    renderPage();
    await open(/Essentials/);
    expect(screen.getAllByRole("button", { name: /^View Item/ })).toHaveLength(3);
  });

  it("shows loading, then a retry when a panel can't load", async () => {
    const user = userEvent.setup();
    mocks.panels = { essentials: { ...panel([]), data: undefined, isPending: true }, pinned: { ...panel([]), data: undefined, isError: true } };
    renderPage();
    await user.click(screen.getByRole("button", { name: /Essentials/ }));
    expect(screen.getByLabelText("Loading Essentials")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Pinned Contents/ }));
    expect(screen.getByText(/couldn't load pinned contents/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("keeps what is already shown when a later page fails", async () => {
    mocks.panels = { essentials: panel([content(1)], { isError: true, isFetchNextPageError: true, hasNextPage: true }), pinned: panel([]) };
    renderPage();
    await open(/Essentials/);
    expect(screen.getByRole("button", { name: "View Item 1" })).toBeInTheDocument();
    expect(screen.getByText(/couldn't load more/i)).toBeInTheDocument();
  });

  it("says Flight Deck isn't connected when there is no backend", () => {
    mocks.basis = { ...mocks.basis, configured: false };
    renderPage();
    expect(screen.getByText(/isn't connected yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Essentials/ })).not.toBeInTheDocument();
  });

  it("offers a retry when the account can't be confirmed", async () => {
    const user = userEvent.setup();
    mocks.basis = { ...mocks.basis, userSub: undefined, subState: { status: "error" } };
    renderPage();
    await user.click(within(screen.getByRole("alert")).getByRole("button", { name: "Retry" }));
    expect(mocks.retryIdentity).toHaveBeenCalledTimes(1);
  });

  it("gives an admin a button to add to Essentials inside the open panel, and no one else", async () => {
    const { unmount } = renderPage();
    await open(/Essentials/);
    expect(screen.queryByRole("button", { name: "Add to Essentials" })).not.toBeInTheDocument();
    unmount();
    mocks.admin = true;
    renderPage();
    expect(screen.queryByRole("button", { name: "Add to Essentials" })).not.toBeInTheDocument();
    await open(/Essentials/);
    expect(screen.getByRole("button", { name: "Add to Essentials" })).toBeInTheDocument();
    // Pinned has no such button: only Essentials is for admins to fill.
    await open(/Pinned Contents/);
    expect(screen.getAllByRole("button", { name: /^Add to / })).toHaveLength(1);
  });

  it("opens the editor for a new content in Essentials, says so when it is saved, and closes", async () => {
    const user = userEvent.setup();
    mocks.admin = true;
    renderPage();
    await open(/Essentials/);
    await user.click(screen.getByRole("button", { name: "Add to Essentials" }));
    expect(within(screen.getByRole("dialog", { name: "Editor" })).getByText("New content for Essentials (-4)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pretend it saved" }));
    expect(await screen.findByText("Added to Essentials.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close editor" }));
    expect(screen.queryByRole("dialog", { name: "Editor" })).not.toBeInTheDocument();
  });

  it("offers the button even when Essentials is empty, which is when an admin needs it", async () => {
    mocks.admin = true;
    mocks.panels = { essentials: panel([]), pinned: panel([]) };
    renderPage();
    await open(/Essentials/);
    expect(screen.getByText("No essential contents yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to Essentials" })).toBeInTheDocument();
  });
});
