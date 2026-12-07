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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import NoveraChatWindow from "./NoveraChatWindow";

vi.mock("./api/useNovera", () => ({
  useNoveraAvailability: () => ({ available: true, checking: false }),
  useNoveraChat: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(() => new Promise(() => {})), isPending: false }),
}));

function renderChat() {
  render(
    <MemoryRouter>
      <NoveraChatWindow open onClose={vi.fn()} />
    </MemoryRouter>,
  );
}

describe("NoveraChatWindow close button", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("points out the close button when it opens, then hides the hint", () => {
    renderChat();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Close Novera");
    expect(screen.getByRole("tooltip")).toHaveTextContent("Go back to One WSO2");
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    act(() => {
      vi.runOnlyPendingTimers();
    });
    expect(screen.queryByText("Go back to One WSO2 (Esc)")).not.toBeInTheDocument();
  });

  it("the close button says where it goes", () => {
    renderChat();
    // While the hint shows, the tooltip names the button; the label is still set.
    expect(document.querySelector('[aria-label="Close Novera and go back to One WSO2"]')).not.toBeNull();
  });

});

describe("NoveraChatWindow chat history at every screen width", () => {
  afterEach(() => {
    // jsdom has no matchMedia; the wide-screen test adds one for itself.
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("small screens: New chat and history are in the header, and history opens over the chat", async () => {
    localStorage.clear();
    renderChat();
    const user = userEvent.setup();
    expect(screen.queryByRole("navigation", { name: "Chat history" })).not.toBeInTheDocument();
    expect(document.querySelector('[aria-label="New chat"]')).not.toBeNull();

    await user.click(document.querySelector('[aria-label="Show chat history"]') as HTMLElement);
    const history = screen.getByRole("navigation", { name: "Chat history" });
    // Starting a new chat from history closes it again, back to the chat.
    await user.click(within(history).getByRole("button", { name: "New chat" }));
    expect(screen.queryByRole("navigation", { name: "Chat history" })).not.toBeInTheDocument();
  });

  it("wide screens: history shows beside the chat, and the header buttons appear once it is hidden", async () => {
    // Only the width query matches: "(pointer: coarse)" would make it a touch screen.
    window.matchMedia = ((query: string) => ({
      matches: query.includes("width"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    localStorage.clear();
    renderChat();
    expect(screen.getByRole("navigation", { name: "Chat history" })).toBeInTheDocument();
    expect(document.querySelector('[aria-label="Show chat history"]')).toBeNull();

    await userEvent.setup().click(document.querySelector('[aria-label="Hide chat history"]') as HTMLElement);
    expect(screen.queryByRole("navigation", { name: "Chat history" })).not.toBeInTheDocument();
    expect(document.querySelector('[aria-label="New chat"]')).not.toBeNull();
  });
});
