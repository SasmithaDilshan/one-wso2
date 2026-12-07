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

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Chat } from "../noveraHistory";
import ChatHistory from "./ChatHistory";

const now = new Date().toISOString();
const chat = (id: string, title: string, updatedAt = now): Chat => ({ id, title, messages: [], updatedAt });

function renderHistory(props: Partial<Parameters<typeof ChatHistory>[0]> = {}) {
  const handlers = { onSelect: vi.fn(), onNewChat: vi.fn(), onDelete: vi.fn(), onRestore: vi.fn(), onHide: vi.fn() };
  render(<ChatHistory chats={[]} currentId={null} pendingChatId={null} {...handlers} {...props} />);
  return handlers;
}

describe("ChatHistory", () => {
  it("with no chats, says where they will appear", () => {
    renderHistory();
    expect(screen.getByText("Your chats will appear here.")).toBeInTheDocument();
    expect(screen.getByText("Chats are kept in this browser only.")).toBeInTheDocument();
  });

  it("groups chats by day and marks the open one", () => {
    const old = new Date(Date.now() - 20 * 86_400_000).toISOString();
    renderHistory({ chats: [chat("a", "Leave"), chat("b", "NDA", old)], currentId: "a" });
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Older")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "NDA" })).not.toHaveAttribute("aria-current");
  });

  it("opens, starts, deletes and hides", async () => {
    const h = renderHistory({ chats: [chat("a", "Leave")] });
    const user = userEvent.setup();
    const nav = screen.getByRole("navigation", { name: "Chat history" });
    await user.click(within(nav).getByRole("button", { name: "Leave" }));
    expect(h.onSelect).toHaveBeenCalledWith("a");
    await user.click(within(nav).getByRole("button", { name: "New chat" }));
    expect(h.onNewChat).toHaveBeenCalled();
    await user.click(within(nav).getByRole("button", { name: "Delete chat: Leave" }));
    expect(h.onDelete).toHaveBeenCalledWith("a");
    await user.click(within(nav).getByRole("button", { name: "Hide chat history" }));
    expect(h.onHide).toHaveBeenCalled();
  });

  it("a chat waiting for its answer can't be deleted", () => {
    renderHistory({ chats: [chat("a", "Leave")], pendingChatId: "a" });
    expect(screen.getByRole("button", { name: "Delete chat: Leave" })).toBeDisabled();
  });

  describe("deleting", () => {
    afterEach(() => vi.restoreAllMocks());
    const three = [chat("a", "First"), chat("b", "Second", new Date(Date.now() - 1000).toISOString()), chat("c", "Third", new Date(Date.now() - 2000).toISOString())];

    it("moves focus to the next chat, else the previous one, else New chat", async () => {
      const user = userEvent.setup();
      const { onDelete } = renderHistory({ chats: three });
      screen.getByRole("button", { name: "Delete chat: Second" }).focus();
      await user.keyboard("{Enter}");
      expect(onDelete).toHaveBeenCalledWith("b");
      expect(screen.getByRole("button", { name: "Third" })).toHaveFocus();

      screen.getByRole("button", { name: "Delete chat: Third" }).focus();
      await user.keyboard("{Enter}");
      expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
    });

    it("moves focus to New chat when the last chat is deleted", async () => {
      renderHistory({ chats: [chat("a", "Only")] });
      screen.getByRole("button", { name: "Delete chat: Only" }).focus();
      await userEvent.setup().keyboard("{Enter}");
      expect(screen.getByRole("button", { name: "New chat" })).toHaveFocus();
    });

    it("offers Undo, which puts the chat back", async () => {
      const user = userEvent.setup();
      const { onRestore } = renderHistory({ chats: three });
      await user.click(screen.getByRole("button", { name: "Delete chat: Second" }));
      expect(screen.getByText("Chat deleted")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Undo" }));
      expect(onRestore).toHaveBeenCalledWith(three[1]);
      // The snackbar animates out.
      await waitFor(() => expect(screen.queryByText("Chat deleted")).not.toBeInTheDocument());
    });

    it("while a chat waits for its answer, its delete button is disabled and says why, without a Tooltip warning", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      renderHistory({ chats: [chat("a", "Leave")], pendingChatId: "a" });
      const button = screen.getByRole("button", { name: "Delete chat: Leave" });
      expect(button).toBeDisabled();
      await userEvent.setup().hover(button.parentElement as HTMLElement);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Waiting for the answer…");
      expect(error.mock.calls.flat().join(" ")).not.toMatch(/disabled `button` child/);
    });
  });

  it("lists each day's chats newest first, whatever the stored order", () => {
    const earlier = new Date(Date.now() - 60_000).toISOString();
    renderHistory({ chats: [chat("old", "Earlier today", earlier), chat("new", "Just now")] });
    const rows = within(screen.getByRole("navigation", { name: "Chat history" }))
      .getAllByRole("button")
      .map((b) => b.textContent)
      .filter((t) => t === "Earlier today" || t === "Just now");
    expect(rows).toEqual(["Just now", "Earlier today"]);
  });

  it("each day is a list labelled by its caption, and a chat with no title is named Untitled chat", () => {
    renderHistory({ chats: [chat("a", "Leave"), chat("b", "   ")] });
    const today = screen.getByRole("list", { name: "Today" });
    expect(within(today).getAllByRole("listitem")).toHaveLength(2);
    expect(within(today).getByRole("button", { name: "Untitled chat" })).toBeInTheDocument();
    expect(within(today).getByRole("button", { name: "Delete chat: Untitled chat" })).toBeInTheDocument();
  });

  it("a group whose caption has spaces (Previous 7 days) is named by it", () => {
    const fourDaysAgo = new Date(Date.now() - 4 * 86_400_000).toISOString();
    renderHistory({ chats: [chat("a", "Older chat", fourDaysAgo)] });
    expect(screen.getByRole("list", { name: "Previous 7 days" })).toBeInTheDocument();
  });

  it("a second delete gets its own Undo time, not what was left of the first one's", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderHistory({ chats: [chat("a", "First"), chat("b", "Second")] });
      await user.click(screen.getByRole("button", { name: "Delete chat: First" }));
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      await user.click(screen.getByRole("button", { name: "Delete chat: Second" }));
      // 2 s later the first timer would have run out; the second one hasn't.
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument());
    } finally {
      vi.useRealTimers();
    }
  });
});
