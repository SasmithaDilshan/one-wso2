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
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { __resetForTests } from "./noveraHistory";

// Novera's answers, released by the test when it wants them to arrive.
const novera = vi.hoisted(() => ({ pending: [] as Array<(answer: string) => void> }));
vi.mock("./api/useNovera", () => ({
  useNoveraAvailability: () => ({ available: true, checking: false }),
  useNoveraChat: () => ({
    mutateAsync: () =>
      new Promise((resolve) => novera.pending.push((answer) => resolve({ answer, sessionId: "s1", outOfScope: false }))),
  }),
}));
// A signed-in account, so the history is saved.
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "acc" }, retry: () => {} }) }));

import NoveraChatWindow from "./NoveraChatWindow";

const answerNext = (answer: string) =>
  act(async () => {
    novera.pending.shift()?.(answer);
  });

function setWide(wide: boolean) {
  window.matchMedia = ((media: string) => ({
    matches: wide && media.includes("width"),
    media,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function renderWindow(props: Partial<Parameters<typeof NoveraChatWindow>[0]> = {}) {
  const onClose = vi.fn();
  const view = (p: Partial<Parameters<typeof NoveraChatWindow>[0]>) => (
    <MemoryRouter>
      <NoveraChatWindow open onClose={onClose} {...p} />
    </MemoryRouter>
  );
  const result = render(view(props));
  return { ...result, onClose, rerenderWith: (p: Partial<Parameters<typeof NoveraChatWindow>[0]>) => result.rerender(view(p)) };
}

const composer = () => screen.getByRole("textbox", { name: "Message Novera" });
const ask = async (question: string) => userEvent.setup().type(composer(), `${question}{Enter}`);

beforeEach(() => {
  localStorage.clear();
  novera.pending = [];
  __resetForTests();
  setWide(true);
});
afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("NoveraChatWindow: leaving while Novera is answering", () => {
  it("an answer that arrives after Novera was closed is saved, and shows when it's open again", async () => {
    const first = renderWindow();
    await ask("Asked, then closed");
    first.unmount();
    // Reopened before the answer arrived.
    renderWindow();
    await userEvent.setup().click(screen.getByRole("button", { name: "Asked, then closed" }));
    await answerNext("The late answer.");
    expect(screen.getByText("The late answer.")).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem("one.novera.chats.v1.acc") ?? "[]");
    expect(stored[0].messages.map((m: { text: string }) => m.text)).toEqual(["Asked, then closed", "The late answer."]);
    expect(stored[0].sessionId).toBe("s1");
  });

  it("an answer reaches its own chat after another chat was opened mid-request", async () => {
    renderWindow();
    const user = userEvent.setup();
    await ask("First question");
    await answerNext("First answer.");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    await ask("Second question");
    // While the second is pending, go back to the first chat.
    await user.click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "First question" }));
    await answerNext("Second answer.");
    expect(screen.queryByText("Second answer.")).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "Second question" }));
    expect(screen.getByText("Second answer.")).toBeInTheDocument();
  });
});

describe("NoveraChatWindow: Esc", () => {
  it("closes Novera", async () => {
    const { onClose } = renderWindow();
    await userEvent.setup().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("on a small screen with history open, closes only history first", async () => {
    setWide(false);
    const { onClose } = renderWindow();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Show chat history" }));
    expect(screen.getByRole("navigation", { name: "Chat history" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("navigation", { name: "Chat history" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("NoveraChatWindow: focus when history is shown or hidden", () => {
  it("moves into history when it opens, and back to Show history when it closes", async () => {
    renderWindow();
    const user = userEvent.setup();
    await ask("A question");
    await answerNext("An answer.");
    await user.click(screen.getByRole("button", { name: "Hide chat history" }));
    expect(screen.getByRole("button", { name: "Show chat history" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Show chat history" }));
    // The open chat, in history.
    expect(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "A question" })).toHaveFocus();
  });

  it("with no chats, history opens on New chat", async () => {
    setWide(false);
    renderWindow();
    await userEvent.setup().click(screen.getByRole("button", { name: "Show chat history" }));
    expect(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "New chat" })).toHaveFocus();
  });
});

describe("NoveraChatWindow: what screen readers hear", () => {
  it("the dialog is named Novera, described by the open chat's title", async () => {
    renderWindow();
    const dialog = screen.getByRole("dialog", { name: "Novera" });
    expect(dialog).toHaveAccessibleDescription("New chat");
    await ask("Leave question");
    expect(dialog).toHaveAccessibleDescription("Leave question");
  });

  it("announces a new answer as it arrives, but not a conversation opened from history", async () => {
    renderWindow();
    const user = userEvent.setup();
    const announced = () => screen.getAllByRole("status").map((s) => s.textContent).join("|");
    await ask("First question");
    await answerNext("First answer.");
    expect(announced()).toContain("Novera answered.");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(announced()).not.toContain("Novera answered.");
    await user.click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "First question" }));
    expect(announced()).not.toContain("Novera answered.");
  });
});

describe("NoveraChatWindow: the open chat, kept by the page", () => {
  it("opens the chat the page gives, and tells the page when another is chosen", async () => {
    localStorage.setItem(
      "one.novera.chats.v1.acc",
      JSON.stringify(
        ["a", "b"].map((id) => ({
          id,
          title: `Chat ${id}`,
          messages: [{ id: `${id}1`, role: "user", text: `Question ${id}`, at: new Date().toISOString() }],
          updatedAt: new Date().toISOString(),
        })),
      ),
    );
    const onChatChange = vi.fn();
    renderWindow({ chatId: "b", onChatChange });
    expect(screen.getByText("Question b")).toBeInTheDocument();
    await userEvent.setup().click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "Chat a" }));
    expect(onChatChange).toHaveBeenCalledWith("a");
  });

  it("an id that isn't in this account's history opens New chat", () => {
    renderWindow({ chatId: "someone-elses", onChatChange: vi.fn() });
    expect(screen.getByText("How can I help today?")).toBeInTheDocument();
  });
});

describe("NoveraChatWindow: scrolling and the close hint", () => {
  it("scrolls to the newest message when another chat is opened, even one of the same length", async () => {
    const height = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(500);
    try {
      renderWindow();
      const user = userEvent.setup();
      await ask("One");
      await answerNext("Answer one.");
      await user.click(screen.getByRole("button", { name: "New chat" }));
      await ask("Two");
      await answerNext("Answer two.");
      const list = screen.getByTestId("novera-messages");
      list.scrollTop = 0;
      await user.click(within(screen.getByRole("navigation", { name: "Chat history" })).getByRole("button", { name: "One" }));
      expect(list.scrollTop).toBe(500);
    } finally {
      height.mockRestore();
    }
  });

  it("opening history clears the close hint, so it doesn't float over nothing", async () => {
    setWide(false);
    renderWindow();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Close Novera");
    await userEvent.setup().click(screen.getByRole("button", { name: "Show chat history" }));
    // The tooltip fades out.
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  });
});
