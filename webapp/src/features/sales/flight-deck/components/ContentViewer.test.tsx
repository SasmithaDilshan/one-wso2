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

import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FlightDeckContent } from "../api/flightDeckTypes";

// Stand-ins for the data hooks: they pull Asgardeo in, which does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({ check: {} as Record<string, unknown>, checked: vi.fn(), report: vi.fn(), engage: vi.fn() }));
vi.mock("../api/useLinkCheck", () => ({
  useLinkCheck: (link: string | null) => {
    mocks.checked(link);
    return mocks.check;
  },
}));
vi.mock("../api/useViewEvents", () => ({ useReportView: () => mocks.report, useReportEngagement: () => mocks.engage }));

import ContentViewer from "./ContentViewer";

const item = (over: Partial<FlightDeckContent> = {}): FlightDeckContent => ({ contentId: 7, contentLink: "https://example.com/page", contentType: "external", contentSubtype: "generic", description: "The page", likesCount: 0, commentCount: 0, createdOn: "", ...over });
const onClose = vi.fn();
let open: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  open = vi.spyOn(window, "open").mockReturnValue(null);
  mocks.check = { isPending: false, data: { status: "SUCCESS" } };
  [mocks.checked, mocks.report, mocks.engage, onClose].forEach((m) => m.mockReset());
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const framed = (it = item()) => render(<ContentViewer item={it} plan={{ kind: "frame", src: "https://docs.google.com/presentation/d/abc/embed" }} onClose={onClose} surface="library" />);
const checked = (it = item()) => render(<ContentViewer item={it} plan={{ kind: "check", link: "https://example.com/page" }} onClose={onClose} surface="library" />);

