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
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FlightDeckContent } from "../api/flightDeckTypes";

const mocks = vi.hoisted(() => ({
  admin: false,
  trackView: vi.fn(),
  likeMutate: vi.fn(),
  related: {} as Record<string, unknown>,
  onDeleted: {} as Record<number, (() => void) | undefined>,
}));

vi.mock("../api/useContentButtons", () => ({ useContentButtons: () => ({ data: [] }) }));
vi.mock("../api/useLinkCheck", () => ({ useBlockedFrames: () => ({ data: [] }), useLinkCheck: () => ({ isPending: false, data: undefined }) }));
vi.mock("../admin/useFlightDeckAdminGate", () => ({ useFlightDeckAdminGate: () => ({ isAdmin: mocks.admin }) }));
vi.mock("./ItemAdminBox", () => ({ default: ({ item, onDeleted }: { item: { contentId: number }; onDeleted?: () => void }) => { mocks.onDeleted[item.contentId] = onDeleted; return <div data-testid="admin-box">{item.contentId}<button onClick={onDeleted}>Delete it</button></div>; } }));
const viewer = vi.hoisted(() => ({ report: vi.fn() }));
vi.mock("../api/useViewEvents", () => ({ useReportView: () => viewer.report, useReportEngagement: () => vi.fn() }));

vi.mock("../api/useFlightDeckHome", () => ({
  RELATED_LIMIT: 3,
  useTrackView: () => mocks.trackView,
  usePinToggle: () => ({ mutateAsync: vi.fn() }),
  useLikeToggle: () => ({ mutateAsync: mocks.likeMutate }),
  useRelatedContents: () => mocks.related,
}));

import ItemPanel from "./ItemPanel";

const item = (id: number, over: Partial<FlightDeckContent> = {}): FlightDeckContent => ({
  contentId: id,
  contentLink: `https://youtube.com/watch?v=${id}`,
  contentType: "youtube",
  contentSubtype: null,
  description: `Elevator pitch ${id}`,
  note: "Placeholder recording of three pitch variations.",
  tags: ["Marketing", " "],
  sectionId: 7,
  likesCount: 16,
  commentCount: 1,
  createdOn: "2026-08-22 09:30:00.123456",
  lastVerifiedOn: "2026-09-17 10:00:00.000000",
  ...over,
});
const related = (data: unknown, over: Record<string, unknown> = {}) => ({ data, isPending: false, fetchStatus: "idle", ...over });