describe("the viewer", () => {
  it("shows a Google file or video in a frame at once, without asking the backend", () => {
    framed();
    expect(screen.getByTitle("The page")).toHaveAttribute("src", "https://docs.google.com/presentation/d/abc/embed");
    expect(mocks.checked).toHaveBeenLastCalledWith(null);
    expect(screen.getByText("The page", { selector: "h2" })).toBeInTheDocument();
  });

  it("keeps the frame sandboxed, and sends no referrer (YouTube gets its usual one)", () => {
    const { rerender } = framed();
    expect(screen.getByTitle("The page")).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(screen.getByTitle("The page").getAttribute("sandbox")).toBe("allow-same-origin allow-scripts allow-presentation allow-forms");
    rerender(<ContentViewer item={item({ contentType: "youtube" })} plan={{ kind: "frame", src: "https://www.youtube.com/embed/x" }} onClose={onClose} surface="library" />);
    expect(screen.getByTitle("The page")).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  });

  it("asks the backend about any other address, and waits", () => {
    mocks.check = { isPending: true, data: undefined };
    checked();
    expect(mocks.checked).toHaveBeenLastCalledWith("https://example.com/page");
    expect(screen.getByLabelText("Checking the link")).toBeInTheDocument();
    expect(screen.queryByTitle("The page")).not.toBeInTheDocument();
  });

  it("shows the address in the frame when the backend says it can be shown", () => {
    checked();
    expect(screen.getByTitle("The page")).toHaveAttribute("src", "https://example.com/page");
  });

  it("says why, and offers the way out, when a site refuses or is down", () => {
    mocks.check = { isPending: false, data: { status: "RESTRICTED" } };
    const first = checked();
    expect(screen.getByRole("alert")).toHaveTextContent(/doesn't allow itself to be shown inside another page/i);
    expect(screen.queryByTitle("The page")).not.toBeInTheDocument();
    first.unmount();
    mocks.check = { isPending: false, data: { status: "BROKEN" } };
    checked();
    expect(screen.getByRole("alert")).toHaveTextContent(/can't be reached right now/i);
    expect(screen.getAllByRole("button", { name: "Open in New Window" })).toHaveLength(2);
  });

  it("opens the content in a new tab without the opener, and counts that as a verified view", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    framed();
    await user.click(screen.getByRole("button", { name: "Open in New Window" }));
    expect(open).toHaveBeenCalledWith("https://example.com/page", "_blank", "noopener,noreferrer");
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: true, source: "card_preview_button_open_in_new_tab", seconds: 0 }, "library");
  });

  it("also records an engagement, told apart by whether it came soon after the content showed", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    framed();
    await user.click(screen.getByRole("button", { name: "Open in New Window" }));
    expect(mocks.engage).toHaveBeenLastCalledWith(expect.objectContaining({ contentId: 7 }), true, "library");
    act(() => void vi.advanceTimersByTime(15000));
    await user.click(screen.getByRole("button", { name: "Open in New Window" }));
    expect(mocks.engage).toHaveBeenLastCalledWith(expect.objectContaining({ contentId: 7 }), false, "library");
    expect(mocks.report).toHaveBeenLastCalledWith(expect.objectContaining({ contentId: 7 }), { verified: true, source: "modal_open_in_new_tab", seconds: 15 }, "library");
  });

  it("counts an opening from the refusal message as a late one: nothing was showing", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.check = { isPending: false, data: { status: "RESTRICTED" } };
    checked();
    await user.click(screen.getAllByRole("button", { name: "Open in New Window" })[0]);
    expect(mocks.engage).toHaveBeenLastCalledWith(expect.objectContaining({ contentId: 7 }), false, "library");
  });

  it("closes from its button", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    framed();
    await user.click(screen.getByRole("button", { name: "Close the viewer" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("counting the view", () => {
  it("counts the time the person is there, and reports a verified view after 10 seconds", () => {
    framed();
    act(() => void vi.advanceTimersByTime(9000));
    expect(mocks.report).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1000));
    expect(mocks.report).toHaveBeenCalledTimes(1);
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: true, source: "card_preview_button", seconds: 10 }, "library");
  });

  it("stops counting when the person has done nothing for two minutes, and counts again once they do something", () => {
    const { unmount } = framed();
    act(() => void vi.advanceTimersByTime(2000));
    vi.setSystemTime(Date.now() + 180_000);
    act(() => void vi.advanceTimersByTime(5000));
    fireEvent.mouseMove(window);
    act(() => void vi.advanceTimersByTime(3000));
    unmount();
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: false, source: "card_preview_button", seconds: 5 }, "library");
  });

  it("doesn't count while the tab is hidden", () => {
    const { unmount } = framed();
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => void vi.advanceTimersByTime(30_000));
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    unmount();
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: false, source: "card_preview_button", seconds: 0 }, "library");
  });

  it("reports a view whose preview could not be shown as unframed", () => {
    mocks.check = { isPending: false, data: { status: "RESTRICTED" } };
    const { unmount } = checked();
    act(() => void vi.advanceTimersByTime(3000));
    unmount();
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: false, source: "card_modal_open", seconds: 3 }, "library");
  });

  it("reports nothing for a viewer closed within a blink of opening: that is no one looking", () => {
    const { unmount } = framed();
    unmount();
    expect(mocks.report).not.toHaveBeenCalled();
  });

  it("names the viewer dialog after the content it shows", () => {
    framed(item({ description: "Quarterly pricing deck" }));
    expect(screen.getByRole("dialog", { name: "Quarterly pricing deck" })).toBeInTheDocument();
  });

  it("reports one view, not two, when the development build starts it twice", () => {
    const { unmount } = render(<StrictMode><ContentViewer item={item()} plan={{ kind: "frame", src: "https://docs.google.com/presentation/d/abc/embed" }} onClose={onClose} surface="library" /></StrictMode>);
    act(() => void vi.advanceTimersByTime(3000));
    unmount();
    expect(mocks.report).toHaveBeenCalledTimes(1);
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: false, source: "card_preview_button", seconds: 3 }, "library");
  });

  it("reports an unverified view when it is closed early, with the seconds really watched", () => {
    const { unmount } = framed();
    act(() => void vi.advanceTimersByTime(3000));
    unmount();
    expect(mocks.report).toHaveBeenCalledTimes(1);
    expect(mocks.report).toHaveBeenCalledWith(expect.objectContaining({ contentId: 7 }), { verified: false, source: "card_preview_button", seconds: 3 }, "library");
  });

  it("reports nothing more at close once it was verified", () => {
    const { unmount } = framed();
    act(() => void vi.advanceTimersByTime(12000));
    unmount();
    expect(mocks.report).toHaveBeenCalledTimes(1);
  });
});