const onClose = vi.fn();
const onSelect = vi.fn();
const onProblem = vi.fn();
const renderPanel = (it: FlightDeckContent | null) => render(<ItemPanel item={it} onClose={onClose} onSelect={onSelect} onProblem={onProblem} />);
let openSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  openSpy = vi.spyOn(window, "open").mockReturnValue(null);
  mocks.admin = false;
  mocks.related = related([]);
  [mocks.trackView, mocks.likeMutate, onClose, onSelect, onProblem].forEach((m) => m.mockReset());
  mocks.likeMutate.mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("the item panel", () => {
  it("stops offering an item once an admin has deleted it", async () => {
    mocks.admin = true;
    mocks.related = related([item(2), item(3)]);
    renderPanel(item(1));
    const panel = screen.getByRole("dialog");
    expect(within(panel).getByRole("button", { name: "Open" })).toBeEnabled();
    await userEvent.click(within(panel).getByRole("button", { name: "Delete it" }));
    expect(within(panel).getByRole("button", { name: "Open" })).toBeDisabled();
    expect(within(panel).queryByRole("button", { name: /^Like / })).not.toBeInTheDocument();
    expect(within(panel).queryByLabelText("16 likes, see who liked it")).not.toBeInTheDocument();
    expect(within(panel).queryByText("More from this section")).not.toBeInTheDocument();
    expect(within(panel).getByTestId("admin-box")).toBeInTheDocument();
  });

  it("marks only its own item deleted when a delete finishes late", async () => {
    mocks.admin = true;
    const { rerender } = renderPanel(item(1));
    rerender(<ItemPanel item={item(2)} onClose={onClose} onSelect={onSelect} onProblem={onProblem} />);
    const first = mocks.onDeleted[1];
    await act(async () => mocks.onDeleted[2]?.());
    await act(async () => first?.());
    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
    rerender(<ItemPanel item={item(3)} onClose={onClose} onSelect={onSelect} onProblem={onProblem} />);
    expect(screen.getByRole("button", { name: "Open" })).toBeEnabled();
    rerender(<ItemPanel item={item(2)} onClose={onClose} onSelect={onSelect} onProblem={onProblem} />);
    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
  });

  it("shows nothing when no item is chosen", () => {
    renderPanel(null);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows what Flight Deck holds about the item", () => {
    renderPanel(item(1));
    const panel = screen.getByRole("dialog");
    expect(within(panel).getByText("Video · YouTube")).toBeInTheDocument();
    expect(within(panel).getByRole("heading", { name: "Elevator pitch 1" })).toBeInTheDocument();
    expect(within(panel).getByText("Marketing")).toBeInTheDocument();
    expect(within(panel).getByText("Placeholder recording of three pitch variations.")).toBeInTheDocument();
    expect(within(panel).getByLabelText("16 likes, see who liked it")).toBeInTheDocument();
    expect(within(panel).getByLabelText("1 comments, open comments")).toBeInTheDocument();
    expect(within(panel).getByText("17 Sept 2026")).toBeInTheDocument();
    expect(within(panel).getByText("22 Aug 2026")).toBeInTheDocument();
  });

  it("leaves out what isn't there: no note, no tags, no dates", () => {
    renderPanel(item(1, { note: undefined, tags: [], lastVerifiedOn: null, createdOn: "not a date" }));
    const panel = screen.getByRole("dialog");
    expect(within(panel).queryByText(/Placeholder recording/)).not.toBeInTheDocument();
    expect(within(panel).queryByText("Last verified")).not.toBeInTheDocument();
    expect(within(panel).queryByText("Added")).not.toBeInTheDocument();
  });

  it("shows a rich-text note with its formatting, and none of what isn't safe", () => {
    const html = '<p>Read <strong>this</strong> first</p><ul><li>One</li></ul><a href="https://example.com/doc">the doc</a><a href="javascript:alert(1)">bad</a><script>window.__ran = true</script><img src=x onerror="window.__ran = true">';
    renderPanel(item(1, { note: "Read this first", customContentTheme: { note: { richText: true, htmlContent: html } } }));
    const panel = screen.getByRole("dialog");
    const note = within(panel).getByTestId("note-html");
    expect(within(note).getByText("this").tagName).toBe("STRONG");
    expect(within(note).getByText("One").tagName).toBe("LI");
    expect(within(note).getByRole("link", { name: "the doc" })).toHaveAttribute("target", "_blank");
    expect(within(note).getByRole("link", { name: "the doc" })).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(note).queryByRole("link", { name: "bad" })).not.toBeInTheDocument();
    expect(within(note).getByText("bad")).toBeInTheDocument();
    expect(note.querySelector("script, img")).toBeNull();
    expect((window as unknown as { __ran?: boolean }).__ran).toBeUndefined();
    expect(within(panel).queryByText("Read this first")).not.toBeInTheDocument();
  });

  it("shows the plain note when the rich text is empty, or there is none", () => {
    renderPanel(item(1, { customContentTheme: { note: { richText: true, htmlContent: "<p><br></p>" } } }));
    expect(within(screen.getByRole("dialog")).getByText("Placeholder recording of three pitch variations.")).toBeInTheDocument();
    expect(screen.queryByTestId("note-html")).not.toBeInTheDocument();
  });

  it("shows no likes, comments or Like button for an item built from a Home card's saved copy, whose counts were not read", () => {
    renderPanel(item(1, { countsUnknown: true, likesCount: 0, commentCount: 0 }));
    expect(screen.getByRole("heading", { name: "Elevator pitch 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /^Like |^Unlike / })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/likes, see who liked it|0 likes/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/comments, open comments/)).not.toBeInTheDocument();
  });

  it("shows the likes, comments and Like button for a content read from the lists", () => {
    renderPanel(item(1));
    expect(screen.getByRole("button", { name: "Like Elevator pitch 1" })).toBeInTheDocument();
    expect(screen.getByLabelText(/comments, open comments/)).toBeInTheDocument();
  });

  it("tells the viewer which screen the item was opened from", async () => {
    const user = userEvent.setup();
    render(<ItemPanel item={item(1)} onClose={onClose} onSelect={onSelect} onProblem={onProblem} surface="library" />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getAllByRole("button", { name: "Open in New Window" })[0]);
    expect(viewer.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 1 }), expect.objectContaining({ source: "card_preview_button_open_in_new_tab" }), "library");
  });

  it("opens the content in the viewer, and from there in a new tab, which counts the view", async () => {
    const user = userEvent.setup();
    renderPanel(item(1));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("button", { name: "Close the viewer" })).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole("button", { name: "Open in New Window" })[0]);
    expect(openSpy).toHaveBeenCalledWith("https://youtube.com/watch?v=1", "_blank", "noopener,noreferrer");
    expect(viewer.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 1 }), { verified: true, source: "card_preview_button_open_in_new_tab", seconds: 0 }, undefined);
  });

  it("shows a Google file in the viewer at once, in a frame", async () => {
    const user = userEvent.setup();
    renderPanel(item(2, { contentType: "slides", contentLink: "https://docs.google.com/presentation/d/abc123/edit" }));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(document.querySelector("iframe")?.getAttribute("src")).toBe("https://docs.google.com/presentation/d/abc123/embed");
  });

  it("opens a course straight in a new tab, with the view counted, since it can't be framed", async () => {
    const user = userEvent.setup();
    renderPanel(item(3, { contentType: "lms", contentLink: "https://lms.example.com/c/3" }));
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(openSpy).toHaveBeenCalledWith("https://lms.example.com/c/3", "_blank", "noopener,noreferrer");
    expect(mocks.trackView).toHaveBeenCalledWith(expect.objectContaining({ contentId: 3 }), "home");
    expect(screen.queryByRole("button", { name: "Close the viewer" })).not.toBeInTheDocument();
  });

  it("closes the viewer without leaving the panel", async () => {
    const user = userEvent.setup();
    renderPanel(item(1));
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "Close the viewer" }));
    expect(screen.queryByRole("button", { name: "Close the viewer" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Elevator pitch 1" })).toBeInTheDocument();
  });

  it("can't open a link that isn't https", () => {
    renderPanel(item(1, { contentLink: "http://insecure.example.com" }));
    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
  });

  it("closes", async () => {
    const user = userEvent.setup();
    renderPanel(item(1));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("likes at once, and takes the like back when it can't be saved", async () => {
    const user = userEvent.setup();
    renderPanel(item(1));
    await user.click(screen.getByRole("button", { name: "Like Elevator pitch 1" }));
    expect(mocks.likeMutate).toHaveBeenCalledWith({ contentId: 1, liked: true });
    expect(await screen.findByLabelText("17 likes, see who liked it")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unlike Elevator pitch 1" })).toHaveAttribute("aria-pressed", "true");

    mocks.likeMutate.mockRejectedValueOnce(new Error("nope"));
    await user.click(screen.getByRole("button", { name: "Unlike Elevator pitch 1" }));
    expect(await screen.findByLabelText("17 likes, see who liked it")).toBeInTheDocument();
    expect(onProblem).toHaveBeenCalledWith(expect.stringMatching(/couldn't save your like/i));
  });

  it("forgets its own like answer once it is closed, so the item opens again as the lists hold it", async () => {
    const user = userEvent.setup();
    const props = { onClose, onSelect, onProblem };
    const { rerender } = render(<ItemPanel item={item(1)} {...props} />);
    await user.click(screen.getByRole("button", { name: "Like Elevator pitch 1" }));
    expect(await screen.findByRole("button", { name: "Unlike Elevator pitch 1" })).toHaveAttribute("aria-pressed", "true");
    // Closed; the item is then unliked from its card.
    rerender(<ItemPanel item={null} {...props} />);
    rerender(<ItemPanel item={item(1, { status: false, likesCount: 16 })} {...props} />);
    expect(screen.getByRole("button", { name: "Like Elevator pitch 1" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByLabelText("16 likes, see who liked it")).toBeInTheDocument();
  });

  it("keeps its answer while it stays open, including when another item is chosen and the first is shown again", async () => {
    const user = userEvent.setup();
    const props = { onClose, onSelect, onProblem };
    const { rerender } = render(<ItemPanel item={item(1)} {...props} />);
    await user.click(screen.getByRole("button", { name: "Like Elevator pitch 1" }));
    rerender(<ItemPanel item={item(2)} {...props} />);
    rerender(<ItemPanel item={item(1)} {...props} />);
    expect(screen.getByRole("button", { name: "Unlike Elevator pitch 1" })).toHaveAttribute("aria-pressed", "true");
  });

  it("drops a failed like that is told about after the panel was closed, instead of putting its old answer back", async () => {
    const user = userEvent.setup();
    const props = { onClose, onSelect, onProblem };
    let fail: (e: Error) => void = () => undefined;
    mocks.likeMutate.mockReset();
    mocks.likeMutate.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    const { rerender } = render(<ItemPanel item={item(1)} {...props} />);
    await user.click(screen.getByRole("button", { name: "Like Elevator pitch 1" }));
    rerender(<ItemPanel item={null} {...props} />);
    // Opened again with the like the lists hold, and only then does the earlier request fail.
    rerender(<ItemPanel item={item(1, { status: true, likesCount: 17 })} {...props} />);
    await act(async () => { fail(new Error("nope")); });
    await waitFor(() => expect(onProblem).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Unlike Elevator pitch 1" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("17 likes, see who liked it")).toBeInTheDocument();
  });

  it("lists other items in the same section, not the item itself, and shows one when chosen", async () => {
    const user = userEvent.setup();
    mocks.related = related([item(1), item(2, { description: "Second deck", contentType: "slides" }), item(3), item(4), item(5)], { fetchStatus: "idle" });
    renderPanel(item(1));
    expect(screen.getByText("More from this section")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show Elevator pitch 1" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Show / })).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Show Second deck" }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ contentId: 2 }));
  });

  it("has no section list when the section has no other items", () => {
    mocks.related = related([item(1)]);
    renderPanel(item(1));
    expect(screen.queryByText("More from this section")).not.toBeInTheDocument();
  });

  it("shows a loading state for the section list", () => {
    mocks.related = related(undefined, { isPending: true, fetchStatus: "fetching" });
    renderPanel(item(1));
    expect(screen.getByLabelText("Loading more from this section")).toBeInTheDocument();
  });

  it("gives an admin a box of tools for the item, which says when it was verified instead of the plain row", () => {
    mocks.admin = true;
    renderPanel(item(1));
    expect(screen.getByTestId("admin-box")).toHaveTextContent("1");
    const panel = screen.getByRole("dialog");
    expect(within(panel).queryByText("Last verified")).not.toBeInTheDocument();
    expect(within(panel).getByText("Added")).toBeInTheDocument();
  });

  it("shows other people no admin box, and the last verified date as before", () => {
    renderPanel(item(1));
    expect(screen.queryByTestId("admin-box")).not.toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("Last verified")).toBeInTheDocument();
  });
});
